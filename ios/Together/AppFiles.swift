import Foundation
import UniformTypeIdentifiers
import WebKit

/// Serves the web app to the web view at together://app/. Screens, styles and
/// fonts come from the newest copy on the phone (see SiteUpdater); household data
/// and the receipt scanner's files come from the live service.
final class AppFiles: NSObject, WKURLSchemeHandler {
    static let scheme = "together"
    static let home = URL(string: "together://app/")!
    nonisolated static let service = URL(string: "https://sagar-together.vercel.app")!

    /// The folder being shown. Change it only right before loading the page, so one page never mixes versions.
    var root = SiteUpdater.bundled
    private let session = URLSession(configuration: .ephemeral)
    /// Requests the web view is still waiting for. Answering a stopped one crashes.
    private var running: [ObjectIdentifier: URLSessionDataTask?] = [:]

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        running[ObjectIdentifier(task)] = .some(nil)
        if url.path == "/api/household" || url.path.hasPrefix("/ocr/") { forward(task, path: url.path) }
        else { serveBundled(task, url: url) }
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {
        if let request = running.removeValue(forKey: ObjectIdentifier(task)) { request?.cancel() }
    }

    private func serveBundled(_ task: any WKURLSchemeTask, url: URL) {
        var file = root.appending(path: String(url.path.drop { $0 == "/" })).standardizedFileURL
        if url.path.hasSuffix("/") || url.path.isEmpty { file.append(path: "index.html") }
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            return finish(task, status: 404, type: "text/plain", data: Data("Not found".utf8))
        }
        finish(task, status: 200, type: Self.contentType(file.pathExtension), data: data)
    }

    private func forward(_ task: any WKURLSchemeTask, path: String) {
        var request = URLRequest(url: Self.service.appending(path: path), timeoutInterval: 25)
        request.httpMethod = task.request.httpMethod
        request.httpBody = task.request.httpBody
        for header in ["Content-Type", "Authorization"] {
            request.setValue(task.request.value(forHTTPHeaderField: header), forHTTPHeaderField: header)
        }
        let id = ObjectIdentifier(task)
        let dataTask = session.dataTask(with: request) { [weak self] data, response, error in
            DispatchQueue.main.async {
                guard let self, self.running[id] != nil else { return }
                guard let response = response as? HTTPURLResponse, let data else {
                    self.running[id] = nil
                    return task.didFailWithError(error ?? URLError(.badServerResponse))
                }
                let type = response.value(forHTTPHeaderField: "Content-Type") ?? "application/octet-stream"
                self.finish(task, status: response.statusCode, type: type, data: data)
            }
        }
        running[id] = dataTask
        dataTask.resume()
    }

    private func finish(_ task: any WKURLSchemeTask, status: Int, type: String, data: Data) {
        guard running.removeValue(forKey: ObjectIdentifier(task)) != nil, let url = task.request.url else { return }
        let headers = ["Content-Type": type, "Content-Length": String(data.count), "Cache-Control": "no-store"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    private static func contentType(_ ext: String) -> String {
        switch ext {
        case "html": "text/html; charset=utf-8"
        case "js": "text/javascript; charset=utf-8"
        case "css": "text/css; charset=utf-8"
        case "webmanifest": "application/manifest+json"
        case "woff2": "font/woff2"
        default: UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream"
        }
    }
}
