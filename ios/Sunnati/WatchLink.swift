import Foundation
import WatchConnectivity

/* The line to an Apple Watch. The page works out what the watch shows
   (js/watch.js) once this says that there is one with سنتي on it, and the
   phone keeps the last of it, so a watch that asks is answered with the page
   asleep. What was counted on the wrist waits here until the page has taken
   it. */
final class WatchLink: NSObject, WCSessionDelegate {
  static let shared = WatchLink()

  private static let handed = "watchHanded"
  private static let owed = "watchCounted"

  /* told on the main thread: a watch is there, and something came from it */
  var found: (() -> Void)?
  var counted: (() -> Void)?

  func start() {
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  var hasWatch: Bool {
    guard WCSession.isSupported() else { return false }
    let session = WCSession.default
    return session.activationState == .activated && session.isPaired && session.isWatchAppInstalled
  }

  func send(_ json: String) {
    UserDefaults.standard.set(json, forKey: WatchLink.handed)
    guard hasWatch else { return }
    try? WCSession.default.updateApplicationContext(["watch": json])
  }

  /* what is waiting for the page, as it reads it, and nothing if none is */
  var waiting: String? {
    guard let rows = UserDefaults.standard.array(forKey: WatchLink.owed), !rows.isEmpty,
          let raw = try? JSONSerialization.data(withJSONObject: rows) else { return nil }
    return String(data: raw, encoding: .utf8)
  }

  /* the page has taken these, and what came in the meantime stays */
  func taken(_ json: String) {
    let gone = ((try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [Any])?.count ?? 0
    let rows = UserDefaults.standard.array(forKey: WatchLink.owed) ?? []
    UserDefaults.standard.set(Array(rows.dropFirst(gone)), forKey: WatchLink.owed)
  }

  private func say() {
    DispatchQueue.main.async { if self.hasWatch { self.found?() } }
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) { say() }
  func sessionWatchStateDidChange(_ session: WCSession) { say() }
  func sessionDidBecomeInactive(_ session: WCSession) {}
  /* the reader moved to another watch, and the line is opened to that one */
  func sessionDidDeactivate(_ session: WCSession) { session.activate() }

  func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
    replyHandler(UserDefaults.standard.string(forKey: WatchLink.handed).map { ["watch": $0] } ?? [:])
    say()
  }

  func session(_ session: WCSession, didReceiveUserInfo row: [String: Any]) {
    /* only what the page knows, and only numbers and the names of its lists */
    var kept: [String: Any] = [:]
    if let n = row["n"] as? Int, n > 0 { kept["n"] = n }
    if let k = row["k"] as? String { kept["k"] = String(k.filter { $0.isASCII && $0.isLetter }.prefix(20)) }
    guard !kept.isEmpty else { return }
    kept["at"] = row["at"] as? Double ?? Date().timeIntervalSince1970 * 1000
    DispatchQueue.main.async {
      let rows = UserDefaults.standard.array(forKey: WatchLink.owed) ?? []
      UserDefaults.standard.set(rows + [kept], forKey: WatchLink.owed)
      self.counted?()
    }
  }
}
