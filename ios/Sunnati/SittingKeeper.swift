import ActivityKit
import Foundation

/* Leaving the app while a recitation follows its verses, or in the middle of a
   tasbih, keeps it in sight on the lock screen and in the island. The page says
   ahead of time what would stay (js/float.js), since a sitting may only be
   started while the app is still on the screen, and moves it along afterwards:
   a recitation keeps the page awake, and a tasbih counted from the lock screen
   is counted here (SittingKeys) and handed to the page when it wakes. */
@available(iOS 16.2, *)
@MainActor
final class Sitting {
  static let shared = Sitting()

  private var held: SittingAttributes.ContentState?
  private var about = SittingAttributes(rightToLeft: true, digits: "")
  private var live: Activity<SittingAttributes>?

  /* the reader may turn these off for the app in the phone's settings */
  static var allowed: Bool { ActivityAuthorizationInfo().areActivitiesEnabled }

  /* The page's word: what would stay, told again with every verse and every
     tasbiha, or nothing at all, once the sound has ended or the count is done. */
  func hold(_ json: String) {
    guard let row = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any], !row.isEmpty else {
      held = nil
      end()
      return
    }
    about = SittingAttributes(rightToLeft: (row["rtl"] as? Bool) ?? true, digits: row["digits"] as? String ?? "")
    let state = SittingAttributes.ContentState(row)
    held = state
    guard let live = live else { return }
    Task { await live.update(ActivityContent(state: state, staleDate: nil)) }
  }

  func leave() {
    guard live == nil, let state = held, Sitting.allowed else { return }
    live = try? Activity.request(attributes: about, content: ActivityContent(state: state, staleDate: nil), pushType: nil)
  }

  /* The app is being closed, and a recitation ends with it: the card of a verse
     that nobody recites is taken down while there is still a moment for it. */
  nonisolated static func closing() {
    let done = DispatchSemaphore(value: 0)
    Task.detached {
      await SittingKeys.clear()
      done.signal()
    }
    _ = done.wait(timeout: .now() + 2)
  }

  /* Nothing would stay, or the app is open again and the page shows it itself.
     The ones standing now and no other: a sitting begun a moment later is not
     to be ended by the end of the one before it. */
  func end() {
    live = nil
    let standing = Activity<SittingAttributes>.activities
    guard !standing.isEmpty else { return }
    Task { for one in standing { await one.end(nil, dismissalPolicy: .immediate) } }
  }
}
