import Foundation

/* The adhkar the watch carries: the very words of the app, copied out of
   docs/data/azkar.js by tools/ios/watch-adhkar.mjs, so they are read with the
   phone away. A test holds the two to one another. */
struct Dhikr: Codable {
  let t: String
  let c: Int
}

struct DhikrList: Codable, Identifiable, Hashable {
  let key: String
  let title: String
  let items: [Dhikr]
  var id: String { key }

  static func == (a: DhikrList, b: DhikrList) -> Bool { a.key == b.key }
  func hash(into hasher: inout Hasher) { hasher.combine(key) }
}

enum Adhkar {
  static let all: [DhikrList] = {
    guard let url = Bundle.main.url(forResource: "adhkar", withExtension: "json"),
          let raw = try? Data(contentsOf: url) else { return [] }
    return (try? JSONDecoder().decode([DhikrList].self, from: raw)) ?? []
  }()
}
