// A finger on the simulated iPhone. It hears on a port of this Mac what to do, one line of JSON each, and does it in Safari.
// `iphone.ts` beside it starts it and speaks to it.

import Network
import XCTest

final class Finger: XCTestCase {
	/** It holds what it was asked until the main thread, which alone may touch the screen, comes for it. */
	final class Ear: @unchecked Sendable {
		struct Asked {
			let wish: [String: Any]
			let answer: ([String: Any]) -> Void
		}
		private var waiting: [Asked] = []
		private let lock = NSLock()
		private let listener: NWListener

		init(port: UInt16) throws {
			listener = try NWListener(using: .tcp, on: NWEndpoint.Port(rawValue: port)!)
			listener.newConnectionHandler = { [weak self] connection in
				connection.start(queue: .global())
				self?.hear(connection, Data())
			}
			listener.start(queue: .global())
		}
		func next() -> Asked? {
			lock.lock()
			defer { lock.unlock() }
			return waiting.isEmpty ? nil : waiting.removeFirst()
		}
		private func hear(_ connection: NWConnection, _ before: Data) {
			connection.receive(minimumIncompleteLength: 1, maximumLength: 1 << 16) { [self] data, _, isOver, error in
				let all = before + (data ?? Data())
				guard let end = all.firstIndex(of: 10) else {
					if !isOver && error == nil {
						hear(connection, all)
					}
					return
				}
				let wish = (try? JSONSerialization.jsonObject(with: all[..<end])) as? [String: Any] ?? [:]
				let asked = Asked(wish: wish) { answer in
					let line = ((try? JSONSerialization.data(withJSONObject: answer)) ?? Data("{}".utf8)) + Data([10])
					connection.send(content: line, completion: .contentProcessed { _ in connection.cancel() })
				}
				lock.lock()
				waiting.append(asked)
				lock.unlock()
			}
		}
	}

	@MainActor
	func testFinger() throws {
		continueAfterFailure = true
		let given = ProcessInfo.processInfo.environment
		let ear = try Ear(port: UInt16(given["FINGER_PORT"] ?? "") ?? 4395)
		let app = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
		app.activate()
		while true {
			guard let asked = ear.next() else {
				RunLoop.current.run(until: Date().addingTimeInterval(0.01))
				continue
			}
			if asked.wish["do"] as? String == "stop" {
				asked.answer([:])
				Thread.sleep(forTimeInterval: 0.2)
				return
			}
			asked.answer(does(asked.wish, app))
		}
	}

	@MainActor
	private func does(_ wish: [String: Any], _ app: XCUIApplication) -> [String: Any] {
		func number(_ name: String, _ otherwise: Double = 0) -> Double {
			(wish[name] as? NSNumber)?.doubleValue ?? otherwise
		}
		func at(_ x: String, _ y: String) -> XCUICoordinate {
			app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: number(x), dy: number(y)))
		}
		let named = named(wish["name"] as? String ?? "", in: app)
		switch wish["do"] as? String {
		case "tap":
			if wish["name"] == nil {
				at("x", "y").tap()
			} else if named.firstMatch.exists {
				named.firstMatch.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap()
			} else {
				return ["error": "nothing is called that"]
			}
		case "hold":
			if wish["toX"] == nil {
				at("x", "y").press(forDuration: number("ms", 600) / 1000)
			} else {
				at("x", "y").press(
					forDuration: number("ms", 600) / 1000,
					thenDragTo: at("toX", "toY"),
					withVelocity: XCUIGestureVelocity(CGFloat(number("speed", 500))),
					thenHoldForDuration: number("rest", 0) / 1000
				)
			}
		case "path":
			let ways = (wish["ways"] as? [[[NSNumber]]] ?? []).map { $0.map { $0.map(\.doubleValue) } }
			return Self.goes(ways) ? [:] : ["error": "this Xcode knows no such path"]
		case "pinch":
			let scale = number("by", 2)
			app.webViews.firstMatch.pinch(withScale: scale, velocity: scale > 1 ? 1.5 : -1.5)
		case "type":
			// Typing into nothing would end the finger.
			guard app.keyboards.firstMatch.exists else {
				return ["error": "no keyboard is up"]
			}
			app.typeText(wish["text"] as? String ?? "")
		case "where":
			return ["found": (0..<min(named.count, 12)).map { told(named.element(boundBy: $0)) }]
		case "keyboard":
			let keyboard = app.keyboards.firstMatch
			return keyboard.exists ? told(keyboard) : [:]
		case "tree":
			return ["tree": app.debugDescription]
		default:
			return ["error": "it can't do that"]
		}
		return [:]
	}
	/**
	 * A finger for each of `ways`, along its points: x, y, and when it is there, in seconds. It rests where two follow each other at
	 * one place. Apple's own finger can only rest at its end; what it is made of can do this, and is asked for by its name.
	 */
	private static func goes(_ ways: [[[Double]]]) -> Bool {
		typealias Begins = @convention(c) (AnyObject, Selector, CGPoint, Double) -> Unmanaged<AnyObject>
		typealias Moves = @convention(c) (AnyObject, Selector, CGPoint, Double) -> Void
		typealias Lifts = @convention(c) (AnyObject, Selector, Double) -> Void
		typealias Records = @convention(c) (AnyObject, Selector, NSString, Int) -> Unmanaged<AnyObject>
		typealias Adds = @convention(c) (AnyObject, Selector, AnyObject) -> Void
		typealias Does = @convention(c) (AnyObject, Selector, UnsafeMutableRawPointer?) -> Bool
		let alloc = NSSelectorFromString("alloc")
		func how<How>(_ one: AnyObject, _ name: String, _: How.Type) -> (Selector, How)? {
			let what = NSSelectorFromString(name)
			guard one.responds(to: what), let does = one.method(for: what) else {
				return nil
			}
			return (what, unsafeBitCast(does, to: How.self))
		}
		guard
			let paths = NSClassFromString("XCPointerEventPath") as? NSObject.Type,
			let records = NSClassFromString("XCSynthesizedEventRecord") as? NSObject.Type,
			let raw = records.perform(alloc)?.takeUnretainedValue(),
			let records = how(raw, "initWithName:interfaceOrientation:", Records.self)
		else {
			return false
		}
		let record = records.1(raw, records.0, "path", 1).takeUnretainedValue()
		for way in ways {
			guard
				let first = way.first, let last = way.last,
				let raw = paths.perform(alloc)?.takeUnretainedValue(),
				let begins = how(raw, "initForTouchAtPoint:offset:", Begins.self)
			else {
				return false
			}
			let path = begins.1(raw, begins.0, CGPoint(x: first[0], y: first[1]), first[2]).takeUnretainedValue()
			guard
				let moves = how(path, "moveToPoint:atOffset:", Moves.self),
				let lifts = how(path, "liftUpAtOffset:", Lifts.self),
				let adds = how(record, "addPointerEventPath:", Adds.self)
			else {
				return false
			}
			for point in way.dropFirst() {
				moves.1(path, moves.0, CGPoint(x: point[0], y: point[1]), point[2])
			}
			lifts.1(path, lifts.0, last[2] + 0.01)
			adds.1(record, adds.0, path)
		}
		guard let does = how(record, "synthesizeWithError:", Does.self) else {
			return false
		}
		return does.1(record, does.0, nil)
	}
	/** What is called `name`, or has that in it: a word one sees, or one that is read out. */
	@MainActor
	private func named(_ name: String, in app: XCUIApplication) -> XCUIElementQuery {
		let all = app.descendants(matching: .any)
		let exact = all.matching(NSPredicate(format: "label ==[c] %@", name))
		return exact.count > 0
			? exact
			: all.matching(
				NSPredicate(format: "label CONTAINS[c] %@ OR placeholderValue CONTAINS[c] %@ OR value CONTAINS[c] %@", name, name, name))
	}
	@MainActor
	private func told(_ element: XCUIElement) -> [String: Any] {
		let frame = element.frame
		return [
			"name": element.label, "kind": element.elementType.rawValue,
			"x": frame.minX, "y": frame.minY, "width": frame.width, "height": frame.height,
		]
	}
}
