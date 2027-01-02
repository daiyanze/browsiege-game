import Capacitor
import Foundation
import Network

/// Lets others in the network see the room of this phone, and sees theirs: `Air` in shared/online/near.ts says what it does,
/// and desktop/near.js does the same for computers. Nothing runs while nobody looks and no room is open.
@objc(Near)
public class Near: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "Near"
    public let jsName = "Near"
    public let pluginMethods: [CAPPluginMethod] = ["show", "look", "drop"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }

    private static let type = "_browsiege._tcp"
    /// What the system says when the local network is switched off for this app in the settings.
    private static let denied: Int32 = -65570
    /// Everything below is only touched on this queue.
    private let queue = DispatchQueue(label: "near")
    private var shown: NWListener?
    private var browser: NWBrowser?
    private var seen: [String: [String]] = [:]
    private var no = ""

    // MARK: the own room
    @objc func show(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? "", parts = (call.getArray("parts") ?? []).compactMap { $0 as? String }
        queue.async { self.put(name, parts); call.resolve() }
    }

    private func put(_ name: String, _ parts: [String]) {
        let before = shown
        shown = nil
        guard !parts.isEmpty, let l = try? NWListener(using: .tcp) else { before?.cancel(); return }
        var text: [String: String] = [:]
        for (i, p) in parts.enumerated() { text["p\(i)"] = p }
        l.service = NWListener.Service(name: name, type: Near.type, txtRecord: NWTXTRecord(text))
        // Nobody comes in here: the code of the room says where the door is.
        l.newConnectionHandler = { $0.cancel() }
        // The new one is there first, so that the room never vanishes in between.
        l.serviceRegistrationUpdateHandler = { change in if case .add = change { before?.cancel() } }
        l.stateUpdateHandler = { [weak l] state in if case .failed = state { l?.cancel(); before?.cancel() } }
        queue.asyncAfter(deadline: .now() + 3) { before?.cancel() }
        shown = l
        l.start(queue: queue)
    }

    // MARK: the rooms of others
    @objc func look(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        queue.async { self.end(); if on { self.begin() }; call.resolve() }
    }

    private func end() { browser?.cancel(); browser = nil; seen = [:]; no = "" }

    private func begin() {
        let b = NWBrowser(for: .bonjourWithTXTRecord(type: Near.type, domain: nil), using: .tcp)
        browser = b
        b.stateUpdateHandler = { [weak self, weak b] state in
            guard let self, let b, self.browser === b else { return }
            switch state {
            case .ready: self.fault("")
            case .waiting(let e): self.fault(Near.why(e))
            case .failed(let e):
                self.fault(Near.why(e))
                b.cancel()
                // It ends when the phone has slept, for one.
                self.queue.asyncAfter(deadline: .now() + 2) { if self.browser === b { self.begin() } }
            default: break
            }
        }
        b.browseResultsChangedHandler = { [weak self, weak b] results, _ in
            guard let self, let b, self.browser === b else { return }
            var now: [String: [String]] = [:]
            for r in results.prefix(100) {
                guard case let .service(name, _, _, _) = r.endpoint, case let .bonjour(text) = r.metadata else { continue }
                var parts: [String] = []
                while parts.count < 10, let p = text["p\(parts.count)"] { parts.append(p) }
                if !parts.isEmpty { now[name] = parts }
            }
            // The new ones first: a room that has changed comes under another name.
            for (name, parts) in now where self.seen[name] != parts { self.notifyListeners("air", data: ["from": name, "parts": parts]) }
            for name in self.seen.keys where now[name] == nil { self.notifyListeners("air", data: ["from": name, "parts": NSNull()]) }
            self.seen = now
        }
        b.start(queue: queue)
    }

    private static func why(_ e: NWError) -> String { if case let .dns(code) = e, code == denied { return "blocked" } else { return "offline" } }

    private func fault(_ to: String) { if no != to { no = to; notifyListeners("air", data: ["no": to]) } }

    /// For a page that has only just begun: what the one before had is gone.
    @objc func drop(_ call: CAPPluginCall) { queue.async { self.end(); self.put("", []); call.resolve() } }
}
