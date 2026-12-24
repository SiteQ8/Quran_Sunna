import XCTest

/* What a reader sees once he has left the app: the card on the lock screen and
   in the island, and the alarm of the fajr asking for its leave. Nothing here is
   judged by the test; the pictures are looked at by a person. */
final class LookTests: XCTestCase {
  private let board = XCUIApplication(bundleIdentifier: "com.apple.springboard")

  private func keep(_ name: String) {
    let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    shot.name = name
    shot.lifetime = .keepAlways
    add(shot)
  }

  /* opens the app and has the page do this once it has settled */
  @discardableResult
  private func open(_ script: String) -> XCUIApplication {
    let app = XCUIApplication()
    app.launchArguments = ["-shooting", "-do", script]
    app.launch()
    sleep(22)
    return app
  }

  private func lock() {
    XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton"))
  }

  private func leave(_ name: String) {
    XCUIDevice.shared.press(.home)
    sleep(3)
    keep(name + "-1-island")
    /* a long press on the island opens it */
    board.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.032)).press(forDuration: 1.3)
    sleep(2)
    keep(name + "-2-island-open")
    XCUIDevice.shared.press(.home)
    sleep(1)
    lock()
    sleep(2)
    lock()
    sleep(3)
    keep(name + "-3-lock")
  }

  func testVerse() {
    open("App.helpers.reciteFrom(18, 10)")
    keep("verse-0-app")
    leave("verse")
    /* the verse moves on by itself with the screen locked */
    sleep(14)
    keep("verse-4-later")
  }

  func testLongVerse() {
    open("App.helpers.reciteFrom(2, 282)")
    leave("long")
  }

  func testCount() {
    open("App.go('tasbih');for(var i=0;i<27;i++)App.helpers.countTasbih()")
    leave("count")
    XCUIDevice.shared.press(.home)
    sleep(2)
    let app = XCUIApplication()
    app.activate()
    sleep(4)
    keep("count-5-back")
  }

  func testAlarm() {
    open("App.go('reminders');SunnatiApp.askAlarm()")
    keep("alarm-0-ask")
    for word in ["Allow", "السماح", "OK"] where board.buttons[word].exists {
      board.buttons[word].tap()
      break
    }
    sleep(2)
    keep("alarm-1-answered")
  }
}
