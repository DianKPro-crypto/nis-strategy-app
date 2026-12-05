// swift-tools-version:5.9
// DIAN K. PRO Cleanup — native macOS cleanup utility.
// CleanupCore holds every decision that can delete or close something (pure Swift + Darwin, fully unit-tested).
// DKProCleanup is the SwiftUI app shell. It never touches the file system or processes directly.

import PackageDescription

let package = Package(
    name: "DKProCleanup",
    defaultLocalization: "fr",
    platforms: [.macOS(.v14)],
    products: [
        .executable(name: "DKProCleanup", targets: ["DKProCleanup"]),
        .library(name: "CleanupCore", targets: ["CleanupCore"]),
    ],
    targets: [
        .target(
            name: "CleanupCore",
            path: "Sources/CleanupCore"
        ),
        .executableTarget(
            name: "DKProCleanup",
            dependencies: ["CleanupCore"],
            path: "Sources/DKProCleanup",
            resources: [.process("Resources")]
        ),
        .testTarget(
            name: "CleanupCoreTests",
            dependencies: ["CleanupCore"],
            path: "Tests/CleanupCoreTests"
        ),
    ],
    swiftLanguageVersions: [.v5]
)
