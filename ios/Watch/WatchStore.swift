import Foundation
import SwiftUI
import WatchConnectivity
import WatchKit
import WidgetKit

/* The line to the phone. What it hands over is kept for the app and its
   complications, and what is done on the wrist, tasbihat and adhkar read to
   their end, goes back to it and waits there if its app is closed. */
@MainActor
final class WatchStore: NSObject, ObservableObject {
  static let shared = WatchStore()

  @Published private(set) var data: Handed? = Handed.read()

  override init() {
    super.init()
    #if DEBUG
    /* -data <json>: what the pictures of the watch are taken with
       (.github/workflows/ios-check.yml), where no phone is paired */
    let args = ProcessInfo.processInfo.arguments
    if let i = args.firstIndex(of: "-data"), i + 1 < args.count { keep(args[i + 1]) }
    #endif
    guard WCSession.isSupported() else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  /* on the way in: the phone is asked again if nothing has come, or if what
     came has run out */
  func look() {
    guard WCSession.default.activationState == .activated else { return }
    if data?.moment(Date()) != nil { return }
    guard WCSession.default.isReachable else { return }
    WCSession.default.sendMessage(["ask": "watch"], replyHandler: { [weak self] answer in
      if let json = answer["watch"] as? String { Task { @MainActor in self?.keep(json) } }
    }, errorHandler: nil)
  }

  private func keep(_ json: String) {
    let raw = Data(json.utf8)
    guard let new = try? JSONDecoder().decode(Handed.self, from: raw), new != data else { return }
    UserDefaults(suiteName: Handed.group)?.set(raw, forKey: Handed.key)
    data = new
    WidgetCenter.shared.reloadAllTimelines()
  }

  /* What was counted goes in one lot when the reader stops: a message for each
     tasbiha would wake the phone a hundred times. */
  func send() {
    let owed = TasbihCount.shared.takeOwed()
    if owed > 0 { tell(["n": owed]) }
  }

  func finished(_ key: String) { tell(["k": key]) }

  private func tell(_ what: [String: Any]) {
    var row = what
    row["at"] = Date().timeIntervalSince1970 * 1000
    WCSession.default.transferUserInfo(row)
  }
}

extension WatchStore: WCSessionDelegate {
  nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    take(session.receivedApplicationContext)
    Task { @MainActor in self.look() }
  }

  nonisolated func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) { take(context) }

  nonisolated private func take(_ context: [String: Any]) {
    guard let json = context["watch"] as? String else { return }
    Task { @MainActor in self.keep(json) }
  }
}

/* The tasbih of the wrist, kept through the day as the phone keeps its own, and
   begun afresh the day after. */
@MainActor
final class TasbihCount: ObservableObject {
  static let shared = TasbihCount()

  @Published private(set) var count = 0
  @Published private(set) var index = 0
  private let kept = UserDefaults.standard

  init() {
    index = kept.integer(forKey: "phrase")
    if kept.string(forKey: "day") == today { count = kept.integer(forKey: "count") }
  }

  private var today: String {
    let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: Date())
    return "\(c.year ?? 0)-\(c.month ?? 0)-\(c.day ?? 0)"
  }

  func phrase(in data: Handed) -> Handed.Phrase {
    data.phrases.indices.contains(index) ? data.phrases[index] : data.phrases.first ?? Handed.Phrase(t: "سبحان الله", n: 33)
  }

  func add(_ target: Int) {
    if kept.string(forKey: "day") != today { count = 0 }
    count += 1
    kept.set(kept.integer(forKey: "owed") + 1, forKey: "owed")
    save()
    WKInterfaceDevice.current().play(target > 0 && count % target == 0 ? .success : .click)
  }

  func clear() {
    count = 0
    save()
  }

  func choose(_ i: Int) {
    index = i
    count = 0
    save()
  }

  private func save() {
    kept.set(today, forKey: "day")
    kept.set(count, forKey: "count")
    kept.set(index, forKey: "phrase")
  }

  func takeOwed() -> Int {
    let owed = kept.integer(forKey: "owed")
    if owed > 0 { kept.set(0, forKey: "owed") }
    return owed
  }
}
