import SwiftUI
import WidgetKit

/* What a complication shows in each of its shapes. It is kept apart from the
   widget so the app can draw it for a picture too (-page 9 in a trial build),
   since no tool puts a complication on a face. */
struct Face: View {
  let d: Handed
  let m: Moment
  let now: Date
  let family: WidgetFamily

  var body: some View {
    shape
      .environment(\.layoutDirection, d.rtl ? .rightToLeft : .leftToRight)
      .environment(\.locale, d.locale)
  }

  @ViewBuilder private var shape: some View {
    switch family {
    case .accessoryInline:
      Text(m.name + " " + m.clock)
    case .accessoryCorner:
      Text(d.clock(m.to, bare: true)).font(plex(20, .semibold, rtl: d.rtl).monospacedDigit())
        .widgetCurvesContent()
        .widgetLabel {
          ProgressView(timerInterval: m.from...m.to, countsDown: false) { Text(m.name) } currentValueLabel: { Text(m.name) }
            .tint(Ink.gold)
        }
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 1) {
        Text(m.head).font(plex(12, rtl: d.rtl)).foregroundStyle(.secondary)
        HStack(alignment: .firstTextBaseline, spacing: 6) {
          Text(m.name).font(plex(18, .semibold, rtl: d.rtl)).widgetAccentable()
          Text(m.clock).font(plex(14, rtl: d.rtl))
        }
        Text(timerInterval: now...max(now, m.to), countsDown: true).font(plex(15, rtl: d.rtl).monospacedDigit())
      }
      .lineLimit(1).minimumScaleFactor(0.7).frame(maxWidth: .infinity, alignment: .leading)
    default:
      ZStack {
        ProgressView(timerInterval: m.from...m.to, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
          .progressViewStyle(.circular).tint(Ink.gold)
        VStack(spacing: -2) {
          Text(m.name).font(plex(11, .semibold, rtl: d.rtl)).widgetAccentable()
          Text(d.clock(m.to, bare: true)).font(plex(12, rtl: d.rtl).monospacedDigit())
        }
        .lineLimit(1).minimumScaleFactor(0.6).padding(.horizontal, 7)
      }
    }
  }
}
