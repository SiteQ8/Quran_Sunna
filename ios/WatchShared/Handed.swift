import Foundation
import SwiftUI

/* What the phone hands the watch (docs/js/watch.js): a month of days with the
   times of the five prayers, and the words and figures of the reader's own
   language. The watch works nothing out for itself but which of them is next,
   so it never says what the phone would not. The app keeps it where its
   complications read it too. */
struct Handed: Codable, Equatable {
  struct Day: Codable, Equatable {
    let d: String
    let w: String
    let h: String
    /* the five in milliseconds, nought where a prayer has no time that day */
    let at: [Double]
    /* the minutes from each adhan to its iqama */
    let iq: [Int]
  }

  struct Phrase: Codable, Equatable, Hashable {
    let t: String
    let n: Int
  }

  let v: Int
  let lang: String
  let rtl: Bool
  let digits: String
  let h24: Bool
  let am: String
  let pm: String
  let place: String
  let qibla: Double?
  let names: [String]
  let friday: String
  let days: [Day]
  let phrases: [Phrase]
  let titles: [String: String]
  let words: [String: String]
}

struct Prayer: Identifiable, Equatable {
  let id: String
  let name: String
  let at: Date
  let iqama: Date?
}

/* what a moment is called: the prayer that is coming, or the iqama of the one
   whose adhan has gone, and how far along it is */
struct Moment: Equatable {
  let head: String
  let name: String
  let clock: String
  let from: Date
  let to: Date

  func part(_ now: Date) -> Double {
    min(1, max(0, now.timeIntervalSince(from) / max(1, to.timeIntervalSince(from))))
  }
}

extension Handed {
  static let group = "group.com.eworldq8.sunnati"
  static let key = "watch"

  static func read() -> Handed? {
    guard let raw = UserDefaults(suiteName: group)?.data(forKey: key) else { return nil }
    return try? JSONDecoder().decode(Handed.self, from: raw)
  }

  func word(_ key: String) -> String { words[key] ?? "" }

  /* a number in the figures of the reader's language */
  func figures(_ text: String) -> String {
    guard digits.count == 10, digits != "0123456789" else { return text }
    let map = Array(digits)
    return String(text.map { c -> Character in
      if c.isASCII, let v = c.wholeNumberValue { return map[v] }
      return c
    })
  }

  /* the system draws a running clock by itself, in the figures of a locale */
  var locale: Locale {
    switch lang {
    case "fa": return Locale(identifier: "fa")
    case "bn": return Locale(identifier: "bn")
    default: return Locale(identifier: "en")
    }
  }

  func clock(_ at: Date, bare: Bool = false) -> String {
    let c = Calendar(identifier: .gregorian).dateComponents([.hour, .minute], from: at)
    let h = c.hour ?? 0
    let m = String(format: "%02d", c.minute ?? 0)
    if h24 { return figures(String(format: "%02d", h) + ":" + m) }
    let text = figures(String(h % 12 == 0 ? 12 : h % 12) + ":" + m)
    return bare ? text : text + " " + (h < 12 ? am : pm)
  }

  private static func named(_ at: Date) -> String {
    let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: at)
    return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
  }

  func day(_ at: Date) -> Day? {
    let name = Handed.named(at)
    return days.first { $0.d == name }
  }

  func prayers(on day: Day) -> [Prayer] {
    day.at.enumerated().compactMap { i, ms in
      guard ms > 0, i < names.count else { return nil }
      let at = Date(timeIntervalSince1970: ms / 1000)
      let jumuah = i == 1 && !friday.isEmpty && Calendar(identifier: .gregorian).component(.weekday, from: at) == 6
      let wait = i < day.iq.count ? day.iq[i] : 0
      return Prayer(id: day.d + "-" + String(i), name: jumuah ? friday : names[i], at: at,
                    iqama: wait > 0 ? at.addingTimeInterval(Double(wait) * 60) : nil)
    }
  }

  func moment(_ now: Date) -> Moment? {
    let all = days.flatMap { prayers(on: $0) }
    guard let i = all.firstIndex(where: { $0.at > now }) else { return nil }
    if i > 0, let iqama = all[i - 1].iqama, iqama > now {
      return Moment(head: word("iqama"), name: all[i - 1].name, clock: clock(iqama), from: all[i - 1].at, to: iqama)
    }
    let from = i > 0 ? all[i - 1].at : all[i].at.addingTimeInterval(-6 * 3600)
    return Moment(head: word("next"), name: all[i].name, clock: clock(all[i].at), from: min(from, now), to: all[i].at)
  }

  /* every moment at which what is shown changes */
  func turns(after now: Date, hours: Double) -> [Date] {
    let end = now.addingTimeInterval(hours * 3600)
    let all = days.flatMap { prayers(on: $0) }.flatMap { p in [p.at] + (p.iqama.map { [$0] } ?? []) }
    return all.filter { $0 > now && $0 <= end }.sorted()
  }
}

/* the app's own faces, as on the phone */
func plex(_ size: CGFloat, _ weight: Font.Weight = .regular, rtl: Bool) -> Font {
  let base = rtl ? "IBMPlexSansArabic" : "IBMPlexSans"
  switch weight {
  case .semibold: return .custom(base + "-SmBld", size: size)
  case .bold: return .custom(base + "-Bold", size: size)
  default: return .custom(base, size: size)
  }
}

/* gold and burgundy on the watch's black */
enum Ink {
  static let gold = Color(red: 1.0, green: 0.88, blue: 0.70)
  static let deep = Color(red: 0.557, green: 0.141, blue: 0.141)
  static let quiet = Color.white.opacity(0.62)
  static let track = Color.white.opacity(0.14)
}
