import Foundation
import Security

/* Where the watch's app leaves what the phone handed it, for what stands on
   the face to read: one item of the keychain, in the group the two of them are
   signed with (watch.yml). A shared folder would do as well, but its group has
   to be ticked by hand in the account at Apple, and one of the keychain comes
   with every profile. It stays on this watch and goes into no backup. */
enum Shelf {
  private static let item: [CFString: Any] = [
    kSecClass: kSecClassGenericPassword,
    kSecAttrService: "handed",
    kSecAttrAccount: "watch"
  ]

  static func read() -> Data? {
    var found: CFTypeRef?
    let ask = item.merging([kSecReturnData: true]) { $1 }
    guard SecItemCopyMatching(ask as CFDictionary, &found) == errSecSuccess else { return nil }
    return found as? Data
  }

  /* open once the watch has been unlocked since it was started, so the face
     goes on turning while it lies locked on its charger */
  @discardableResult
  static func keep(_ raw: Data) -> Bool {
    let new: [CFString: Any] = [
      kSecValueData: raw,
      kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    ]
    let done = SecItemUpdate(item as CFDictionary, new as CFDictionary)
    if done != errSecItemNotFound { return done == errSecSuccess }
    return SecItemAdd(item.merging(new) { $1 } as CFDictionary, nil) == errSecSuccess
  }

  /* The keychain outlives an app that was taken off the watch, so one put back
     begins with nothing of what it had. */
  static func begin() {
    let kept = UserDefaults.standard
    if kept.bool(forKey: "begun") { return }
    SecItemDelete(item as CFDictionary)
    kept.set(true, forKey: "begun")
  }
}
