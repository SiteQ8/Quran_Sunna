import ActivityKit
import AppIntents
import Foundation

/* A sitting that is kept in sight once the app is left: the verse being
   recited, or a tasbih in the middle of its count, on the lock screen and in
   the island at the top of the phone. This file is in the app and in its
   widgets both: the app starts one and moves it along (Sitting in
   ios/Sunnati), the widgets draw it (SittingWidget), and its buttons are
   answered inside the app. */
@available(iOS 16.2, *)
struct SittingAttributes: ActivityAttributes {
  struct ContentState: Codable, Hashable {
    /* "verse" or "count" */
    var kind: String
    /* the surah, or the dhikr being said */
    var top: String
    /* the number of the verse */
    var side: String
    /* the words being recited */
    var words: String
    /* what stands under a count: its target, then that it was reached */
    var note: String
    var reached: String
    var count: Int
    var target: Int
    /* how far along, from nought to one */
    var part: Double
    var playing: Bool

    /* one more, counted here and not by the page: the page of an app that has
       been left and sounds nothing is asleep */
    mutating func add() {
      count += 1
      part = target > 0 ? Double(count % target == 0 ? target : count % target) / Double(target) : 0
      if target > 0, count >= target { note = reached }
    }
  }

  /* the language the page is in, as the widgets are told of it */
  var rightToLeft: Bool
  var digits: String

  func figures(_ n: Int) -> String {
    let text = String(n)
    guard digits.count == 10, digits != "0123456789" else { return text }
    let map = Array(digits)
    return String(text.map { c -> Character in
      if let v = c.wholeNumberValue { return map[v] }
      return c
    })
  }
}

/* what the page handed is read here, so a word it left out is an empty one and
   not a sitting that never appears */
@available(iOS 16.2, *)
extension SittingAttributes.ContentState {
  init(_ row: [String: Any]) {
    let word = { (key: String) -> String in row[key] as? String ?? "" }
    let number = { (key: String) -> Double in (row[key] as? NSNumber)?.doubleValue ?? 0 }
    self.init(kind: word("kind"), top: word("top"), side: word("side"), words: word("words"),
              note: word("note"), reached: word("reached"),
              count: Int(number("count")), target: Int(number("target")),
              part: min(1, max(0, number("part"))), playing: (row["on"] as? Bool) ?? true)
  }
}

/* The buttons on the lock screen and in the island. The system runs them in
   the app itself, which it wakes for them; a phone that is locked is asked for
   its owner's face first, and that is the system's rule and not the app's. */
@available(iOS 17.0, *)
struct SittingIntent: LiveActivityIntent {
  static let title: LocalizedStringResource = "سُنّتي"
  static let isDiscoverable = false

  @Parameter(title: "key") var key: String

  init() { key = "" }
  init(_ key: String) { self.key = key }

  func perform() async throws -> some IntentResult {
    #if DEBUG
    NSLog("sunnati card: %@", key)
    #endif
    if key == "add" { await SittingKeys.add() }
    if await !SittingKeys.tell(key) { await SittingKeys.clear() }
    return .result()
  }
}

enum SittingKeys {
  /* the page, set by the app once it has one and never by the widgets */
  @MainActor static var page: ((String) -> Void)?

  @MainActor static func tell(_ key: String) -> Bool {
    page?(key)
    return page != nil
  }

  /* counted with the page asleep, and handed to it when it wakes */
  static let owed = "tasbihOwed"

  /* Written down first and shown after it. The system can come to a press a
     moment late, when the app is open again and its card gone, and the press
     counted all the same. */
  @available(iOS 17.0, *)
  static func add() async {
    UserDefaults.standard.set(UserDefaults.standard.integer(forKey: owed) + 1, forKey: owed)
    for one in Activity<SittingAttributes>.activities where one.content.state.kind == "count" {
      var next = one.content.state
      next.add()
      await one.update(ActivityContent(state: next, staleDate: nil))
      return
    }
  }

  /* The app was closed and its sound with it, and the card of the verse was
     left behind with nothing to answer its buttons: it goes at the first press.
     A tasbih needs no page to be counted, and stays. */
  @available(iOS 16.2, *)
  static func clear() async {
    for one in Activity<SittingAttributes>.activities where one.content.state.kind == "verse" {
      await one.end(nil, dismissalPolicy: .immediate)
    }
  }
}
