import CoreLocation
import SwiftUI
import WatchKit

/* سنتي on the wrist: the prayer that is coming, the day's times, a tasbih that
   counts under the thumb without a look, the adhkar, and the qibla. One screen
   for each, turned with the crown. */
@main
struct SunnatiWatch: App {
  @StateObject private var store = WatchStore.shared
  @Environment(\.scenePhase) private var phase

  var body: some Scene {
    WindowGroup {
      Pages().environmentObject(store)
    }
    .onChange(of: phase) { _, now in
      if now == .active { store.look() } else { store.send() }
    }
  }
}

struct Pages: View {
  @EnvironmentObject private var store: WatchStore
  @State private var page = Pages.first

  /* -page <n>: which of them a picture is taken of */
  private static var first: Int {
    #if DEBUG
    let args = ProcessInfo.processInfo.arguments
    if let i = args.firstIndex(of: "-page"), i + 1 < args.count { return Int(args[i + 1]) ?? 0 }
    #endif
    return 0
  }

  var body: some View {
    if let d = store.data, d.moment(Date()) != nil {
      TabView(selection: $page) {
        NextPage(d: d).tag(0)
        TimesPage(d: d).tag(1)
        TasbihPage(d: d).tag(2)
        AdhkarPage(d: d).tag(3)
        if let qibla = d.qibla, CLLocationManager.headingAvailable() || page == 4 {
          QiblaPage(d: d, qibla: qibla).tag(4)
        }
        #if DEBUG
        if page == 9 { Faces(d: d).tag(9) }
        #endif
      }
      .tabViewStyle(.verticalPage)
      .environment(\.layoutDirection, d.rtl ? .rightToLeft : .leftToRight)
      .environment(\.locale, d.locale)
    } else {
      Text("افتح سنتي على هاتفك مرة لتصل المواقيت إلى الساعة")
        .font(.body).multilineTextAlignment(.center).padding()
    }
  }
}

#if DEBUG
/* the complications side by side, for a picture of them */
private struct Faces: View {
  let d: Handed

  var body: some View {
    let now = Date()
    if let m = d.moment(now) {
      VStack(spacing: 8) {
        HStack(spacing: 12) {
          Face(d: d, m: m, now: now, family: .accessoryCircular).frame(width: 50, height: 50)
          Face(d: d, m: m, now: now, family: .accessoryCorner).frame(width: 60, height: 40)
        }
        Face(d: d, m: m, now: now, family: .accessoryRectangular).frame(width: 172, height: 70)
        Face(d: d, m: m, now: now, family: .accessoryInline)
      }
    }
  }
}
#endif

/* A ring that fills from the top the way a clock goes, whichever way the page
   reads: a shape is turned over with the page, and this one began at the foot. */
struct Ring: View {
  let part: Double
  var width: CGFloat = 6

  var body: some View {
    ZStack {
      Circle().stroke(Ink.track, lineWidth: width)
      if part > 0 {
        Circle().trim(from: 0, to: part)
          .stroke(Ink.gold, style: StrokeStyle(lineWidth: width, lineCap: .round))
          .rotationEffect(.degrees(-90))
      }
    }
    .padding(width / 2)
    .environment(\.layoutDirection, .leftToRight)
  }
}

// MARK: - the prayer that is coming

struct NextPage: View {
  let d: Handed

  var body: some View {
    /* drawn anew at every turn of the day, and the ring moves on between */
    TimelineView(.periodic(from: .now, by: 20)) { line in
      if let m = d.moment(line.date) {
        ZStack {
          Ring(part: m.part(line.date))
          VStack(spacing: 1) {
            /* the first and the last stand where the ring closes in on them */
            Text(m.head).font(plex(13, rtl: d.rtl)).foregroundStyle(Ink.quiet).padding(.horizontal, 14)
            Text(m.name).font(plex(24, .semibold, rtl: d.rtl)).foregroundStyle(Ink.gold)
            Text(timerInterval: line.date...max(line.date, m.to), countsDown: true)
              .font(plex(25, rtl: d.rtl).monospacedDigit()).multilineTextAlignment(.center)
            Text(m.clock).font(plex(14, rtl: d.rtl)).foregroundStyle(Ink.quiet).padding(.horizontal, 14)
          }
          .lineLimit(1).minimumScaleFactor(0.6).padding(.horizontal, 22)
        }
        .aspectRatio(1, contentMode: .fit)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .combine)
      }
    }
  }
}

// MARK: - the day's times

struct TimesPage: View {
  let d: Handed

  var body: some View {
    TimelineView(.everyMinute) { line in
      /* once the isha has gone, the day to know about is the next one */
      let today = d.day(line.date).map { d.prayers(on: $0) } ?? []
      let gone = today.last.map { $0.at <= line.date } ?? true
      let at = gone ? line.date.addingTimeInterval(86400) : line.date
      let rows = gone ? d.day(at).map { d.prayers(on: $0) } ?? [] : today
      let next = rows.first { $0.at > line.date }
      ScrollView {
        VStack(alignment: .leading, spacing: 5) {
          Text(d.day(at).map { (gone ? d.word("tomorrow") + " " : "") + $0.w } ?? "")
            .font(plex(15, .semibold, rtl: d.rtl)).foregroundStyle(Ink.gold).padding(.horizontal, 9)
          Text(d.day(at)?.h ?? "").font(plex(12, rtl: d.rtl)).foregroundStyle(Ink.quiet).padding(.horizontal, 9).padding(.bottom, 3)
          ForEach(rows) { p in
            HStack {
              Text(p.name)
              Spacer(minLength: 6)
              Text(d.clock(p.at)).monospacedDigit().layoutPriority(1)
            }
            .font(plex(16, p == next ? .semibold : .regular, rtl: d.rtl))
            .lineLimit(1).minimumScaleFactor(0.7)
            .padding(.vertical, 5).padding(.horizontal, 9)
            .background(p == next ? Ink.deep : Color.white.opacity(0.07), in: RoundedRectangle(cornerRadius: 9))
            .accessibilityElement(children: .combine)
          }
        }
        .padding(.horizontal, 3)
      }
    }
  }
}

// MARK: - the tasbih

/* the whole screen counts, and on a watch that knows it, two taps of the
   fingers do too */
private struct TwoTaps: ViewModifier {
  func body(content: Content) -> some View {
    if #available(watchOS 11.0, *) { content.handGestureShortcut(.primaryAction) } else { content }
  }
}

struct TasbihPage: View {
  let d: Handed
  @ObservedObject private var tasbih = TasbihCount.shared
  @State private var choosing = false

  var body: some View {
    let phrase = tasbih.phrase(in: d)
    let round = tasbih.count % max(1, phrase.n)
    ZStack(alignment: .bottom) {
      Button { tasbih.add(phrase.n) } label: {
        ZStack {
          Ring(part: tasbih.count > 0 && round == 0 ? 1 : Double(round) / Double(max(1, phrase.n)))
          VStack(spacing: 0) {
            Text(phrase.t).font(plex(15, .semibold, rtl: d.rtl)).foregroundStyle(Ink.gold)
              .multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.6)
            Text(d.figures(String(tasbih.count))).font(plex(44, rtl: d.rtl).monospacedDigit())
              .lineLimit(1).minimumScaleFactor(0.5).contentTransition(.numericText())
            Text(d.word("target") + " " + d.figures(String(phrase.n)))
              .font(plex(12, rtl: d.rtl)).foregroundStyle(Ink.quiet)
          }
          .padding(.horizontal, 22)
        }
        .aspectRatio(1, contentMode: .fit)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(Rectangle())
      }
      .buttonStyle(.plain)
      .modifier(TwoTaps())
      .accessibilityLabel(Text(phrase.t))
      .accessibilityValue(Text(String(tasbih.count)))

      HStack {
        small("arrow.counterclockwise", d.word("again")) { tasbih.clear() }
        Spacer()
        small("list.bullet", d.word("tasbih")) { choosing = true }
      }
      /* in the corners under the ring, where the watch keeps its own */
      .padding(.horizontal, 10).padding(.bottom, 8)
      .ignoresSafeArea(.container, edges: .bottom)
    }
    .onDisappear { WatchStore.shared.send() }
    .sheet(isPresented: $choosing) {
      List(Array(d.phrases.enumerated()), id: \.offset) { i, one in
        Button {
          tasbih.choose(i)
          choosing = false
        } label: {
          HStack {
            Text(one.t).font(plex(15, rtl: d.rtl))
            Spacer()
            Text(d.figures(String(one.n))).font(plex(13, rtl: d.rtl)).foregroundStyle(Ink.quiet)
          }
        }
      }
      .environment(\.layoutDirection, d.rtl ? .rightToLeft : .leftToRight)
    }
  }

  private func small(_ icon: String, _ name: String, _ act: @escaping () -> Void) -> some View {
    Button(action: act) {
      Image(systemName: icon).font(.system(size: 14, weight: .semibold)).frame(width: 36, height: 36)
        .background(Circle().fill(Color.white.opacity(0.12)))
    }
    .buttonStyle(.plain)
    .accessibilityLabel(Text(name))
  }
}

// MARK: - the adhkar

struct AdhkarPage: View {
  let d: Handed

  var body: some View {
    NavigationStack {
      /* its name is the first row and not a title: a watch set to another
         language keeps its clock where an Arabic title stands */
      List {
        Text(d.word("adhkar")).font(plex(15, .semibold, rtl: d.rtl)).foregroundStyle(Ink.gold)
          .listRowBackground(Color.clear)
        ForEach(Adhkar.all) { list in
          NavigationLink(value: list) {
            Text(d.titles[list.key] ?? list.title).font(plex(16, rtl: d.rtl))
          }
        }
      }
      .navigationDestination(for: DhikrList.self) { DhikrReader(d: d, list: $0) }
    }
  }
}

struct DhikrReader: View {
  let d: Handed
  let list: DhikrList
  @State private var at = 0
  @State private var left = 0
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    if at < list.items.count {
      let item = list.items[at]
      ScrollViewReader { reader in
        ScrollView {
          VStack(spacing: 10) {
            Text(d.figures(String(at + 1)) + " " + d.word("of") + " " + d.figures(String(list.items.count)))
              .font(plex(12, rtl: d.rtl)).foregroundStyle(Ink.quiet).id("top")
            /* the words are Arabic whatever the reader's language */
            Text(item.t).font(plex(18, rtl: true)).lineSpacing(6).multilineTextAlignment(.center)
              .environment(\.layoutDirection, .rightToLeft)
            Text(d.figures(String(left > 0 ? left : item.c))).font(plex(22, .semibold, rtl: d.rtl))
              .foregroundStyle(Ink.gold).frame(width: 52, height: 52)
              .background(Circle().fill(Ink.deep))
          }
          .frame(maxWidth: .infinity).padding(.horizontal, 4)
          .contentShape(Rectangle())
          .onTapGesture { say(item, reader) }
          .accessibilityAddTraits(.isButton)
        }
      }
    } else {
      VStack(spacing: 8) {
        Image(systemName: "checkmark").font(.system(size: 30, weight: .semibold)).foregroundStyle(Ink.gold)
        Text(d.word("done")).font(plex(18, .semibold, rtl: d.rtl))
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .contentShape(Rectangle())
      .onTapGesture { dismiss() }
    }
  }

  /* one said: the count goes down, and at its end the next one opens from its
     top */
  private func say(_ item: Dhikr, _ reader: ScrollViewProxy) {
    let now = (left > 0 ? left : item.c) - 1
    if now > 0 {
      left = now
      WKInterfaceDevice.current().play(.click)
      return
    }
    left = 0
    at += 1
    if at < list.items.count {
      reader.scrollTo("top", anchor: .top)
      WKInterfaceDevice.current().play(.directionUp)
    } else {
      WKInterfaceDevice.current().play(.success)
      WatchStore.shared.finished(list.key)
    }
  }
}

// MARK: - the qibla

/* Which way the top of the watch points. With the reader's leave the watch
   knows where the true north lies; without it the needle's own north is used,
   which in the Gulf is off by some three degrees. */
final class Compass: NSObject, ObservableObject, CLLocationManagerDelegate {
  @Published private(set) var heading: Double?
  private let manager = CLLocationManager()

  func start() {
    manager.delegate = self
    manager.desiredAccuracy = kCLLocationAccuracyThreeKilometers
    if manager.authorizationStatus == .notDetermined { manager.requestWhenInUseAuthorization() }
    manager.startUpdatingHeading()
    manager.startUpdatingLocation()
  }

  func stop() {
    manager.stopUpdatingHeading()
    manager.stopUpdatingLocation()
  }

  func locationManager(_ manager: CLLocationManager, didUpdateHeading new: CLHeading) {
    guard new.headingAccuracy >= 0 else { return }
    heading = new.trueHeading >= 0 ? new.trueHeading : new.magneticHeading
  }

  func locationManager(_ manager: CLLocationManager, didUpdateLocations places: [CLLocation]) {}
  func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}
}

struct QiblaPage: View {
  let d: Handed
  let qibla: Double
  @StateObject private var compass = Compass()

  var body: some View {
    let turn = compass.heading.map { (qibla - $0 + 540).truncatingRemainder(dividingBy: 360) - 180 }
    let facing = turn.map { abs($0) < 5 } ?? false
    VStack(spacing: 6) {
      ZStack {
        Circle().stroke(facing ? Ink.gold : Ink.track, lineWidth: 5)
        Image(systemName: "location.north.fill").font(.system(size: 46))
          .foregroundStyle(facing ? Ink.gold : .white)
          .rotationEffect(.degrees(turn ?? 0)).opacity(turn == nil ? 0.3 : 1)
      }
      .frame(maxWidth: 118, maxHeight: 118)
      Text(facing ? d.word("facing") : d.word("turn")).font(plex(14, facing ? .semibold : .regular, rtl: d.rtl))
        .foregroundStyle(facing ? Ink.gold : Ink.quiet).multilineTextAlignment(.center)
        .lineLimit(3).minimumScaleFactor(0.7)
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .onAppear { compass.start() }
    .onDisappear { compass.stop() }
    .onChange(of: facing) { _, now in
      if now { WKInterfaceDevice.current().play(.success) }
    }
  }
}
