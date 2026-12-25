import ExpoModulesCore
import Foundation

/**
 Keeps Do It's backups in the person's own iCloud Drive (the app's iCloud
 container, shown in Files as iCloud Drive › Do It). Nothing goes to any server
 of ours: iOS uploads the files to their Apple account, and they come back on a
 new phone, or after deleting and reinstalling the app, on the same Apple ID.

 Names are paths inside the container's Documents folder, such as
 "Do It backup k3x9qa.json" or "Earlier copies/Do It backup 2026-12-20 k3x9qa.json".
 */
public class CloudBackupModule: Module {
  static let containerId = "iCloud.app.doit.planner"

  public func definition() -> ModuleDefinition {
    Name("CloudBackup")

    // True when iCloud Drive is on for this app and the person is signed in.
    AsyncFunction("isAvailable") { () -> Bool in
      return CloudBackupModule.documents() != nil
    }

    AsyncFunction("write") { (name: String, text: String) throws in
      let url = try CloudBackupModule.url(for: name)
      try CloudBackupModule.coordinateWrite(url) { target in
        try FileManager.default.createDirectory(at: target.deletingLastPathComponent(), withIntermediateDirectories: true)
        try text.write(to: target, atomically: true, encoding: .utf8)
      }
    }

    // Reads a backup, downloading it from iCloud first if this phone only has
    // a placeholder (a new phone, or after reinstalling). Null if it isn't there.
    AsyncFunction("read") { (name: String, timeoutSeconds: Double) throws -> String? in
      let url = try CloudBackupModule.url(for: name)
      guard try CloudBackupModule.waitForDownload(url, timeout: timeoutSeconds) else { return nil }
      var result: String?
      var readError: Error?
      var coordError: NSError?
      NSFileCoordinator(filePresenter: nil).coordinate(readingItemAt: url, options: [], error: &coordError) { target in
        do {
          result = try String(contentsOf: target, encoding: .utf8)
        } catch {
          readError = error
        }
      }
      if let e = coordError { throw e }
      if let e = readError { throw e }
      return result
    }

    AsyncFunction("remove") { (name: String) throws in
      let url = try CloudBackupModule.url(for: name)
      try CloudBackupModule.coordinateWrite(url, options: .forDeleting) { target in
        if FileManager.default.fileExists(atPath: target.path) {
          try FileManager.default.removeItem(at: target)
        }
      }
    }

    // Every backup in the container, from this phone or another one, newest first.
    AsyncFunction("list") { (timeoutSeconds: Double, promise: Promise) in
      guard CloudBackupModule.documents() != nil else {
        promise.resolve([])
        return
      }
      DispatchQueue.main.async {
        CloudListing.run(timeout: timeoutSeconds) { items in
          promise.resolve(items)
        }
      }
    }
  }

  static func documents() -> URL? {
    let fm = FileManager.default
    guard fm.ubiquityIdentityToken != nil, let base = fm.url(forUbiquityContainerIdentifier: containerId) else { return nil }
    let docs = base.appendingPathComponent("Documents", isDirectory: true)
    if !fm.fileExists(atPath: docs.path) {
      try? fm.createDirectory(at: docs, withIntermediateDirectories: true)
    }
    return docs
  }

  static func url(for name: String) throws -> URL {
    guard let docs = documents() else { throw CloudUnavailableException() }
    let parts = name.split(separator: "/").map(String.init)
    guard !parts.isEmpty, !parts.contains(where: { $0 == ".." || $0 == "." || $0.isEmpty }) else { throw BadNameException() }
    return parts.reduce(docs) { $0.appendingPathComponent($1) }
  }

  static func coordinateWrite(_ url: URL, options: NSFileCoordinator.WritingOptions = .forReplacing, _ body: @escaping (URL) throws -> Void) throws {
    var coordError: NSError?
    var bodyError: Error?
    NSFileCoordinator(filePresenter: nil).coordinate(writingItemAt: url, options: options, error: &coordError) { target in
      do {
        try body(target)
      } catch {
        bodyError = error
      }
    }
    if let e = coordError { throw e }
    if let e = bodyError { throw e }
  }

  /// True once the file is on this phone. False if iCloud has no such file.
  static func waitForDownload(_ url: URL, timeout: Double) throws -> Bool {
    let fm = FileManager.default
    let deadline = Date().addingTimeInterval(max(1, timeout))
    var asked = false
    while true {
      let values = try? url.resourceValues(forKeys: [.ubiquitousItemDownloadingStatusKey])
      let status = values?.ubiquitousItemDownloadingStatus
      if fm.fileExists(atPath: url.path) && (status == nil || status == .current || status == .downloaded) {
        return true
      }
      if !asked {
        asked = true
        do {
          try fm.startDownloadingUbiquitousItem(at: url)
        } catch {
          // No file and no placeholder: iCloud doesn't have it.
          if !fm.fileExists(atPath: url.path) && status == nil { return false }
        }
      }
      if Date() > deadline { throw DownloadTimeoutException() }
      Thread.sleep(forTimeInterval: 0.4)
    }
  }
}

/// Finds backups with a metadata query, so files saved by another phone show
/// up even before this one has downloaded them.
final class CloudListing {
  // Only touched on the main thread; keeps each listing alive until it finishes.
  nonisolated(unsafe) private static var running: [CloudListing] = []
  private let query = NSMetadataQuery()
  private var observer: NSObjectProtocol?
  private var completion: (([[String: Any]]) -> Void)?

  static func run(timeout: Double, completion: @escaping ([[String: Any]]) -> Void) {
    let listing = CloudListing()
    running.append(listing)
    listing.completion = completion
    listing.start(timeout: timeout)
  }

  private func start(timeout: Double) {
    query.searchScopes = [NSMetadataQueryUbiquitousDocumentsScope]
    query.predicate = NSPredicate(format: "%K LIKE[c] '*.json'", NSMetadataItemFSNameKey)
    observer = NotificationCenter.default.addObserver(forName: .NSMetadataQueryDidFinishGathering, object: query, queue: .main) { [weak self] _ in
      self?.finish()
    }
    if !query.start() {
      finish()
      return
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + max(1, timeout)) { [weak self] in
      self?.finish()
    }
  }

  private func finish() {
    guard let done = completion else { return }
    completion = nil
    query.disableUpdates()
    var items: [[String: Any]] = []
    for case let item as NSMetadataItem in query.results {
      guard let url = item.value(forAttribute: NSMetadataItemURLKey) as? URL else { continue }
      let name = url.lastPathComponent
      let folder = url.deletingLastPathComponent().lastPathComponent
      let path = folder == "Documents" ? name : "\(folder)/\(name)"
      let changed = item.value(forAttribute: NSMetadataItemFSContentChangeDateKey) as? Date
      let size = item.value(forAttribute: NSMetadataItemFSSizeKey) as? NSNumber
      items.append([
        "name": path,
        "modifiedAt": (changed?.timeIntervalSince1970 ?? 0) * 1000,
        "size": size?.doubleValue ?? 0,
      ])
    }
    query.stop()
    if let observer = observer { NotificationCenter.default.removeObserver(observer) }
    observer = nil
    CloudListing.running.removeAll { $0 === self }
    items.sort { ($0["modifiedAt"] as? Double ?? 0) > ($1["modifiedAt"] as? Double ?? 0) }
    done(items)
  }
}

final class CloudUnavailableException: Exception {
  override var reason: String { "iCloud Drive isn't available" }
}

final class BadNameException: Exception {
  override var reason: String { "Not a backup name" }
}

final class DownloadTimeoutException: Exception {
  override var reason: String { "The backup is still downloading from iCloud" }
}
