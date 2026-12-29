import XCTest

/// Asks test/app.mjs where to tap, as parts of the screen, until it says to stop.
final class Finger: XCTestCase {
    struct Spot: Decodable { let x: Double?; let y: Double?; let stop: Bool? }

    func testTaps() throws {
        let screen = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let end = Date().addingTimeInterval(900)
        while Date() < end {
            guard let data = try? Data(contentsOf: URL(string: "http://127.0.0.1:8123/finger")!), let spot = try? JSONDecoder().decode(Spot.self, from: data) else { sleep(1); continue }
            if spot.stop == true { return }
            guard let x = spot.x, let y = spot.y else { continue }
            screen.coordinate(withNormalizedOffset: CGVector(dx: x, dy: y)).tap()
            _ = try? Data(contentsOf: URL(string: "http://127.0.0.1:8123/tapped")!)
        }
    }
}
