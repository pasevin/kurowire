# A simulated iPhone

The real Safari of iOS 27.3 with its keyboard, on this Mac, and a finger that taps, holds, drags and types. It opens no window and
asks for no password. 440 × 956 points, as the maintainer's iPhone has it. **Brave isn't in it**: what is special there stands in
[the design](../README.md#the-keyboard), and `&line` of the replica draws its line.

```sh
/tmp/heavy.sh node .agents/phone/iphone/iphone.ts steps.txt
```

`steps.txt` has one step in each line. This one opens the real grid inside Radius's page (`node … .agents/phone/pi.ts 4501` gives it out,
and that page on the port after it), taps the box and says where that is then:

```
open http://localhost:4502/?pi=http%3A%2F%2F127.0.0.1%3A4501
wait 6000
tap Tomas
wait 1500
tap Message Pi
wait 2500
where Message Pi
keyboard
picture /tmp/box.png
```

| Step | What it does |
| --- | --- |
| `open <address>` | opens it in Safari. `localhost` is the Mac's. In a frame give the Pi as `127.0.0.1` and the page around it as `localhost`: only then they are strangers to each other, as Radius and a Pi are, and nothing is kept from one visit to the other form |
| `tap <x> <y>`, `tap <name>` | a name is a word one sees, or one that is read out |
| `hold <x> <y>` | 600 ms, then lets go |
| `hold <x> <y> to <x> <y> rest <ms>` | lifts what is there, takes it along, and rests before it lets go |
| `swipe <x> <y> to <x> <y>`, `pinch <by>` | 2 is twice as large, 0.5 half |
| `type <words>` | needs a keyboard, so tap a field first |
| `where <name>`, `keyboard`, `tree` | where it is and where it ends, on the screen; all there is on it |
| `picture <file>`, `film <file>`, `cut` | 1320 × 2868 pixels. A film shows what lasts for three pictures |
| `wait <ms>` | |

What depends on where something is, is better a script: `withIphone(async (iphone) => { … })` of `iphone.ts` has the same as functions,
and `iphone.path([[405, 640, 0], [130, 640, 320], [130, 640, 620], [40, 640, 840]])` for a finger that rests on the way and goes on, or for two.

**It is a load for the Mac** (on 30 December 2026 it was part of what brought it down), so the rules are in it: it comes only when nobody
has touched the Mac for ten minutes, or between 23:00 and 7:00. There is one, for whoever is first. It goes when somebody comes back,
after five minutes at the latest, and is always switched off again. Nothing of it runs on then: left to itself, Xcode gathers logs of
the whole Mac for up to ten minutes after each time. It needs about a minute until its finger is there.

New on a Mac: `xcodebuild -downloadPlatform iOS`, 9 GB. All else is Apple's own `simctl` and `xcodebuild`; the finger is a test for
Safari that never ends by itself (`Finger/Finger.swift`).
