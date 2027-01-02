import Capacitor
import Foundation
import Network

/// Plain lines to other devices in the local network, which a page cannot have: `Wires` in shared/online/wires.ts says what
/// they do, and desktop/wires.js does the same for computers. Nothing listens unless a room is open.
@objc(Lan)
public class Lan: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "Lan"
    public let jsName = "Lan"
    public let pluginMethods: [CAPPluginMethod] = ["addresses", "listen", "dial", "send", "close", "drop"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    /// Longer than anything two pages have to say to find each other.
    private let long = 65536, most = 40, patience = 2.5
    /// Everything below is only touched on this queue.
    private let queue = DispatchQueue(label: "lan")
    private var lines: [Int: NWConnection] = [:]
    private var door: NWListener?
    private var count = 0

    // MARK: the own address
    private static func local(_ a: String) -> Bool {
        let p = a.split(separator: ".").compactMap { Int($0) }
        return p.count == 4 && (p[0] == 10 || (p[0] == 192 && p[1] == 168) || (p[0] == 172 && (16...31).contains(p[1])))
    }

    /// The Wi-Fi first, then the hotspot of this phone. What the phone company gives out looks local too, but nobody is there.
    private static func own() -> [String] {
        var first: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&first) == 0 else { return [] }
        defer { freeifaddrs(first) }
        var all: [(String, String)] = []
        var next = first
        while let i = next {
            next = i.pointee.ifa_next
            guard let a = i.pointee.ifa_addr, a.pointee.sa_family == UInt8(AF_INET), i.pointee.ifa_flags & UInt32(IFF_UP) != 0 else { continue }
            let name = String(cString: i.pointee.ifa_name)
            guard name.hasPrefix("en") || name.hasPrefix("bridge") else { continue }
            var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(a, socklen_t(a.pointee.sa_len), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 else { continue }
            let text = String(cString: host)
            if local(text) { all.append((name, text)) }
        }
        return (all.filter { $0.0 == "en0" } + all.filter { $0.0 != "en0" }).map { $0.1 }
    }

    @objc func addresses(_ call: CAPPluginCall) { call.resolve(["list": Lan.own()]) }

    // MARK: the door
    @objc func listen(_ call: CAPPluginCall) {
        let ports = (call.getArray("ports") ?? []).compactMap { ($0 as? NSNumber)?.uint16Value }
        queue.async { self.shut(); self.open(ports[...], call) }
    }

    private func open(_ ports: ArraySlice<UInt16>, _ call: CAPPluginCall) {
        guard let p = ports.first, let port = NWEndpoint.Port(rawValue: p) else { return call.reject("no port is free") }
        guard let l = try? NWListener(using: .tcp, on: port) else { return open(ports.dropFirst(), call) }
        var told = false
        l.newConnectionHandler = { [weak self] c in
            guard let self, self.lines.count < self.most, case let .hostPort(host, _) = c.endpoint, Lan.local("\(host)".components(separatedBy: "%")[0].replacingOccurrences(of: "::ffff:", with: "")) else { return c.cancel() }
            let id = self.take(c)
            self.tell("came", id)
            c.start(queue: self.queue)
        }
        l.stateUpdateHandler = { [weak self, weak l] state in
            guard let self, let l else { return }
            switch state {
            case .ready:
                if !told { told = true; self.door = l; call.resolve(["port": Int(p)]) }
            case .failed:
                l.cancel()
                if !told { told = true; self.open(ports.dropFirst(), call) } else if self.door === l { self.door = nil; self.tell("gone", 0) }
            default: break
            }
        }
        l.start(queue: queue)
    }

    private func shut() { let l = door; door = nil; l?.cancel() }

    // MARK: lines
    @objc func dial(_ call: CAPPluginCall) {
        let hosts = (call.getArray("hosts") ?? []).compactMap { $0 as? String }.filter(Lan.local)
        guard !hosts.isEmpty, let port = NWEndpoint.Port(rawValue: UInt16(clamping: call.getInt("port") ?? 0)) else { return call.reject("nobody there") }
        queue.async {
            var done = false, tries: [NWConnection] = []
            for host in hosts {
                let c = NWConnection(host: NWEndpoint.Host(host), port: port, using: .tcp)
                tries.append(c)
                c.stateUpdateHandler = { state in
                    guard !done, case .ready = state else { return }
                    done = true
                    for o in tries where o !== c { o.cancel() }
                    var mine = ""
                    if case let .hostPort(h, _)? = c.currentPath?.localEndpoint { mine = "\(h)".components(separatedBy: "%")[0] }
                    call.resolve(["id": self.take(c), "mine": mine])
                }
                c.start(queue: self.queue)
            }
            // While the system asks whether the app may use the local network, nothing answers. The next try will.
            self.queue.asyncAfter(deadline: .now() + self.patience) {
                if done { return }
                done = true
                for c in tries { c.cancel() }
                call.reject("nobody there")
            }
        }
    }

    private func take(_ c: NWConnection) -> Int {
        count += 1
        let id = count
        lines[id] = c
        c.stateUpdateHandler = { [weak self] state in if case .failed = state { self?.end(id) } }
        read(id, c, Data())
        return id
    }

    private func read(_ id: Int, _ c: NWConnection, _ before: Data) {
        c.receive(minimumIncompleteLength: 1, maximumLength: long) { [weak self] data, _, over, error in
            guard let self, self.lines[id] != nil else { return }
            var text = before + (data ?? Data())
            while let i = text.firstIndex(of: 10) {
                self.tell("heard", id, String(decoding: text[text.startIndex..<i], as: UTF8.self))
                text = Data(text[text.index(after: i)...])
            }
            if over || error != nil || text.count > self.long { self.end(id) } else { self.read(id, c, text) }
        }
    }

    private func end(_ id: Int) { if let c = lines.removeValue(forKey: id) { c.cancel(); tell("gone", id) } }

    @objc func send(_ call: CAPPluginCall) {
        let id = call.getInt("id") ?? -1, line = call.getString("line") ?? ""
        queue.async { if line.utf8.count <= self.long, !line.contains("\n") { self.lines[id]?.send(content: Data((line + "\n").utf8), completion: .contentProcessed { _ in }) } }
        call.resolve()
    }

    @objc func close(_ call: CAPPluginCall) {
        let id = call.getInt("id") ?? -1
        queue.async { if id == 0 { self.shut() } else { self.hang(id) } }
        call.resolve()
    }

    /// What was said last still goes out.
    private func hang(_ id: Int) {
        guard let c = lines.removeValue(forKey: id) else { return }
        c.send(content: nil, contentContext: .finalMessage, isComplete: true, completion: .contentProcessed { _ in c.cancel() })
    }

    /// Everything at once, for a page that has only just begun: what the one before had is gone.
    @objc func drop(_ call: CAPPluginCall) {
        queue.async { self.shut(); for id in Array(self.lines.keys) { self.hang(id) } }
        call.resolve()
    }

    private func tell(_ what: String, _ id: Int, _ line: String? = nil) {
        var e: [String: Any] = ["what": what, "id": id]
        if let line { e["line"] = line }
        notifyListeners("wire", data: e)
    }
}

/// The page of the app with what only this app has.
class GamesViewController: CAPBridgeViewController {
    override func capacitorDidLoad() { bridge?.registerPluginInstance(Lan()); bridge?.registerPluginInstance(Near()) }
}
