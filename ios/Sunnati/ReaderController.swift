import UIKit
import WebKit
import UserNotifications
import AVFoundation
import WidgetKit
import StoreKit
#if DEBUG
import MediaPlayer
#endif

/* wrapped so the app still builds where WidgetKit is missing */
enum WidgetCentre {
  static func reload() {
    if #available(iOS 14.0, *) { WidgetCenter.shared.reloadAllTimelines() }
  }
}

/* The site in a web view, plus the bridge the page already talks to. Android
   exposes SunnatiApp with its methods; the page checks for each before
   calling it, so iOS answers the ones a phone can honour and stays quiet about
   the rest rather than pretending. */
final class ReaderController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, UIDocumentInteractionControllerDelegate {
  private let site = URL(string: "https://sunnati.3li.info/")!
  private var web: WKWebView!
  private var player: AVAudioPlayer?

  override func viewDidLoad() {
    super.viewDidLoad()
    let setup = WKWebViewConfiguration()
    setup.allowsInlineMediaPlayback = true
    setup.mediaTypesRequiringUserActionForPlayback = []
    /* An iPad asks for the desktop site by default, calls itself a Mac and
       lays a narrow window out at a desktop's width, shrunk to fit. The page
       is made for touch at any width, so it is always asked for as on a
       phone or a tablet, and its own layouts answer the width it is given. */
    setup.defaultWebpagePreferences.preferredContentMode = .mobile

    /* The page calls SunnatiApp.someMethod(...); each call is posted here as a
       message naming the method and its arguments. Declaring it before the
       page loads means the page finds the bridge on its first look. */
    /* While the store screenshots are taken the page must not ask for the
       location: the system dialog then stands in the middle of every picture.
       Passing -shooting removes the geolocation api before the page loads, so
       the page falls back to the city it already knows and asks nobody. */
    if ProcessInfo.processInfo.arguments.contains("-shooting") {
      /* and the page must not offer to set the place either: GitHub's mac is
         not in Kuwait, so the page saw a foreign zone and laid its banner
         across the bottom of every picture. It is marked as already asked. */
      let hide = """
      try { Object.defineProperty(navigator, 'geolocation', { get: function () { return undefined; } }); } catch (e) {}
      try {
        var k = 'sunnati.settings';
        var s = JSON.parse(localStorage.getItem(k) || '{}');
        s.placeAsked = true;
        localStorage.setItem(k, JSON.stringify(s));
      } catch (e) {}
      """
      setup.userContentController.addUserScript(
        WKUserScript(source: hide, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    /* The bridge names only what this wrapper answers. It used to be a Proxy
       that said yes to every name and then did nothing for most of them: the
       page saw openMap, addToCalendar, shareImage and saveFile and called them
       instead of its own web fallbacks, and each call fell into silence, or
       into a toast saying the app had failed. canNotify came back undefined
       and the page read that as notifications being off. And version came
       back undefined, so the about screen printed «حزمة أندرويد» with no
       number on an iPhone. What is not here the page handles itself. */
    let version = Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
    /* A web view inside an app reports only the languages the app was built
       with, and this one is built in Arabic alone, so an iPhone set to French
       opened the app in Arabic. The phone's own list is handed over instead,
       in its own order, for the page to choose from. Only the letters,
       figures and dashes of a language tag are kept, so nothing else can
       reach the script it is written into. */
    let languages = Locale.preferredLanguages
      .map { $0.filter { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" } }
      .joined(separator: ",")
    let adhanOn = UserDefaults.standard.object(forKey: "adhanEnabled") as? Bool ?? true
    /* what this iPhone's system has: a card on the lock screen from iOS 16.2,
       and alarms that ring over the silence from iOS 26 */
    var stays = false, alarms = false
    if #available(iOS 16.2, *) { stays = Sitting.allowed }
    if #available(iOS 26.0, *) { alarms = true }
    let bridge = """
    (function () {
      function send(name, args) {
        try { window.webkit.messageHandlers.sunnati.postMessage({ fn: name, args: args }); } catch (e) {}
        return true;
      }
      function call(name) { return function () { return send(name, Array.prototype.slice.call(arguments)); }; }
      window.SunnatiApp = {
        __canNotify: true,
        __adhanOn: \(adhanOn ? "true" : "false"),
        platform: function () { return 'ios'; },
        version: function () { return '\(version)'; },
        languages: function () { return '\(languages)'; },
        canNotify: function () { return window.SunnatiApp.__canNotify !== false; },
        isAdhanEnabled: function () { return window.SunnatiApp.__adhanOn !== false; },
        setAdhanEnabled: function (on) { window.SunnatiApp.__adhanOn = !!on; return send('setAdhanEnabled', [!!on]); },
        setReminders: call('setReminders'),
        setQiyamTimes: call('setQiyamTimes'),
        setPrayerTimes: call('setPrayerTimes'),
        setWidgetData: call('setWidgetData'),
        setAdhanSilent: call('setAdhanSilent'),
        setAdhanSound: call('setAdhanSound'),
        setQiyamSound: call('setQiyamSound'),
        setNoticeWords: call('setNoticeWords'),
        setSalawatEvery: call('setSalawatEvery'),
        setSalawatSilent: call('setSalawatSilent'),
        shareText: call('shareText'),
        requestReview: call('requestReview'),
        shareImage: call('shareImage'),
        shareImageWithText: call('shareImageWithText'),
        videoBegin: call('videoBegin'),
        videoChunk: call('videoChunk'),
        videoShare: call('videoShare'),
        videoAbort: call('videoAbort'),
        saveFile: call('saveFile'),
        saveAndOpen: call('saveAndOpen'),
        openMap: call('openMap'),
        addToCalendar: call('addToCalendar'),
        addEvent: call('addEvent'),
        canStay: function () { return \(stays); },
        holdSitting: call('holdSitting'),
        canAlarm: function () { return \(alarms); },
        askAlarm: call('askAlarm'),
        setFajrAlarm: call('setFajrAlarm'),
        setWatchData: call('setWatchData')
      };
    }());
    """
    setup.userContentController.add(self, name: "sunnati")
    setup.userContentController.addUserScript(
      WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))

    /* The page is shared with the web, where Safari ignores user-scalable
       anyway. WKWebView honours it, so it is added here alone: an app does
       not pinch, and this one has its own text size in its settings. */
    let noZoom = """
    (function () {
      var m = document.querySelector('meta[name=viewport]');
      if (m) m.setAttribute('content', m.getAttribute('content') + ',maximum-scale=1,user-scalable=no');
    }());
    """
    setup.userContentController.addUserScript(
      WKUserScript(source: noZoom, injectionTime: .atDocumentEnd, forMainFrameOnly: true))

    /* App-bound domains: without this WKWebView refuses to run a service
       worker, so the page could neither work offline nor notice a new
       version, and it waited on the http cache for every fix. The domain is
       listed in Info.plist under WKAppBoundDomains. */
    setup.limitsNavigationsToAppBoundDomains = true

    web = WKWebView(frame: view.bounds, configuration: setup)
    web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    web.navigationDelegate = self
    web.uiDelegate = self
    web.scrollView.contentInsetAdjustmentBehavior = .never
    /* three habits of a browser that make an app feel like a web page */
    web.scrollView.bounces = false
    /* the scroll indicator: a page in Arabic gets it on the left edge, a grey
       line the full height of a short screen, and it reads as a website's
       scrollbar. A native list on iOS shows one too, but briefly and on the
       right; here it is simply off, the page has no long lists that need it */
    web.scrollView.showsVerticalScrollIndicator = false
    web.scrollView.showsHorizontalScrollIndicator = false
    web.allowsLinkPreview = false
    web.allowsBackForwardNavigationGestures = false
    view.addSubview(web)
    web.load(URLRequest(url: site))
    #if DEBUG
    doWhenReady()
    #endif

    /* The adhan and the recitations must keep sounding with the screen off,
       which is what the category is for. The session is not made active here:
       an active playback session stops whatever else the phone is playing, so
       opening the app used to silence the reader's own music before anything
       had been played. It becomes active when the page plays something. */
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default)

    /* Not while the store screenshots are taken: simctl can grant location
       but has no way to grant notifications, so the question stood in the
       middle of all six pictures, and a permission dialog in a screenshot is
       a rejection. */
    if !ProcessInfo.processInfo.arguments.contains("-shooting") {
      Notifier.shared.ask { _ in }
    }

    /* A tapped reminder tells the page which one it was, and the page opens
       the screen that belongs to it. Letters only: the kind comes back from
       the notification store and is put inside a script, so nothing else is
       let through. */
    Notifier.shared.onTap = { [weak self] kind in
      let safe = kind.filter { $0.isLetter }
      guard !safe.isEmpty else { return }
      DispatchQueue.main.async { self?.cameFrom(safe) }
    }

    /* a watch, once there is one, and what was counted on it */
    WatchLink.shared.found = { [weak self] in self?.askForWatch() }
    WatchLink.shared.counted = { [weak self] in self?.handCounted() }

    /* the buttons of the card on the lock screen, pressed with the app away */
    SittingKeys.page = { [weak self] key in
      let safe = key.filter { $0.isASCII && $0.isLetter }
      if safe == "add" { self?.handAdded(); return }
      self?.web.evaluateJavaScript("window.App&&App.helpers&&App.helpers.mediaKey&&App.helpers.mediaKey('\(safe)')")
    }

    /* The page schedules a week ahead and then goes quiet. Without this the
       reminders run out for anyone who does not open the app, which is exactly
       the reader the notifications were for. Coming back to the app makes the
       page recompute, and its bridge calls land here again. */
    NotificationCenter.default.addObserver(
      self, selector: #selector(refresh),
      name: UIApplication.willEnterForegroundNotification, object: nil)
  }

  /* A tapped reminder names its subject and the page opens it. A tap that
     started the app arrives while the page is still loading, when there is no
     App to tell; it waits for the page, and once there it asks again for a few
     seconds, since the page builds itself after it has loaded. */
  private var loaded = false
  private var waitingKind: String?

  private func cameFrom(_ kind: String) {
    guard loaded else { waitingKind = kind; return }
    web.evaluateJavaScript(
      "(function f(n){var h=window.App&&App.helpers;" +
      "if(h&&h.cameFrom){h.cameFrom('\(kind)');return}" +
      "if(n>0)setTimeout(function(){f(n-1)},250)}(24))")
  }

  /* The app is about to be left: what the page said would stay is put on the
     lock screen now, while the app is still in front, which is the only time a
     card may be put up. */
  func left() {
    if #available(iOS 16.2, *) { Sitting.shared.leave() }
  }

  /* and back in it, where the page shows it itself */
  func returned() {
    if #available(iOS 16.2, *) { Sitting.shared.end() }
    handAdded()
  }

  /* What was counted on the lock screen with the page asleep. It is kept until
     the page says that it has it: the phone may have closed the app meanwhile,
     or ended the page to free memory, and a page still opening takes nothing
     and is asked again for a while. */
  private var adding = false

  private func handAdded(_ tries: Int = 30) {
    let owed = UserDefaults.standard.integer(forKey: SittingKeys.owed)
    guard loaded, !adding, owed > 0, UIApplication.shared.applicationState == .active else { return }
    adding = true
    web.evaluateJavaScript("!!(window.App&&App.helpers&&App.helpers.tasbihAdd)&&(App.helpers.tasbihAdd(\(owed)),true)") { [weak self] done, _ in
      self?.adding = false
      guard (done as? Bool) == true else {
        if tries > 0 { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self?.handAdded(tries - 1) } }
        return
      }
      let all = UserDefaults.standard.integer(forKey: SittingKeys.owed)
      UserDefaults.standard.set(max(0, all - owed), forKey: SittingKeys.owed)
      self?.handAdded()
    }
  }

  /* A khatma's plan opened from Safari: sunnati://khatma/<first day>/<days>.
     The page reads it as it reads the link itself (readPlan in js/app.js), and
     only figures and dashes are let through to it. */
  func openPlan(_ start: String, _ days: String) {
    let day = start.filter { $0.isASCII && ($0.isNumber || $0 == "-") }
    let count = days.filter { $0.isASCII && $0.isNumber }
    guard !day.isEmpty, !count.isEmpty else { return }
    guard pageLoaded else { waitingPlan = (day, count); return }
    web.evaluateJavaScript("location.hash='#khatma/\(day)/\(count)'")
  }
  private var waitingPlan: (String, String)?

  /* Opening sunnati://screen/quran moves the page to that screen. It exists so
     the store screenshots can be taken without pretending to be a finger:
     simctl has no tap command, and guessing pixel positions for a tab bar is
     the kind of thing that silently photographs the same screen six times. */
  /* A screen asked for before the page has loaded, by a widget tapped while
     the app was closed, waits for the page. A widget names its subject, and
     the page opens it the way it opens a tapped reminder's. */
  private var pendingScreen: String?
  private var pageLoaded = false

  func show(_ view: String) {
    let safe = view.filter { $0.isASCII && ($0.isLetter || $0.isNumber) }
    guard pageLoaded else { pendingScreen = safe; return }
    web.evaluateJavaScript("(function(n){if(!window.App)return;" +
      "if(/^widget/.test(n)&&App.helpers&&App.helpers.cameFrom)App.helpers.cameFrom(n);" +
      "else if(App.go)App.go(n);}('\(safe)'))")
  }

  @objc private func refresh() {
    tellCanNotify()
    /* the four bridges the page schedules through, called by name rather than
       through a render pass that may or may not reach them */
    let js = "(function(){var h=window.App&&window.App.helpers;if(!h)return;"
      + "if(h.handTimesToApp)h.handTimesToApp();"
      + "if(h.handRemindersToApp)h.handRemindersToApp();"
      + "if(h.handQiyamToApp)h.handQiyamToApp();"
      + "if(h.handSalawatToApp)h.handSalawatToApp();}());"
    web.evaluateJavaScript(js)
  }

  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
    guard let call = message.body as? [String: Any],
          let fn = call["fn"] as? String else { return }
    let args = call["args"] as? [Any] ?? []

    switch fn {
    case "setReminders":
      guard let json = args.first as? String else { return }
      /* the word before each adhan comes five times a day, and a week of it
         took most of the room iOS gives the reminders, so the friday call and
         the rest never came. It keeps its next two days, as the app schedules
         again whenever it opens. */
      let all = parse(json)
      let before = all.filter { $0.kind == "preAdhan" && $0.at > Date() }.sorted { $0.at < $1.at }
      let cutoff = before.count > 10 ? before[9].at : Date.distantFuture
      Notifier.shared.replace(all.filter { $0.kind != "preAdhan" || $0.at <= cutoff }, prefix: "remind-")

    case "setQiyamTimes":
      /* qiyam comes as a bare list of times, as android reads it, and the
         reminder parser found no rows in it, so no qiyam was ever scheduled */
      guard let json = args.first as? String else { return }
      qiyamTimes = parseTimes(json)
      Notifier.shared.replace(qiyamReminders(), prefix: "qiyam-")

    case "setQiyamSound":
      qiyamChime = Chime(rawValue: args.first as? String ?? "device") ?? .device
      Notifier.shared.replace(qiyamReminders(), prefix: "qiyam-")

    case "setNoticeWords":
      /* the words of the call to the night prayer and of the salawat in the
         reader's language, {qiyam:{t,b}, salawat:{t,b}}; each is scheduled
         again with them */
      guard let json = args.first as? String, json.utf8.count < 4000,
            let words = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any]
      else { return }
      if let qiyam = words["qiyam"] as? [String: Any] {
        if let t = qiyam["t"] as? String, !t.isEmpty { qiyamTitle = t }
        if let b = qiyam["b"] as? String, !b.isEmpty { qiyamText = b }
        if !qiyamTimes.isEmpty { Notifier.shared.replace(qiyamReminders(), prefix: "qiyam-") }
      }
      if let salawat = words["salawat"] as? [String: Any],
         let t = salawat["t"] as? String, !t.isEmpty,
         let b = salawat["b"] as? String, !b.isEmpty {
        let d = UserDefaults.standard
        let changed = d.string(forKey: "salawatTitle") != t || d.string(forKey: "salawatText") != b
        d.set(t, forKey: "salawatTitle")
        d.set(b, forKey: "salawatText")
        if changed { scheduleSalawat(force: true) }
      }

    /* how often to remind the reader to send prayers upon the Prophet ﷺ, in
       minutes, or zero for never; handed over every time the page opens, so
       only a change makes the reminder again */
    case "setSalawatEvery":
      let minutes = (args.first as? Int) ?? Int((args.first as? Double) ?? 0)
      let d = UserDefaults.standard
      let changed = d.integer(forKey: "salawatEvery") != minutes
      d.set(minutes, forKey: "salawatEvery")
      scheduleSalawat(force: changed)

    case "setSalawatSilent":
      let hush = (args.first as? Bool) ?? ((args.first as? Int) == 1)
      let d = UserDefaults.standard
      let changed = d.bool(forKey: "salawatSilent") != hush
      d.set(hush, forKey: "salawatSilent")
      if changed { scheduleSalawat(force: true) }

    case "setPrayerTimes":
      guard let json = args.first as? String else { return }
      /* prayer times come as {at, name}, not the {at, t, b, s} a reminder uses:
         reading them with the reminder parser lost every name and left every
         adhan on the default sound */
      prayerRows = parsePrayers(json)
      let times = prayerReminders()
      /* the widgets keep the times whether or not the adhan rings */
      Notifier.shared.replace(adhanEnabled ? times : [], prefix: "adhan-")
      shareWithWidget(times, raw: json)

    case "setAdhanEnabled":
      /* the reader's own switch for the adhan: off clears every one waiting,
         on schedules them again from the times already handed */
      let on = (args.first as? Bool) ?? ((args.first as? Int) == 1)
      UserDefaults.standard.set(on, forKey: "adhanEnabled")
      Notifier.shared.replace(on ? prayerReminders() : [], prefix: "adhan-")

    /* what would stay on the lock screen if the app were left now, or nothing */
    case "holdSitting":
      guard let json = args.first as? String, json.utf8.count < 8000 else { return }
      if #available(iOS 16.2, *) { Sitting.shared.hold(json) }

    /* the reader chose an alarm for the fajr: the phone asks him once whether
       the app may set any, and the page hears the answer */
    case "askAlarm":
      guard #available(iOS 26.0, *) else { return }
      Task { [weak self] in
        let ok = await FajrAlarm.ask()
        _ = try? await self?.web.evaluateJavaScript("App.helpers.alarmAnswered(\(ok)),0")
      }

    /* {at: [its moment on each of the days ahead], t: the words on the alarm,
       x: the word on its stop} */
    case "setFajrAlarm":
      guard #available(iOS 26.0, *), let json = args.first as? String,
            let row = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return }
      fajrTimes = (row["at"] as? [Double] ?? []).map { Date(timeIntervalSince1970: $0 / 1000) }
      fajrTitle = row["t"] as? String ?? ""
      fajrStop = row["x"] as? String ?? ""
      setFajrAlarms()

    case "setWatchData":
      guard let json = args.first as? String, json.utf8.count < 60_000 else { return }
      WatchLink.shared.send(json)

    case "setWidgetData":
      /* everything the widgets show besides the times, in the reader's
         language; written whole for them to read, and they are drawn again */
      guard let json = args.first as? String, json.utf8.count < 200_000,
            let store = UserDefaults(suiteName: "group.com.eworldq8.sunnati") else { return }
      store.set(Data(json.utf8), forKey: "widget")
      WidgetCentre.reload()

    case "setAdhanSilent":
      adhanSilent = (args.first as? Bool) ?? ((args.first as? Int) == 1)
      /* The times were scheduled before this arrived, so they are rebuilt with
         the sound the reader actually chose. They used to be put back exactly
         as they were made, so the change of sound never reached them. */
      Notifier.shared.replace(adhanEnabled ? prayerReminders() : [], prefix: "adhan-")

    case "setAdhanSound":
      /* the address of the ordinary adhan and of the fajr, or two empty ones
         for the phone's tone; each becomes the muadhin's clip in the bundle */
      let plain = Notifier.adhanClip(args.first as? String ?? "")
      let fajr = Notifier.adhanClip(args.count > 1 ? (args[1] as? String ?? "") : "")
      guard plain != adhanClip || fajr != fajrClip else { return }
      let voiceMoved = fajr != fajrClip
      adhanClip = plain
      fajrClip = fajr
      Notifier.shared.replace(adhanEnabled ? prayerReminders() : [], prefix: "adhan-")
      if voiceMoved, #available(iOS 26.0, *) { setFajrAlarms() }

    /* the store's own stars, over the app, when the page judges the moment
       right; Apple decides whether the sheet is shown, and shows it three
       times a year at most */
    case "requestReview":
      guard let scene = view.window?.windowScene else { return }
      if #available(iOS 16.0, *) {
        AppStore.requestReview(in: scene)
      } else {
        SKStoreReviewController.requestReview(in: scene)
      }

    case "shareText":
      guard let text = args.first as? String else { return }
      let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
      present(anchored(sheet), animated: true)

    case "canNotify":
      break

    /* the theme the page is drawn in, so the clock and the battery over it
       are drawn to be read on it */
    case "setTheme":
      let dark = (args.first as? String) == "dark"
      guard dark != pageDark else { return }
      pageDark = dark
      setNeedsStatusBarAppearanceUpdate()

    /* the image the page drew of an ayah or a dua, as a data url */
    case "shareImage", "shareImageWithText":
      guard let dataUrl = args.first as? String else { return }
      var items: [Any] = []
      if let comma = dataUrl.firstIndex(of: ","),
         let data = Data(base64Encoded: String(dataUrl[dataUrl.index(after: comma)...])),
         let image = UIImage(data: data) {
        items.append(image)
      }
      if fn == "shareImageWithText", args.count > 2, let words = args[2] as? String, !words.isEmpty {
        items.append(words)
      }
      guard !items.isEmpty else { return }
      let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
      present(anchored(sheet), animated: true)

    /* the backup: written to a temporary file and handed to Files, so it can
       be kept in iCloud Drive or sent on rather than lost with the phone */
    case "saveFile":
      guard args.count > 1, let name = args[0] as? String, let text = args[1] as? String else { return }
      let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
      do { try text.write(to: url, atomically: true, encoding: .utf8) } catch { return }
      let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
      present(picker, animated: true)

    /* a file the page wrote, a calendar entry, opened in the system's
       preview, which offers what to do with it: name, type, text */
    case "saveAndOpen":
      guard args.count > 1, let name = args[0] as? String,
            let text = (args.count > 2 ? args[2] : args[1]) as? String else { return }
      let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
      do { try text.write(to: url, atomically: true, encoding: .utf8) } catch { return }
      preview = UIDocumentInteractionController(url: url)
      preview?.delegate = self
      preview?.presentPreview(animated: true)

    /* Apple Maps, from what the page passes: geo:<place>?q=<what>. A word is
       a search around the reader's place, the mosques near him; the
       coordinates of a chosen mosque are a route to it. */
    case "openMap":
      let raw = args.first as? String ?? ""
      let coords = args.count > 1 ? (args[1] as? String ?? "") : ""
      let query = URLComponents(string: raw.replacingOccurrences(of: "geo:", with: "geo://"))?
        .queryItems?.first(where: { $0.name == "q" })?.value ?? ""
      var target: URL?
      if !coords.isEmpty, !query.isEmpty, !query.hasPrefix(coords) {
        var search = URLComponents()
        search.scheme = "maps"
        search.host = ""
        search.queryItems = [URLQueryItem(name: "q", value: query), URLQueryItem(name: "sll", value: coords)]
        target = search.url
      } else if !coords.isEmpty, let u = URL(string: "maps://?daddr=\(coords)&dirflg=d") { target = u }
      else if let u = URL(string: raw) { target = u }
      if let u = target { UIApplication.shared.open(u) }

    /* an .ics previewed by the system, whose sheet offers «Add to Calendar»
       with no calendar permission asked of the app itself */
    case "addToCalendar":
      guard args.count > 3, let name = args[0] as? String,
            let start = args[2] as? Double, let end = args[3] as? Double else { return }
      let note = (args[1] as? String ?? "").replacingOccurrences(of: "\n", with: "\\n")
      /* the page hands its local midnight, so the day is read on the phone's
         own clock, in Gregorian figures whatever calendar the phone shows */
      let f = DateFormatter()
      f.calendar = Calendar(identifier: .gregorian)
      f.locale = Locale(identifier: "en_US_POSIX")
      f.timeZone = TimeZone.current
      f.dateFormat = "yyyyMMdd"
      let s = f.string(from: Date(timeIntervalSince1970: start / 1000))
      let e = f.string(from: Date(timeIntervalSince1970: end / 1000))
      let ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//sunnati//ar", "BEGIN:VEVENT",
                 "UID:\(s)-sunnati@3li.info", "DTSTART;VALUE=DATE:\(s)", "DTEND;VALUE=DATE:\(e)",
                 "SUMMARY:\(name)", "DESCRIPTION:\(note)", "END:VEVENT", "END:VCALENDAR"].joined(separator: "\r\n")
      let url = FileManager.default.temporaryDirectory.appendingPathComponent("sunnati-\(s).ics")
      do { try ics.write(to: url, atomically: true, encoding: .utf8) } catch { return }
      preview = UIDocumentInteractionController(url: url)
      preview?.delegate = self
      preview?.presentPreview(animated: true)

    /* the whole entry as the page wrote it, a fast held from the fajr to the
       maghrib with its reminders, previewed by the system as a file so no
       calendar permission is asked of the app itself */
    case "addEvent":
      guard let json = args.first as? String, let data = json.data(using: .utf8),
            let entry = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
            let ics = entry["ics"] as? String, ics.hasPrefix("BEGIN:VCALENDAR") else { return }
      let start = (entry["start"] as? Double) ?? Date().timeIntervalSince1970 * 1000
      let url = FileManager.default.temporaryDirectory.appendingPathComponent("sunnati-\(Int(start / 1000)).ics")
      do { try ics.write(to: url, atomically: true, encoding: .utf8) } catch { return }
      preview = UIDocumentInteractionController(url: url)
      preview?.delegate = self
      preview?.presentPreview(animated: true)

    /* a verse the page recorded as a video, handed over in pieces of base64:
       one message holding a whole video would be tens of megabytes of text */
    case "videoBegin":
      videoBegin(args.first as? String ?? "")

    case "videoChunk":
      guard let piece = args.first as? String else { return }
      videoAppend(piece)

    case "videoShare":
      videoShare(words: args.first as? String ?? "")

    case "videoAbort":
      videoDrop()

    default:
      /* whatever the page may ask that this wrapper does not declare */
      break
    }
  }

  /* the alarms of the fajr as the page last gave them, set again when the
     muadhin changes; nil until the page has said anything of them, so opening
     the app does not clear the ones that are set */
  private var fajrTimes: [Date]?
  private var fajrTitle = ""
  private var fajrStop = ""

  @available(iOS 26.0, *)
  private func setFajrAlarms() {
    guard let times = fajrTimes else { return }
    FajrAlarm.set(times, title: fajrTitle, stop: fajrStop, sound: fajrClip)
  }

  private var adhanSilent = false
  private var adhanEnabled: Bool { UserDefaults.standard.object(forKey: "adhanEnabled") as? Bool ?? true }
  /* the muadhin's clips for the ordinary adhan and the fajr, nil for the tone */
  private var adhanClip: String?
  private var fajrClip: String?
  private var prayerRows: [(at: Date, name: String, title: String?, body: String?)] = []
  private var qiyamTimes: [Date] = []
  private var qiyamChime: Chime = .device
  /* the call to the night prayer, in Arabic until the page gives its words */
  private var qiyamTitle = "قيام الليل"
  private var qiyamText = "هذا الثلث الأخير، وفيه ينزل ربنا تبارك وتعالى"
  private var preview: UIDocumentInteractionController?

  /* The video being handed over: the file it is written into in the
     temporary folder, and the handle that writes it, between messages. */
  private var videoPart: URL?
  private var videoOut: FileHandle?
  private var videoName = "sunnati.mp4"

  private var shareFolder: URL {
    FileManager.default.temporaryDirectory.appendingPathComponent("share", isDirectory: true)
  }

  /* A new video lets go of the last one: by the time a second verse has been
     recorded, the app that received the first has long since read it. The
     name is what the receiving app shows, kept to plain letters and digits. */
  private func videoBegin(_ name: String) {
    videoDrop()
    let fm = FileManager.default
    try? fm.removeItem(at: shareFolder)
    guard (try? fm.createDirectory(at: shareFolder, withIntermediateDirectories: true)) != nil else { return }
    var clean = ""
    for s in name.unicodeScalars where s.isASCII && (CharacterSet.alphanumerics.contains(s) || "-_.".unicodeScalars.contains(s)) {
      clean.unicodeScalars.append(s)
    }
    clean = String(clean.trimmingCharacters(in: CharacterSet(charactersIn: ".")).prefix(60))
    if clean.isEmpty { clean = "sunnati" }
    if !clean.lowercased().hasSuffix(".mp4") { clean += ".mp4" }
    videoName = clean
    let part = shareFolder.appendingPathComponent("part-" + clean)
    guard fm.createFile(atPath: part.path, contents: nil),
          let out = try? FileHandle(forWritingTo: part) else { return }
    videoPart = part
    videoOut = out
  }

  private func videoAppend(_ piece: String) {
    guard let out = videoOut, let data = Data(base64Encoded: piece) else { videoDrop(); return }
    do { try out.write(contentsOf: data) } catch { videoDrop() }
  }

  private func videoDrop() {
    try? videoOut?.close()
    videoOut = nil
    if let part = videoPart { try? FileManager.default.removeItem(at: part) }
    videoPart = nil
  }

  /* MediaRecorder in WebKit writes a fragmented mp4 whose header gives no
     length. Exported as it is, nothing encoded again, it becomes a plain mp4
     with its index at the front, which every app reads; if that fails the
     recording goes as it came, under the same name. */
  private func videoShare(words: String) {
    guard let out = videoOut, let part = videoPart else { tellVideo(false); return }
    try? out.close()
    videoOut = nil
    videoPart = nil
    let plain = shareFolder.appendingPathComponent(videoName)
    try? FileManager.default.removeItem(at: plain)
    guard let export = AVAssetExportSession(asset: AVURLAsset(url: part), presetName: AVAssetExportPresetPassthrough) else {
      presentVideo(asIs(part, plain), words: words)
      return
    }
    export.outputURL = plain
    export.outputFileType = .mp4
    export.shouldOptimizeForNetworkUse = true
    export.exportAsynchronously { [weak self] in
      let done = export.status == .completed
      DispatchQueue.main.async {
        guard let self = self else { return }
        if done { try? FileManager.default.removeItem(at: part) }
        self.presentVideo(done ? plain : self.asIs(part, plain), words: words)
      }
    }
  }

  /* the recording under the name the page gave it, when it could not be redone */
  private func asIs(_ part: URL, _ plain: URL) -> URL {
    try? FileManager.default.removeItem(at: plain)
    return (try? FileManager.default.moveItem(at: part, to: plain)) != nil ? plain : part
  }

  private func presentVideo(_ file: URL, words: String) {
    var items: [Any] = [file]
    if !words.isEmpty { items.append(words) }
    let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
    present(anchored(sheet), animated: true)
    tellVideo(true)
  }

  /* On iPad a share sheet is a popover and must be told where it stands.
     Given only the view it hung off the top corner of the screen; it stands
     in the middle instead, with no arrow, since the page asked for it and no
     control of the wrapper's own is there to point at. A phone never reads
     any of this. */
  private func anchored(_ sheet: UIViewController) -> UIViewController {
    if let pop = sheet.popoverPresentationController {
      pop.sourceView = view
      pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
      pop.permittedArrowDirections = []
    }
    return sheet
  }

  /* the page is told the sheet is up, or that nothing could be handed over */
  private func tellVideo(_ ok: Bool) {
    web.evaluateJavaScript("window.App&&App.helpers&&App.helpers.videoHandedOver&&App.helpers.videoHandedOver(\(ok))")
  }

  func documentInteractionControllerViewControllerForPreview(_ c: UIDocumentInteractionController) -> UIViewController { self }

  /* The qibla compass asks for the phone's motion when the reader opens it.
     Unanswered, WebKit asks in its own words, naming the site's address
     rather than the app. The app's own page is granted it here; any other
     page is still asked. */
  func webView(_ w: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin,
               initiatedByFrame frame: WKFrameInfo, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
    decisionHandler(origin.host == "sunnati.3li.info" ? .grant : .prompt)
  }

  /* window.open from the page, which is how it reaches a map or a site: a web
     view with no ui delegate returns null and nothing happens. It opens in
     the phone's own browser or app instead. */
  func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration,
               for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = action.request.url { UIApplication.shared.open(url) }
    return nil
  }

  /* whether notifications are allowed, told to the page rather than guessed:
     the page shows «الإشعارات مغلقة» when this says so, and undefined used
     to read as closed on every phone */
  private func tellCanNotify() {
    UNUserNotificationCenter.current().getNotificationSettings { s in
      let ok = s.authorizationStatus == .authorized || s.authorizationStatus == .provisional
      DispatchQueue.main.async {
        self.web.evaluateJavaScript("window.SunnatiApp && (window.SunnatiApp.__canNotify = \(ok))")
      }
    }
  }

  /* The prayer list is its own shape: {at, name, title, body}. name is the
     Arabic the adhan goes by; title and body are the notification's words in
     the reader's language. It is kept as it came, and the notifications are
     made from it whenever the sound changes. */
  private func parsePrayers(_ json: String) -> [(at: Date, name: String, title: String?, body: String?)] {
    guard let data = json.data(using: .utf8),
          let rows = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]]
    else { return [] }
    return rows.compactMap { row in
      guard let ms = row["at"] as? Double else { return nil }
      let title = row["title"] as? String
      let body = row["body"] as? String
      return (at: Date(timeIntervalSince1970: ms / 1000), name: row["name"] as? String ?? "الصلاة",
              title: title?.isEmpty == false ? title : nil, body: body?.isEmpty == false ? body : nil)
    }
  }

  /* Each prayer becomes a notification titled with the prayer: silent when
     the reader asked for silence, in the chosen muadhin's voice when there is
     one, the fajr's clip at the fajr, and the phone's tone otherwise. */
  private func prayerReminders() -> [Reminder] {
    prayerRows.map { row in
      let clip = row.name.contains("الفجر") ? fajrClip : adhanClip
      return Reminder(
        at: row.at,
        title: row.title ?? row.name,
        text: row.body ?? "حان وقت الصلاة",
        chime: adhanSilent ? .silent : .device,
        kind: "adhan",
        sound: adhanSilent ? nil : clip)
    }
  }

  private func parseTimes(_ json: String) -> [Date] {
    guard let data = json.data(using: .utf8),
          let list = try? JSONSerialization.jsonObject(with: data) as? [Double]
    else { return [] }
    return list.map { Date(timeIntervalSince1970: $0 / 1000) }
  }

  private func scheduleSalawat(force: Bool) {
    let d = UserDefaults.standard
    Notifier.shared.repeating("salawat", every: d.integer(forKey: "salawatEvery"),
                              title: d.string(forKey: "salawatTitle") ?? "صلِّ على النبي ﷺ",
                              text: d.string(forKey: "salawatText") ?? "اللهم صلِّ وسلِّم على نبينا محمد",
                              chime: d.bool(forKey: "salawatSilent") ? .silent : .device,
                              kind: "salawat", force: force)
  }

  private func qiyamReminders() -> [Reminder] {
    qiyamTimes.map {
      Reminder(at: $0, title: qiyamTitle, text: qiyamText,
               chime: qiyamChime, kind: "qiyam")
    }
  }

  /* The page sends a list of {at, t, b, s}: when in milliseconds, a title, a
     line of text, and which of the three sounds. */
  private func parse(_ json: String) -> [Reminder] {
    guard let data = json.data(using: .utf8),
          let rows = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]]
    else { return [] }
    return rows.compactMap { row in
      guard let ms = row["at"] as? Double else { return nil }
      let s = row["s"] as? String ?? "device"
      return Reminder(
        at: Date(timeIntervalSince1970: ms / 1000),
        title: row["t"] as? String ?? "سُنّتي",
        text: row["b"] as? String ?? "",
        chime: Chime(rawValue: s) ?? .device,
        kind: row["k"] as? String ?? "",
        sound: Notifier.takbirClip(s))
    }
  }

  /* The widget shows the same times the reader sees, so the app hands them
     over rather than letting the widget compute its own and drift. */
  private func shareWithWidget(_ times: [Reminder], raw: String) {
    guard let store = UserDefaults(suiteName: "group.com.eworldq8.sunnati") else { return }
    /* the page hands each prayer's name in the reader's language as label,
       and the heading as head; the adhan keeps its own Arabic name */
    let rows = (try? JSONSerialization.jsonObject(with: Data(raw.utf8))) as? [[String: Any]] ?? []
    var labels: [Double: String] = [:]
    var names: [Double: String] = [:]
    var days: [Double: String] = [:]
    var hijris: [Double: String] = [:]
    var head: String? = nil
    for row in rows {
      guard let ms = row["at"] as? Double else { continue }
      let key = (ms / 1000).rounded()
      if let label = row["label"] as? String, !label.isEmpty { labels[key] = label }
      if let name = row["name"] as? String, !name.isEmpty { names[key] = name }
      if let d = row["day"] as? String { days[key] = d }
      if let h = row["hijri"] as? String { hijris[key] = h }
      if head == nil, let h = row["head"] as? String, !h.isEmpty { head = h }
    }
    /* the day and its hijri date ride with each prayer, so the hijri widget
       shows the reader's own nudge for the moon of his town */
    var payload = [
      "names": times.map { labels[$0.at.timeIntervalSince1970.rounded()] ?? names[$0.at.timeIntervalSince1970.rounded()] ?? $0.title },
      "at": times.map { $0.at.timeIntervalSince1970 },
      "days": times.map { days[$0.at.timeIntervalSince1970.rounded()] ?? "" },
      "hijris": times.map { hijris[$0.at.timeIntervalSince1970.rounded()] ?? "" }
    ] as [String: Any]
    if let head = head { payload["head"] = head }
    if let data = try? JSONSerialization.data(withJSONObject: payload) {
      store.set(data, forKey: "times")
      WidgetCentre.reload()
    }
  }

  /* iOS may end the page's process to free memory while the app sits in the
     background, and the web view is left white until the app is closed and
     opened again. The page is loaded again instead. */
  func webViewWebContentProcessDidTerminate(_ w: WKWebView) {
    w.reload()
  }

  /* links to other sites open in the phone's browser, not inside the app */
  /* Once the page has loaded, open whichever screen was named on the command
     line. The screenshot job passes -screen azkar and so on; a url scheme made
     iOS ask "Open in سُنّتي?" first, and that dialog then sat in the middle of
     every photograph. A launch argument asks nobody. */
  func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) {
    pageLoaded = true
    if let waiting = pendingScreen {
      pendingScreen = nil
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) { self.show(waiting) }
    }
    if let plan = waitingPlan {
      waitingPlan = nil
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) { self.openPlan(plan.0, plan.1) }
    }
    tellCanNotify()
    tellSides()
    loaded = true
    if let kind = waitingKind { waitingKind = nil; cameFrom(kind) }
    askForWatch()
    handCounted()
    handAdded()
    let args = ProcessInfo.processInfo.arguments
    if args.contains("-probe") {
      DispatchQueue.main.asyncAfter(deadline: .now() + 5) { self.probe() }
    }
    /* -page 300 opens the mushaf on that page, for the pictures of a spread */
    if let p = args.firstIndex(of: "-page"), p + 1 < args.count, let n = Int(args[p + 1]) {
      DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
        self.web.evaluateJavaScript("window.App && App.helpers && App.helpers.openPage(\(n))")
      }
    }
    guard let i = args.firstIndex(of: "-screen"), i + 1 < args.count else { return }
    let name = args[i + 1].filter { $0.isLetter }
    /* the page settles after loading, so the screen is asked for a moment later */
    DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self.show(name) }
  }

  #if DEBUG
  /* -do <script in base64>: what the trial on a simulator asks of the page
     (ios/Look), once the page answers. The finish of its loading says little
     there, where it can come half a minute after the page is in use. A build for
     the store is not made with this in it. */
  private var own: AVAudioPlayer?

  private func doWhenReady(_ tries: Int = 0) {
    let args = ProcessInfo.processInfo.arguments
    /* -settings: the page of this app in the phone's settings, which only the
       app itself can open */
    if args.contains("-settings"), let page = URL(string: UIApplication.openSettingsURLString) {
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) { UIApplication.shared.open(page) }
      return
    }
    /* -player: a player of the app's own with the app's picture, to set beside
       the one the page gives the phone */
    if args.contains("-player"), let clip = Bundle.main.url(forResource: "takbir", withExtension: "caf") {
      try? AVAudioSession.sharedInstance().setActive(true)
      own = try? AVAudioPlayer(contentsOf: clip)
      own?.numberOfLoops = -1
      own?.play()
      let size = CGSize(width: 512, height: 512)
      let art = UIGraphicsImageRenderer(size: size).image { c in
        UIColor.brown.setFill(); c.fill(CGRect(origin: .zero, size: size))
        UIColor.yellow.setFill(); c.cgContext.fillEllipse(in: CGRect(x: 96, y: 96, width: 320, height: 320))
      }
      MPRemoteCommandCenter.shared().pauseCommand.addTarget { _ in .success }
      MPNowPlayingInfoCenter.default().nowPlayingInfo = [
        MPMediaItemPropertyTitle: "native", MPMediaItemPropertyArtist: "native", MPMediaItemPropertyPlaybackDuration: 300,
        MPNowPlayingInfoPropertyPlaybackRate: 1, MPMediaItemPropertyArtwork: MPMediaItemArtwork(boundsSize: size) { _ in art }]
      return
    }
    guard let d = args.firstIndex(of: "-do"), d + 1 < args.count, tries < 120,
          let script = Data(base64Encoded: args[d + 1]).flatMap({ String(data: $0, encoding: .utf8) }) else { return }
    web.evaluateJavaScript("!!(window.App && App.state && App.state.view && window.Mushaf && Mushaf.ready())") { ready, _ in
      guard (ready as? Bool) == true else {
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.doWhenReady(tries + 1) }
        return
      }
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
        self.web.evaluateJavaScript(script) { _, error in
          /* how it went and where the page stands, for the trial to write down */
          let stands = "JSON.stringify([App.state.view, !!document.querySelector('dialog[open]'), Object.keys(localStorage).length, Math.round(performance.now())])"
          DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
            self.web.evaluateJavaScript(stands) { said, wrong in
              self.web.accessibilityValue = [said, error, wrong].map { $0.map { String(describing: $0) } ?? "-" }.joined(separator: " | ")
              self.web.accessibilityIdentifier = "did"
            }
          }
        }
      }
    }
  }
  #endif

  private func askForWatch() {
    guard loaded, WatchLink.shared.hasWatch else { return }
    web.evaluateJavaScript("window.App&&App.helpers&&App.helpers.handWatch&&App.helpers.handWatch()")
  }

  /* Kept until the page says that it has them, so none is lost to a page that
     is asleep or not yet open. One lot is on its way at a time: several come
     together from a watch that was away, and each was handed over with those
     before it, which were then counted twice. */
  private var handing = false

  private func handCounted() {
    guard loaded, !handing, let rows = WatchLink.shared.waiting else { return }
    handing = true
    web.evaluateJavaScript("!!(window.App&&App.helpers&&App.helpers.fromWatch&&App.helpers.fromWatch(\(rows)))") { [weak self] done, _ in
      self?.handing = false
      guard (done as? Bool) == true else { return }
      WatchLink.shared.taken(rows)
      self?.handCounted()
    }
  }

  /* The sides the screen keeps for itself, handed to the page as --sal and
     --sar. A phone held upright keeps none. iPhone Duo keeps a column for its
     status down one side of each display, and the page laid its titles and
     its clock under it; the web view is not trusted to report that column
     through env(), so the window's own measure is passed on whenever it
     changes, as the phone is opened, closed or turned. */
  override func viewSafeAreaInsetsDidChange() {
    super.viewSafeAreaInsetsDidChange()
    tellSides()
  }

  private func tellSides() {
    guard let web = web else { return }
    let i = view.safeAreaInsets
    web.evaluateJavaScript(
      "document.documentElement.style.setProperty('--sal','\(Int(i.left.rounded()))px');" +
      "document.documentElement.style.setProperty('--sar','\(Int(i.right.rounded()))px')")
  }

  /* -probe: what the window and the page are each told about the screen,
     written where the build machine reads it after every launch. */
  private func probe() {
    let js = "(function(){var d=document.createElement('div');" +
      "d.style.cssText='position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;" +
      "padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';" +
      "document.body.appendChild(d);var c=getComputedStyle(d),r=getComputedStyle(document.documentElement);" +
      "var o={envTop:c.paddingTop,envRight:c.paddingRight,envBottom:c.paddingBottom,envLeft:c.paddingLeft," +
      "sal:r.getPropertyValue('--sal'),sar:r.getPropertyValue('--sar'),w:innerWidth,h:innerHeight," +
      "book:document.documentElement.classList.contains('book'),view:document.documentElement.getAttribute('data-view')," +
      "fit:[].map.call(document.querySelectorAll('.leaf-page'),function(e){return e.style.zoom+'@'+e.style.width})," +
      "spill:[].map.call(document.querySelectorAll('.leaf'),function(e){return e.scrollHeight-e.clientHeight})};" +
      "d.remove();return JSON.stringify(o)})()"
    web.evaluateJavaScript(js) { result, _ in
      let page = result as? String ?? "{}"
      let i = self.view.safeAreaInsets
      let size = self.view.bounds.size
      let line = "{\"page\":\(page),\"window\":{\"top\":\(i.top),\"right\":\(i.right)," +
        "\"bottom\":\(i.bottom),\"left\":\(i.left),\"w\":\(size.width),\"h\":\(size.height)}}\n"
      let file = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("probe.log")
      guard let data = line.data(using: .utf8) else { return }
      if let out = try? FileHandle(forWritingTo: file) {
        out.seekToEndOfFile(); out.write(data); out.closeFile()
      } else {
        try? data.write(to: file)
      }
    }
  }

  func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction,
               decisionHandler done: @escaping (WKNavigationActionPolicy) -> Void) {
    /* any move to another site leaves the app, however the page asked for
       it: a link, a location change, a form. Only tapped links used to, and
       the rest either loaded inside the wrapper or, now that navigation is
       bound to the app's domain, were refused outright. */
    if let url = action.request.url, let host = url.host, host != site.host,
       ["http", "https", "mailto", "tel", "maps"].contains(url.scheme ?? "") {
      UIApplication.shared.open(url)
      done(.cancel)
      return
    }
    done(.allow)
  }

  /* The page runs under the status bar, so the bar takes the page's theme,
     since dark letters on the dark theme were black on black and the clock
     and the battery all but vanished, and the page names its theme through
     setTheme. */
  private var pageDark = false
  override var preferredStatusBarStyle: UIStatusBarStyle { pageDark ? .lightContent : .darkContent }
}
