import XCTest

/* What a reader sees once he has left the app: the card on the lock screen and
   in the island, and the alarm of the fajr, asking for its leave and ringing.
   Nothing here is judged by the test; the pictures are looked at by a person.
   The tests run in the order of their names, and the first of them gives the
   phone's own questions their answer. */
final class LookTests: XCTestCase {
  private let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")

  /* as a reader who has been here before: no note of a first visit, no walk
     through the app, no sheet of a friday night over the page */
  private let regular = """
  localStorage.setItem('quran_sunna-notice','1');Store.set('tour',true);Store.set('newsSeen',App.helpers.newsSteps.id);\
  Store.set('appNewsSeen',(App.helpers.appNews()||{}).id||'');\
  Store.set('jumuahNightSheet',false);Store.set('placeAsked',true);\
  var d=document.querySelector('dialog[open]');if(d)d.close();\
  if(App.helpers.tourState.open)App.helpers.endTour();App.kit.closeSheet();
  """

  private func keep(_ name: String) {
    let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    shot.name = name
    shot.lifetime = .keepAlways
    add(shot)
  }

  /* Opens the app and has the page do this once it is in use. The app marks its
     web view when that is done (doWhenReady in ReaderController), since the
     simulator can take a minute to come to it. */
  @discardableResult
  private func open(_ script: String, wait: UInt32 = 7) -> Bool {
    let app = XCUIApplication()
    /* written in letters only: on their way to the app the arguments lose their
       quotes, and the page was told to look for a word it does not have */
    let whole = regular + "setTimeout(function(){" + script + "},1500);1"
    app.launchArguments = ["-shooting", "-do", Data(whole.utf8).base64EncodedString()]
    app.launch()
    let page = app.webViews["did"]
    let ready = page.waitForExistence(timeout: 120)
    if ready { print("LOOK", page.value ?? "nothing said") } else { keep("never-ready") }
    sleep(wait)
    return ready
  }

  private func lock() {
    XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton"))
  }

  private func toLock() {
    lock()
    sleep(2)
    lock()
    sleep(3)
  }

  private func answer(_ words: [String]) {
    for word in words where board.buttons[word].waitForExistence(timeout: 2) {
      board.buttons[word].tap()
      sleep(2)
      return
    }
  }

  /* a row of a long page, brought into sight */
  private func find(_ app: XCUIApplication, _ words: String) -> XCUIElement? {
    for _ in 0..<9 {
      for one in [app.buttons[words].firstMatch, app.staticTexts[words].firstMatch, app.cells[words].firstMatch] where one.exists && one.isHittable { return one }
      app.swipeUp()
      sleep(1)
    }
    print("LOOK no row called", words)
    return nil
  }

  private func leave(_ name: String) {
    XCUIDevice.shared.press(.home)
    sleep(8)
    keep(name + "-1-island")
    /* a long press on the island opens it */
    board.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.032)).press(forDuration: 1.3)
    sleep(2)
    keep(name + "-2-island-open")
    if name == "count" {
      /* the button of the island, with the phone open */
      board.coordinate(withNormalizedOffset: CGVector(dx: 0.82, dy: 0.118)).tap()
      sleep(2)
      keep(name + "-2-island-added")
    }
    XCUIDevice.shared.press(.home)
    sleep(1)
    toLock()
    keep(name + "-3-lock")
    /* asked once more at the second card, and answered for good */
    answer(["Always Allow", "السماح دائمًا"])
  }

  /* The button on the card. The lock screen does not always name what is on a
     card, and then it is pressed where it is seen. */
  private func plus() -> XCUICoordinate {
    let named = board.buttons["Count one"].firstMatch
    print("LOOK the button is", named.waitForExistence(timeout: 3) ? "named" : "pressed where it is seen")
    return named.exists ? named.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
      : board.coordinate(withNormalizedOffset: CGVector(dx: 0.152, dy: 0.8))
  }

  /* the count in the app once every press has come to it, for which the
     simulator can take half a minute */
  private func counted(_ n: Int) {
    let there = XCUIApplication().webViews.staticTexts[String(n)].firstMatch.waitForExistence(timeout: 90)
    print("LOOK counted to", n, there)
  }

  /* the widgets are drawn by a part of the app that takes its time the first
     time it is woken, and the phone asks whether they may stay */
  func test1Allow() {
    open("App.go('tasbih');for(var i=0;i<5;i++)App.helpers.countTasbih()")
    keep("allow-0-app")
    XCUIDevice.shared.press(.home)
    sleep(15)
    toLock()
    sleep(8)
    keep("allow-1-asks")
    answer(["Allow", "السماح"])
    keep("allow-2-allowed")
  }

  func test2Count() {
    open("App.state.tasbih.count=0;App.go('tasbih');for(var i=0;i<30;i++)App.helpers.countTasbih()")
    /* one press in the island and two on the card, and the app has all three */
    leave("count")
    let add = plus()
    add.tap()
    sleep(3)
    keep("count-4-added")
    add.tap()
    sleep(3)
    keep("count-4-added-two")
    XCUIDevice.shared.press(.home)
    sleep(2)
    XCUIApplication().activate()
    counted(33)
    keep("count-5-back")
  }

  func test3Verse() {
    open("App.state.surah=18;App.go('reader');App.helpers.reciteFrom(18, 10)")
    keep("verse-0-app")
    leave("verse")
    /* the verse moves on by itself with the screen locked */
    sleep(14)
    keep("verse-4-later")
  }

  func test4LongVerse() {
    open("App.state.surah=2;App.go('reader');App.helpers.reciteFrom(2, 282)")
    leave("long")
  }

  /* The simulator of iOS 27 answers for the reader that no alarm is allowed and
     never shows its question, so the leave is given in the settings, as a reader
     who first refused would give it. And it does not ring while it is locked, so
     the ringing is looked at on the home screen. */
  func test5Alarm() {
    open("App.go('reminders');document.getElementById('settings-fajr-alarm-row').scrollIntoView({block:'center'});SunnatiApp.askAlarm()")
    keep("alarm-0-asks")
    answer(["Allow", "السماح", "OK"])
    keep("alarm-1-answered")

    let app = XCUIApplication()
    app.launchArguments = ["-shooting", "-settings"]
    app.launch()
    sleep(8)
    keep("alarm-2-settings")
    let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
    /* it can open at its first page and not at the app's own */
    if settings.switches.count == 0 {
      find(settings, "Apps")?.tap()
      sleep(4)
      find(settings, "سُنّتي")?.tap()
      sleep(4)
      keep("alarm-2-settings-app")
    }
    print("LOOK settings:", settings.switches.allElementsBoundByIndex.map { $0.label + "=" + String(describing: $0.value ?? "") })
    let leave = settings.switches.matching(NSPredicate(format: "label CONTAINS[c] 'alarm'")).firstMatch
    if leave.waitForExistence(timeout: 5) {
      if (leave.value as? String) == "0" { leave.switches.firstMatch.exists ? leave.switches.firstMatch.tap() : leave.tap() }
      sleep(2)
      print("LOOK alarms allowed:", leave.value ?? "")
    }
    keep("alarm-3-allowed")

    open("SunnatiApp.setFajrAlarm(JSON.stringify({at:[Date.now()+40000],t:'بقي على أذان الفجر 20 دقيقة',x:'إيقاف'}))")
    XCUIDevice.shared.press(.home)
    for i in 0..<5 {
      sleep(9)
      keep("alarm-4-rings-" + String(i))
    }
    answer(["Stop", "إيقاف"])
    keep("alarm-5-stopped")
  }

  /* The phone closes an app it needs the room of, and the card stays: it goes
     on counting, and the app has the count when it is opened again. */
  func test7Closed() {
    open("App.state.tasbih.count=0;App.go('tasbih');for(var i=0;i<8;i++)App.helpers.countTasbih()")
    XCUIDevice.shared.press(.home)
    sleep(6)
    XCUIApplication().terminate()
    toLock()
    keep("closed-1-lock")
    answer(["Always Allow", "السماح دائمًا"])
    plus().tap()
    for i in 0..<4 {
      sleep(25)
      lock()
      sleep(2)
      keep("closed-2-added-" + String(i))
      lock()
    }
    /* opened from its icon, as a reader opens it */
    XCUIDevice.shared.press(.home)
    sleep(2)
    XCUIDevice.shared.press(.home)
    sleep(2)
    keep("closed-3-home")
    board.icons["سُنّتي"].firstMatch.tap()
    sleep(20)
    answer(["Don’t Allow", "Don't Allow"])
    keep("closed-4-opened")
    XCUIApplication().webViews.firstMatch.buttons["المسبحة"].firstMatch.tap()
    counted(9)
    keep("closed-5-tasbih")
  }

  /* The lock screen for the store's page, in the language the run is given and
     with the phone itself set to it (tools/store/lock). */
  func test8Store() {
    let tongue = ProcessInfo.processInfo.environment["LOOK_LANG"] ?? "ar"
    /* a phone just started takes its time over its first page, which is asked
       for again if it did not come, and over the first card, and has the
       second at once */
    for _ in 0..<3 {
      if open("localStorage.setItem('sunnati.lang','" + tongue + "')", wait: 2) { break }
    }
    for wait in [25, 4] as [UInt32] {
      open("App.state.tasbih.index=0;App.state.tasbih.count=0;App.go('tasbih');for(var i=0;i<21;i++)App.helpers.countTasbih()", wait: 4)
      XCUIDevice.shared.press(.home)
      sleep(wait)
      toLock()
      /* the phone may still ask whether the cards may stay, in a language of
         its own: yes is the button on the right, or nothing is there */
      if wait > 10 { board.coordinate(withNormalizedOffset: CGVector(dx: 0.72, dy: 0.813)).tap(); sleep(2) }
    }
    keep("store-lock-" + tongue)
  }

  func test6English() {
    open("localStorage.setItem('sunnati.lang','en')")
    open("App.state.surah=18;App.go('reader');App.helpers.reciteFrom(18, 10)")
    leave("english")
  }

  /* Reciting from memory. The microphone is asked for as a reader asks for it,
     for the phone's question and the app's answer to the page, and once it is
     open a recording stands for the reader, since a simulator hears nothing:
     five verses of an-Naba by the reciter the app opens on, with the tenth left
     out and a stop of seven seconds before the ninth. */
  func test9Recite() {
    open("""
    (function(){var real=MediaDevices.prototype.getUserMedia,ctx=null;\
    document.addEventListener('click',function(){if(!ctx){ctx=new AudioContext();ctx.resume();}},true);\
    MediaDevices.prototype.getUserMedia=function(want){return real.call(this,want).then(function(s){\
    s.getTracks().forEach(function(t){t.stop();});\
    return Promise.all(['078006','078007','078008','078009','078011'].map(function(v){\
    return fetch('https://everyayah.com/data/Minshawy_Murattal_128kbps/'+v+'.mp3').then(function(r){return r.arrayBuffer();})\
    .then(function(b){return ctx.decodeAudioData(b);});}));}).then(function(all){\
    var to=ctx.createMediaStreamDestination(),at=ctx.currentTime+0.5;\
    all.forEach(function(a,i){if(i===3)at+=7;var n=ctx.createBufferSource();n.buffer=a;n.connect(to);n.start(at);at+=a.duration;});\
    return to.stream;});};\
    Store.set('tasmeeWait',4);App.actions['tasmee-open']('78:6');\
    var t=document.getElementById('tasmee-to');t.value='11';t.dispatchEvent(new Event('change'));})();
    """)
    let page = XCUIApplication().webViews
    keep("recite-1-choices")
    let start = page.buttons["ابدأ التسميع"].firstMatch, get = page.buttons["ابدأ التحميل"].firstMatch
    start.tap()
    print("LOOK the first time it says what it fetches", get.waitForExistence(timeout: 20))
    sleep(1)
    keep("recite-2-files")
    get.tap()
    sleep(30)
    keep("recite-3-files-here")
    start.tap()
    sleep(4)
    keep("recite-4-the-phone-asks")
    answer(["Allow", "السماح", "OK", "حسنًا"])
    /* pictures by the clock while it follows, since the bar changes with every
       verse, and then how it went */
    for n in 1...7 {
      sleep(6)
      keep("recite-5-follows-\(n)")
    }
    print("LOOK how it went", page.buttons["أعد التسميع"].firstMatch.waitForExistence(timeout: 120))
    keep("recite-6-how-it-went")
    print("LOOK the verse left out", page.staticTexts["تركت الآية 10"].firstMatch.exists)
  }
}
