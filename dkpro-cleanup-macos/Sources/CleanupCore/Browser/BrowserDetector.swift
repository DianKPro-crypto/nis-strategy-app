import Foundation

/// Read-only browser detection: process snapshot + activity → classified candidates.
public struct BrowserDetector: BrowserDetecting {
    private let lister: ProcessListing
    private let activity: ActivityProviding
    private let classifier: BrowserClassifier

    public init(lister: ProcessListing, activity: ActivityProviding, classifier: BrowserClassifier = BrowserClassifier()) {
        self.lister = lister
        self.activity = activity
        self.classifier = classifier
    }

    public func detect() -> (candidates: [BrowserCandidate], notices: [ScanNotice]) {
        var extraNotices: [ScanNotice] = []
        let processes: [ProcessSnapshot]
        do {
            processes = try lister.snapshot()
        } catch {
            processes = []
            extraNotices.append(ScanNotice(.processInfoPartiallyUnavailable, detail: String(describing: error)))
        }
        let state: ActivityState = activity.currentActivity()
        let result = classifier.classify(processes: processes, activity: state)
        return (result.candidates, extraNotices + result.notices)
    }
}
