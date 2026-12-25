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
  /* No tool puts a complication on a face, so a trial build says in the log what
     this one, which runs apart from the app, found that the app had left it
     (.github/workflows/ios-check.yml). */
  private func read() -> Handed? {
    let data = Handed.read()
    #if DEBUG
    NSLog("sunnati face reads %d days", data?.days.count ?? 0)
    #endif
    return data
  }

  func placeholder(in context: Context) -> FaceEntry { FaceEntry(date: Date(), data: read()) }

  func getSnapshot(in context: Context, completion: @escaping (FaceEntry) -> Void) {
    completion(FaceEntry(date: Date(), data: read()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<FaceEntry>) -> Void) {
    let data = read(), now = Date()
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
