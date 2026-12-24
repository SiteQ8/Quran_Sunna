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
  private func open(_ script: String, wait: UInt32 = 7) {
    let app = XCUIApplication()
    /* written in letters only: on their way to the app the arguments lose their
       quotes, and the page was told to look for a word it does not have */
    let whole = regular + "setTimeout(function(){" + script + "},1500);1"
    app.launchArguments = ["-shooting", "-do", Data(whole.utf8).base64EncodedString()]
    app.launch()
    let page = app.webViews["did"]
    if page.waitForExistence(timeout: 120) { print("LOOK", page.value ?? "nothing said") } else { keep("never-ready") }
    sleep(wait)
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

  private func leave(_ name: String) {
    XCUIDevice.shared.press(.home)
    sleep(8)
    keep(name + "-1-island")
    /* a long press on the island opens it */
    board.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.032)).press(forDuration: 1.3)
    sleep(2)
    keep(name + "-2-island-open")
    XCUIDevice.shared.press(.home)
    sleep(1)
    toLock()
    keep(name + "-3-lock")
    /* asked once more at the second card, and answered for good */
    answer(["Always Allow", "السماح دائمًا"])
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
    open("App.go('tasbih');for(var i=0;i<27;i++)App.helpers.countTasbih()")
    leave("count")
    /* the button on the card, and the count it leaves in the app. The lock
       screen does not always name what is on a card, and then it is pressed
       where it is seen. */
    let named = board.buttons["Count one"].firstMatch
    let add = named.waitForExistence(timeout: 3) ? named.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
      : board.coordinate(withNormalizedOffset: CGVector(dx: 0.152, dy: 0.8))
    print("LOOK the button is", named.exists ? "named" : "pressed where it is seen")
    add.tap()
    sleep(3)
    keep("count-4-added")
    add.tap()
    sleep(3)
    keep("count-4-added-two")
    XCUIDevice.shared.press(.home)
    sleep(2)
    XCUIApplication().activate()
    sleep(5)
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

  func test5Alarm() {
    open("App.go('reminders');document.getElementById('settings-fajr-alarm-row').scrollIntoView({block:'center'});SunnatiApp.askAlarm()")
    keep("alarm-0-asks")
    answer(["Allow", "السماح", "OK"])
    keep("alarm-1-answered")
    /* one that rings in a minute, with the phone locked */
    open("SunnatiApp.setFajrAlarm(JSON.stringify({at:[Date.now()+45000],t:'بقي على أذان الفجر 20 دقيقة',x:'إيقاف'}))")
    toLock()
    sleep(50)
    keep("alarm-2-rings")
    answer(["Stop", "إيقاف"])
    keep("alarm-3-stopped")
  }

  func test6English() {
    open("localStorage.setItem('sunnati.lang','en')")
    open("App.state.surah=18;App.go('reader');App.helpers.reciteFrom(18, 10)")
    leave("english")
  }
}
