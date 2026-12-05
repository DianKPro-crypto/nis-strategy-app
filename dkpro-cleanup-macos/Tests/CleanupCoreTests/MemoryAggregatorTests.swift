import XCTest
@testable import CleanupCore

final class MemoryAggregatorTests: XCTestCase {
    private let mib: Int64 = 1_048_576
    private let physical: Int64 = 16 * 1_073_741_824 // 16 GiB

    private let chromeMain = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    private let chromeRenderer = "/Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Versions/131.0.6778.86/Helpers/Google Chrome Helper (Renderer).app/Contents/MacOS/Google Chrome Helper (Renderer)"
    private let chromeAperitif = "/Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Versions/131.0.6778.86/Helpers/Google Chrome Helper (Aperitif).app/Contents/MacOS/Google Chrome Helper (Aperitif)"
    private let elevenLabs = "/Users/dian/Applications/Chrome Apps.localized/ElevenLabs.app/Contents/MacOS/app_mode_loader"
    private let claudeMain = "/Applications/Claude.app/Contents/MacOS/Claude"
    private let claudeHelper = "/Applications/Claude.app/Contents/Frameworks/Claude Helper (Renderer).app/Contents/MacOS/Claude Helper (Renderer)"
    private let nativeHost = "/Applications/Claude.app/Contents/Helpers/chrome-native-host"
    private let slack = "/Applications/Slack.app/Contents/MacOS/Slack"
    private let windowServer = "/System/Library/PrivateFrameworks/SkyLight.framework/Resources/WindowServer"
    private let daemon = "/usr/libexec/trustd"
    private let daemon2 = "/usr/sbin/cfprefsd"

    func testAppKeyUsesOutermostAppBundle() {
        let renderer = MemoryAggregator.appKey(forExecutable: chromeRenderer)
        XCTAssertEqual(renderer.name, "Google Chrome")
        XCTAssertEqual(renderer.bundlePath, "/Applications/Google Chrome.app")

        let pwa = MemoryAggregator.appKey(forExecutable: elevenLabs)
        XCTAssertEqual(pwa.name, "ElevenLabs")
        XCTAssertEqual(pwa.bundlePath, "/Users/dian/Applications/Chrome Apps.localized/ElevenLabs.app")

        let host = MemoryAggregator.appKey(forExecutable: nativeHost)
        XCTAssertEqual(host.name, "Claude")

        let ws = MemoryAggregator.appKey(forExecutable: windowServer)
        XCTAssertEqual(ws.name, "WindowServer")
        XCTAssertNil(ws.bundlePath)
    }

    private func samples() -> [ProcessMemorySample] {
        return [
            ProcessMemorySample(pid: 1332, executablePath: chromeMain, footprintBytes: 500 * mib),
            ProcessMemorySample(pid: 1400, executablePath: chromeRenderer, footprintBytes: 300 * mib),
            ProcessMemorySample(pid: 1401, executablePath: chromeAperitif, footprintBytes: 200 * mib),
            ProcessMemorySample(pid: 2000, executablePath: elevenLabs, footprintBytes: 50 * mib),
            ProcessMemorySample(pid: 3000, executablePath: claudeMain, footprintBytes: 400 * mib),
            ProcessMemorySample(pid: 3001, executablePath: claudeHelper, footprintBytes: 250 * mib),
            ProcessMemorySample(pid: 3002, executablePath: nativeHost, footprintBytes: 50 * mib),
            ProcessMemorySample(pid: 4000, executablePath: slack, footprintBytes: 600 * mib),
            ProcessMemorySample(pid: 150, executablePath: windowServer, footprintBytes: 650 * mib),
            ProcessMemorySample(pid: 200, executablePath: daemon, footprintBytes: 100 * mib),
            ProcessMemorySample(pid: 201, executablePath: daemon2, footprintBytes: 80 * mib),
        ]
    }

    func testChromeHelpersGroupedAndPWASeparate() {
        let all = MemoryAggregator.aggregate(samples: samples(), physicalMemory: physical, top: 50)
        let chrome = all.filter { $0.name == "Google Chrome" }
        XCTAssertEqual(chrome.count, 1)
        XCTAssertEqual(chrome.first?.footprintBytes, 1_000 * mib)
        XCTAssertEqual(chrome.first?.processCount, 3)
        XCTAssertEqual(chrome.first?.bundlePath, "/Applications/Google Chrome.app")

        let pwa = all.filter { $0.name == "ElevenLabs" }
        XCTAssertEqual(pwa.count, 1)
        XCTAssertEqual(pwa.first?.footprintBytes, 50 * mib)
        XCTAssertEqual(pwa.first?.processCount, 1)

        let claude = all.first { $0.name == "Claude" }
        XCTAssertEqual(claude?.footprintBytes, 700 * mib)
        XCTAssertEqual(claude?.processCount, 3)
        XCTAssertEqual(all.count, 7)
    }

    func testTopFiveOrderingAndPercent() {
        let top = MemoryAggregator.aggregate(samples: samples(), physicalMemory: physical, top: CleanupPolicy.topMemoryCount)
        XCTAssertEqual(top.map(\.name), ["Google Chrome", "Claude", "WindowServer", "Slack", "trustd"])
        XCTAssertEqual(top[0].percentOfRAM, 1_000.0 / 16_384.0 * 100.0, accuracy: 1e-9)
        XCTAssertEqual(top[0].percentOfRAM, 6.103515625, accuracy: 1e-9)
        XCTAssertEqual(top[3].percentOfRAM, 600.0 / 16_384.0 * 100.0, accuracy: 1e-9)
        for (a, b) in zip(top, top.dropFirst()) {
            XCTAssertGreaterThanOrEqual(a.footprintBytes, b.footprintBytes)
        }
    }

    func testDisplayNameOverridesBundleName() {
        let result = MemoryAggregator.aggregate(samples: samples(), physicalMemory: physical, top: 2,
                                                displayName: { $0 == "/Applications/Claude.app" ? "Claude Desktop" : nil })
        XCTAssertEqual(result.map(\.name), ["Google Chrome", "Claude Desktop"])
    }

    func testEdgeCases() {
        XCTAssertTrue(MemoryAggregator.aggregate(samples: [], physicalMemory: physical, top: 5).isEmpty)
        XCTAssertTrue(MemoryAggregator.aggregate(samples: samples(), physicalMemory: physical, top: 0).isEmpty)
        let zeroRAM = MemoryAggregator.aggregate(samples: samples(), physicalMemory: 0, top: 1)
        XCTAssertEqual(zeroRAM.first?.percentOfRAM, 0)
    }
}
