import SwiftUI
import WidgetKit

/* The prayer that is coming, on the face of the watch and in its stack, from
   what the phone handed the app (WatchShared/Handed.swift). It turns at every
   adhan and iqama without waking anything. */
struct FaceEntry: TimelineEntry {
  let date: Date
  let data: Handed?
}

struct FaceProvider: TimelineProvider {
  func placeholder(in context: Context) -> FaceEntry { FaceEntry(date: Date(), data: Handed.read()) }

  func getSnapshot(in context: Context, completion: @escaping (FaceEntry) -> Void) {
    completion(FaceEntry(date: Date(), data: Handed.read()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<FaceEntry>) -> Void) {
    let data = Handed.read(), now = Date()
    let turns = data?.turns(after: now, hours: 36) ?? []
    let entries = [now] + turns.map { $0.addingTimeInterval(1) }
    completion(Timeline(entries: entries.map { FaceEntry(date: $0, data: data) }, policy: .atEnd))
  }
}

struct FaceView: View {
  let entry: FaceEntry
  @Environment(\.widgetFamily) private var family

  var body: some View {
    Group {
      if let d = entry.data, let m = d.moment(entry.date) {
        Face(d: d, m: m, now: entry.date, family: family)
      } else {
        Image(systemName: "moon.stars")
      }
    }
    .containerBackground(for: .widget) { Color.clear }
  }
}

@main
struct WatchFaces: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "WatchNextPrayer", provider: FaceProvider()) { FaceView(entry: $0) }
      .configurationDisplayName("الصلاة القادمة")
      .description("الصلاة القادمة ووقتها والباقي عليها")
      .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryRectangular, .accessoryInline])
  }
}
