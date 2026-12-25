import XCTest

/* What stands on the watch's face, in its own place: the app is opened with what
   a phone would have handed it, closed, and its complication put in the stack. */
final class LookWatch: XCTestCase {
  let face = XCUIApplication(bundleIdentifier: "com.apple.Carousel")

  func keep(_ name: String) {
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    a.name = name
    a.lifetime = .keepAlways
    add(a)
  }

  func tree(_ name: String) {
    let all = face.debugDescription.split(separator: "\n").map { $0.trimmingCharacters(in: .whitespaces) }
      .filter { $0.contains("label:") || $0.contains("identifier:") || $0.contains("Button") }
    print("LOOK == \(name): \(all.count)")
    for line in all.prefix(70) { print("LOOK", line.prefix(200)) }
  }

  func testStack() {
    let app = XCUIApplication()
    app.launchArguments = ["-data", ProcessInfo.processInfo.environment["LOOK_DATA"] ?? "", "-AppleLanguages", "(en)"]
    app.launch()
    sleep(6); keep("1-app")
    XCUIDevice.shared.press(.home); sleep(3); keep("2-home"); tree("home")
    XCUIDevice.shared.press(.home); sleep(3); keep("3-home-again"); tree("home again")
    face.swipeUp(); sleep(3); keep("4-swiped"); tree("swiped")
    XCUIDevice.shared.rotateDigitalCrown(delta: 0.6); sleep(3); keep("5-crown"); tree("crown")
    face.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).press(forDuration: 2.5); sleep(3); keep("6-held"); tree("held")
  }
}
