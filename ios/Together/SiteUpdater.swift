import CryptoKit
import Foundation

/// Keeps the app's screens the same as the website's. The website lists its
/// files and their hashes in app-files.json; changed files are downloaded into a
/// complete new copy, which is used only once every file has been verified.
actor SiteUpdater {
    static let shared = SiteUpdater()

    private struct Listing: Decodable { let files: [String: String] }

    nonisolated static let bundled = Bundle.main.resourceURL!.appending(path: "public", directoryHint: .isDirectory).standardizedFileURL
    private static let store = URL.applicationSupportDirectory.appending(path: "site", directoryHint: .isDirectory)
    private static let currentKey = "site-copy", bundleKey = "site-bundle"
    private static let namePattern = /[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*/

    /// Where updates come from. The simulator shows the project's own files, so
    /// unpublished work can be tested; pass `-LiveSite <address>` to try updating there.
    private static var source: URL? {
        #if targetEnvironment(simulator)
        UserDefaults.standard.string(forKey: "LiveSite").flatMap(URL.init(string:))
        #else
        AppFiles.service
        #endif
    }

    private let session: URLSession = {
        let configuration = URLSessionConfiguration.ephemeral
        configuration.timeoutIntervalForRequest = 15
        return URLSession(configuration: configuration)
    }()
    private var running: Task<Void, Never>?

    /// The newest complete copy: the last verified download, or the one built into the app.
    nonisolated static func newestCopy() -> URL {
        let defaults = UserDefaults.standard
        guard source != nil, defaults.string(forKey: bundleKey) == bundleStamp,
              let name = defaults.string(forKey: currentKey) else { return bundled }
        let copy = store.appending(path: name, directoryHint: .isDirectory).standardizedFileURL
        return FileManager.default.fileExists(atPath: copy.appending(path: "index.html").path) ? copy : bundled
    }

    /// Looks for a newer version, waiting no longer than `limit`. A slower
    /// download carries on and is used the next time the app opens.
    nonisolated func check(waitingUpTo limit: Duration) async {
        let work = Task { await self.update() }
        await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
            let once = Once(continuation)
            Task { await work.value; once.finish() }
            Task { try? await Task.sleep(for: limit); once.finish() }
        }
    }

    private func update() async {
        if let running { return await running.value }
        let task = Task { do { try await download() } catch { print("Site update skipped: \(error)") } }
        running = task
        await task.value
        running = nil
    }

    private func download() async throws {
        guard let source = Self.source else { return }
        let data = try await fetch(source.appending(path: "app-files.json"))
        let listing = try JSONDecoder().decode(Listing.self, from: data).files
        guard listing["index.html"] != nil, listing["app/main.js"] != nil,
              listing.keys.allSatisfy({ $0.wholeMatch(of: Self.namePattern) != nil }) else { throw URLError(.cannotParseResponse) }

        let current = Self.newestCopy()
        let changed = listing.filter { Self.hash(of: current.appending(path: $0.key)) != $0.value }
        if changed.isEmpty { return }

        let files = FileManager.default, name = Self.hash(data)
        let staging = Self.store.appending(path: "incoming", directoryHint: .isDirectory)
        try? files.removeItem(at: staging)
        defer { try? files.removeItem(at: staging) }
        for path in listing.keys {
            let target = staging.appending(path: path)
            try files.createDirectory(at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
            if changed[path] == nil { try files.copyItem(at: current.appending(path: path), to: target) }
        }
        try await withThrowingTaskGroup(of: Void.self) { group in
            for (path, expected) in changed {
                group.addTask {
                    let body = try await self.fetch(source.appending(path: path == "index.html" ? "" : path))
                    guard Self.hash(body) == expected else { throw URLError(.cannotDecodeContentData) }
                    try body.write(to: staging.appending(path: path))
                }
            }
            try await group.waitForAll()
        }

        let copy = Self.store.appending(path: name, directoryHint: .isDirectory)
        try? files.removeItem(at: copy)
        try files.moveItem(at: staging, to: copy)
        UserDefaults.standard.set(name, forKey: Self.currentKey)
        UserDefaults.standard.set(Self.bundleStamp, forKey: Self.bundleKey)
    }

    /// Removes copies that are no longer used. Call before a page is showing.
    nonisolated static func removeOldCopies() {
        let keep = newestCopy().lastPathComponent
        for copy in (try? FileManager.default.contentsOfDirectory(at: store, includingPropertiesForKeys: nil)) ?? []
        where copy.lastPathComponent != keep { try? FileManager.default.removeItem(at: copy) }
    }

    private nonisolated func fetch(_ url: URL) async throws -> Data {
        let (data, response) = try await session.data(for: URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData))
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return data
    }

    /// Changes whenever the app is installed again, so a fresh build starts from its own files.
    private static let bundleStamp: String = {
        let info = Bundle.main.executableURL.flatMap { try? FileManager.default.attributesOfItem(atPath: $0.path) }
        let page = hash(of: bundled.appending(path: "index.html")) ?? ""
        return "\(page)-\((info?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0)"
    }()
    private static func hash(of file: URL) -> String? { (try? Data(contentsOf: file)).map(hash) }
    private static func hash(_ data: Data) -> String { SHA256.hash(data: data).map { String(format: "%02x", $0) }.joined() }
}

/// Resumes a waiting caller the first time it is asked to, and ignores the rest.
private final class Once: @unchecked Sendable {
    private let lock = NSLock()
    private var continuation: CheckedContinuation<Void, Never>?
    init(_ continuation: CheckedContinuation<Void, Never>) { self.continuation = continuation }
    func finish() {
        let waiting = lock.withLock { defer { continuation = nil }; return continuation }
        waiting?.resume()
    }
}
