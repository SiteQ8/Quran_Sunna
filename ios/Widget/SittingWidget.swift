import ActivityKit
import AppIntents
import SwiftUI
import WidgetKit

/* What the lock screen and the island show once the app is left: the verse
   being recited, moving on with the reciter, or a tasbih with a button that
   counts. On paper as the widgets are, and on the island in white, which is
   always black. */

/* a face by the way the page reads, for a view with no page's words to ask */
@available(iOSApplicationExtension 16.2, *)
private func letter(_ about: SittingAttributes, _ size: CGFloat, _ face: Face) -> Font {
  let base = about.rightToLeft ? "IBMPlexSansArabic" : "IBMPlexSans"
  switch face {
  case .regular: return .custom(base, size: size)
  case .semibold: return .custom(base + "-SmBld", size: size)
  case .bold: return .custom(base + "-Bold", size: size)
  }
}

@available(iOSApplicationExtension 16.2, *)
private struct SittingButton: View {
  let key: String
  let icon: String
  let size: CGFloat
  let back: Color
  let ink: Color

  var body: some View {
    if #available(iOSApplicationExtension 17.0, *) {
      Button(intent: SittingIntent(key)) {
        Image(systemName: icon).font(.system(size: size * 0.42, weight: .semibold))
          .foregroundStyle(ink).frame(width: size, height: size).background(Circle().fill(back))
      }
      .buttonStyle(.plain)
      .accessibilityLabel(name)
    }
  }

  private var name: LocalizedStringKey {
    switch key {
    case "add": return "أضف تسبيحة"
    case "next": return "الآية التالية"
    case "prev": return "الآية السابقة"
    default: return "تشغيل أو إيقاف مؤقت"
    }
  }
}

@available(iOSApplicationExtension 16.2, *)
private struct Verse: View {
  let words: String
  let size: CGFloat
  let ink: Color

  var body: some View {
    Text(words).font(.custom("AmiriQuran-Regular", size: size)).foregroundStyle(ink)
      .multilineTextAlignment(.center).lineLimit(3).minimumScaleFactor(0.55)
      .environment(\.layoutDirection, .rightToLeft)
      .frame(maxWidth: .infinity)
  }
}

@available(iOSApplicationExtension 16.2, *)
private struct SittingOnLock: View {
  let state: SittingAttributes.ContentState
  let about: SittingAttributes

  var body: some View {
    Group { if state.kind == "count" { count } else { verse } }
      .padding(.horizontal, 18).padding(.vertical, 14)
      .environment(\.layoutDirection, about.rightToLeft ? .rightToLeft : .leftToRight)
  }

  private var verse: some View {
    VStack(spacing: 8) {
      HStack {
        Text(state.top).font(letter(about, 14, .bold)).foregroundStyle(Palette.accent)
        Spacer()
        Text(state.side).font(letter(about, 13, .semibold)).foregroundStyle(Palette.muted)
      }
      Verse(words: state.words, size: 22, ink: Palette.ink).opacity(state.playing ? 1 : 0.55)
      HStack(spacing: 14) {
        ProgressView(value: state.part).tint(Palette.accent)
        /* playback reads left to right in every language, as the phone's own
           player does */
        HStack(spacing: 10) {
          SittingButton(key: "prev", icon: "backward.end.fill", size: 34, back: Palette.accent.opacity(0.12), ink: Palette.accent)
          SittingButton(key: "toggle", icon: state.playing ? "pause.fill" : "play.fill", size: 34, back: Palette.accent, ink: Palette.paper)
          SittingButton(key: "next", icon: "forward.end.fill", size: 34, back: Palette.accent.opacity(0.12), ink: Palette.accent)
        }
        .environment(\.layoutDirection, .leftToRight)
      }
    }
  }

  private var count: some View {
    HStack(spacing: 16) {
      VStack(alignment: .leading, spacing: 6) {
        Text(state.top).font(letter(about, 17, .bold)).foregroundStyle(Palette.ink).lineLimit(2).minimumScaleFactor(0.7)
        Text(state.note).font(letter(about, 13, .regular)).foregroundStyle(Palette.muted)
        ProgressView(value: state.part).tint(Palette.accent)
      }
      Text(verbatim: about.figures(state.count)).font(letter(about, 44, .semibold).monospacedDigit())
        .foregroundStyle(Palette.accent).lineLimit(1).minimumScaleFactor(0.5).frame(minWidth: 56)
        .contentTransition(.numericText())  // the figures roll over at each press
      SittingButton(key: "add", icon: "plus", size: 58, back: Palette.accent, ink: Palette.paper)
    }
  }
}

@available(iOSApplicationExtension 16.2, *)
struct SittingWidget: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: SittingAttributes.self) { context in
      SittingOnLock(state: context.state, about: context.attributes)
        .activityBackgroundTint(Palette.paper)
        .activitySystemActionForegroundColor(Palette.accent)
        .widgetURL(link(context.state))
    } dynamicIsland: { context in
      let s = context.state, about = context.attributes
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Text(s.top).font(letter(about, 15, .bold)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.7).padding(.leading, 6)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(s.kind == "count" ? s.note : s.side).font(letter(about, 13, .regular)).foregroundStyle(.white.opacity(0.7)).lineLimit(1).padding(.trailing, 6)
        }
        DynamicIslandExpandedRegion(.bottom) {
          if s.kind == "count" {
            HStack(spacing: 18) {
              Text(verbatim: about.figures(s.count)).font(letter(about, 46, .semibold).monospacedDigit()).foregroundStyle(Palette.gold)
                .contentTransition(.numericText())
              Spacer()
              SittingButton(key: "add", icon: "plus", size: 58, back: Palette.gold, ink: .black)
            }
            .padding(.horizontal, 10)
          } else {
            VStack(spacing: 6) {
              Verse(words: s.words, size: 20, ink: .white)
              HStack(spacing: 18) {
                SittingButton(key: "prev", icon: "backward.end.fill", size: 36, back: .white.opacity(0.14), ink: .white)
                SittingButton(key: "toggle", icon: s.playing ? "pause.fill" : "play.fill", size: 36, back: Palette.gold, ink: .black)
                SittingButton(key: "next", icon: "forward.end.fill", size: 36, back: .white.opacity(0.14), ink: .white)
              }
              .environment(\.layoutDirection, .leftToRight)
            }
          }
        }
      } compactLeading: {
        Image(systemName: mark(s)).foregroundStyle(Palette.gold)
      } compactTrailing: {
        /* the count, or the number of the verse */
        Text(verbatim: about.figures(s.count)).font(letter(about, 14, .semibold).monospacedDigit()).foregroundStyle(.white)
      } minimal: {
        if s.kind == "count" {
          Text(verbatim: about.figures(s.count)).font(letter(about, 13, .semibold).monospacedDigit()).foregroundStyle(Palette.gold)
        } else {
          Image(systemName: mark(s)).foregroundStyle(Palette.gold)
        }
      }
      .widgetURL(link(s))
      .keylineTint(Palette.gold)
    }
  }

  private func mark(_ s: SittingAttributes.ContentState) -> String { s.kind == "count" ? "circle.hexagongrid" : "book" }

  private func link(_ s: SittingAttributes.ContentState) -> URL { URL(string: "sunnati://screen/" + (s.kind == "count" ? "tasbih" : "reader"))! }
}
