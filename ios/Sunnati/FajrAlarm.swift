import ActivityKit
import AlarmKit
import Foundation
import SwiftUI

/* A notification does not wake a sleeper: a phone in silence keeps it quiet, and
   so does the sleep focus. From iOS 26 an app may set an alarm that rings over
   both, as the clock's own does, until it is stopped, and this one rings at the
   fajr of each of the days ahead, or some minutes before it, in the voice of the
   muadhin the reader chose. The page works out the minutes and hands them over
   whenever the times are worked out again (js/alarm.js). */
@available(iOS 26.0, *)
struct FajrAlarmMetadata: AlarmMetadata {}

@available(iOS 26.0, *)
enum FajrAlarm {
  /* the alarms that are set, each by its moment, and what they say and sound */
  private static let kept = "fajrAlarms"
  private static let dressed = "fajrAlarmsAs"

  /* the switch on the reminders screen: the phone asks the reader once, and
     the page is told what he answered */
  static func ask() async -> Bool {
    switch AlarmManager.shared.authorizationState {
    case .authorized: return true
    case .denied: return false
    default:
      do { return try await AlarmManager.shared.requestAuthorization() == .authorized } catch {
        /* the phone would not even ask: the page says that no alarm is set, and
           the reason is kept where a report of a fault carries it */
        NSLog("sunnati alarm: not asked, %@", String(describing: error))
        return false
      }
    }
  }

  static var allowed: Bool { AlarmManager.shared.authorizationState == .authorized }

  /* one list at a time: two handed over together would each set what the other
     had not yet seen */
  @MainActor private static var turn: Task<Void, Never> = Task {}

  @MainActor static func set(_ times: [Date], title: String, stop: String, sound: String?) {
    let before = turn
    turn = Task { await before.value; await put(times, title: title, stop: stop, sound: sound) }
  }

  /* The page hands over the whole list each time it opens. An alarm that stands
     already is left standing, one no longer on the list is taken away, so a
     place that changed or a choice turned off leaves nothing to ring, and the
     days that are new are added. */
  private static func put(_ times: [Date], title: String, stop: String, sound: String?) async {
    let d = UserDefaults.standard
    let dress = title + "|" + (sound ?? "")
    let same = d.string(forKey: dressed) == dress
    let ahead = times.filter { $0 > Date() }.sorted()
    let wanted = Set(ahead.map(stamp))
    var standing = d.dictionary(forKey: kept) as? [String: String] ?? [:]
    for (at, name) in standing where !same || !wanted.contains(at) {
      if let id = UUID(uuidString: name) { try? AlarmManager.shared.cancel(id: id) }
      standing[at] = nil
    }
    d.set(standing, forKey: kept)
    d.set(dress, forKey: dressed)
    guard allowed else { return }
    for at in ahead where standing[stamp(at)] == nil {
      let id = UUID()
      let about = AlarmAttributes<FajrAlarmMetadata>(
        presentation: AlarmPresentation(alert: alert(title, stop)),
        metadata: FajrAlarmMetadata(),
        /* the gold the island has: the phone writes the alarm's words in this
           colour, on black, where the app's red could hardly be read */
        tintColor: Color(red: 1.0, green: 0.88, blue: 0.70))
      let voice: AlertConfiguration.AlertSound = sound.map { .named($0) } ?? .default
      let alarm = AlarmManager.AlarmConfiguration<FajrAlarmMetadata>.alarm(
        schedule: .fixed(at), attributes: about, sound: voice)
      /* the phone keeps only so many for an app, and the nearest are set first */
      do { _ = try await AlarmManager.shared.schedule(id: id, configuration: alarm) } catch {
        NSLog("sunnati alarm: %d set, then %@", standing.count, String(describing: error))
        break
      }
      standing[stamp(at)] = id.uuidString
      d.set(standing, forKey: kept)
    }
  }

  private static func stamp(_ at: Date) -> String { String(Int(at.timeIntervalSince1970)) }

  /* From iOS 26.1 the phone draws the stop itself, and before it the app names
     it. The words come from the page in the reader's language. */
  private static func alert(_ title: String, _ stop: String) -> AlarmPresentation.Alert {
    let words = LocalizedStringResource(stringLiteral: title)
    if #available(iOS 26.1, *) { return AlarmPresentation.Alert(title: words) }
    return AlarmPresentation.Alert(
      title: words,
      stopButton: AlarmButton(text: LocalizedStringResource(stringLiteral: stop), textColor: .white, systemImageName: "stop.fill"))
  }
}
