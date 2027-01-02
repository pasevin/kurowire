---
name: verify-kurowire
description: Verifies Kurowire, the Pi Roam plugin in this repository (a grid of agents), by driving the real page with mouse and keys and the agents' tools with scripted models, and measures how much of the plugin ran. Use after any change to the plugin, before a commit, a release or an update of Pi, when asked whether something in Kurowire works, or to reproduce something that doesn't.
---

# Verify Kurowire

Everything runs through one command, from the repository's root:

```sh
V=.agents/skills/verify-kurowire/verify
$V doctor                      # is this checkout worth driving, and is the map whole?
$V prove cells                 # one feature, start to end
$V prove "keeps the limits one types in"   # one behavior, with the group it runs in
$V prove all --installed       # all of it, on the Pi Roam that Pi's app runs here
$V afar                        # what is committed, its page tests on eight of GitHub's machines: 11 minutes, and nothing of this one's
$V coverage                    # all of it, and which functions never ran
$V upgrade                     # every earlier release updated to this one, in a Pi that runs, then restarted
$V storm 20                    # tasks by the dozen between agents, 20 rounds: each answer back once, and the right one
$V webkit                      # the main things in the engine of Pi's Mac app, with pictures
$V themes deep-field           # pictures of a theme on a desk and on a phone; without a name: of each, and of Pi's own look
$V themes phone loud           # a made-up one that says all there is to say: what looks as usual in it is listed, no theme reaches it
$V speed 300 phone             # how a grid of 300 agents opens, moves, answers and what it holds, as a phone has it
```

What there is to verify is in `features/README.md`, one file for each feature. Read the feature's file first: it names every way in, what to run and what proves it.

## Which to run

- One thing changed: `prove` its feature, then `afar` for all the others (`prove all` does the same on this machine, for half an hour or more).
- How tasks or answers go round changed (`ops/turns.ts`, `queue.ts`, `stands.ts`, `deliver.ts`, `board/answers.ts`): `storm` too, 20 rounds or more, half a minute each.
- What is stored changed (`shapes.ts`, `contract.ts`, `store.ts`, `role-store.ts`, `board/versions.ts`): `upgrade` too. What a failed
  one said is in its proof's folder, and what it waited for is the last line there. One that Pi cut off as it restarted, about one in a
  hundred, says so and is tried once more.
- What agents are told changed (`briefing.ts`, a tool's words in `tools/`): a crew on a real model too, see "What this can't prove".
- What is drawn, followed or moved on the grid changed: `speed`, before and after. See below.
- Before a release, or an update of the plugin in a Pi people use: `coverage`, then `prove all --installed`, then `webkit`, then look at the pictures.
- Something new was built: write its test, put it on the map; `doctor` fails until it is there. What a press changes also goes on the list in `references/actions.md`, with whether it asks first.
- Something a person or an agent can see changed: its page in `docs/` changes in the same branch. A fix that makes a page wrong corrects it. `doctor` fails while a command, tool, setting or theme is on no page, and no release is made while it fails.

`prove all` takes about 8 minutes, `coverage` 9, a feature up to 3, `webkit` and `upgrade` half a minute. Exit code 0 is a pass; a test that didn't run is a failure.

## On GitHub's machines

`verify afar` runs every test that opens a page on eight free Linux machines at once (`.github/workflows/check-page.yml`), and ends with one summary; use it instead of `prove all` where somebody works on this machine. `verify afar <commit>` takes another one.

- It takes what is **committed**, and that becomes **public**: one commit, on a branch `try/…` that is gone again afterwards. It refuses to send keys, this machine's paths, and what `~/.cache/verify-kurowire/unsaid.txt` lists, a pattern on each line. Look at `git diff origin/main` yourself too.
- It waits. Broken off, or asked again for the same commit, it goes on with the run there is. It needs `gh`, signed in.
- A test that failed ran once more by itself. **"Only by time"** passed then: look at it before you call it that. **"Failed, both times"** has its pictures and logs of both in the proof it names.
- Linux has other letters, and a processor half as fast. What a test presses with `meta` is Ctrl there.
- Not there: `webkit`, `themes`, `speed`, `upgrade`, the iPhone, and the tests without a page (`npm test`, which GitHub runs on `main`).
- Which machine has which file goes by `references/times.json`, in seconds, as they were there. Put a new file's time in, from the summary.

## Launch

Nothing to start for `prove` and `coverage`: each test file starts a Pi of its own (server, project in a new git repository, grid, headless Chromium, scripted models), in the temporary folder, and ends it. Runs may go side by side.

To drive by hand, for something no test covers:

```sh
$V launch                      # answers once an empty grid is on the page
$V do agent Ann '["First answer.","Second."]'     # seed: an agent, what its model says, one at each request
$V do click write:Ann          # press in Ann's message box
$V do type "Hello"
$V do key Enter
$V do there 'js:[...document.querySelectorAll("p")].find((p) => /First answer/.test(p.textContent))'
$V do state agents             # what the grid holds, read past the page
$V do shot hello               # picture, steps and words; answers the file
$V do errors                   # [] when the page wrote none
$V stop
```

One at a time; it ends itself after half an hour of silence. `launch phone`, `launch dark` and `launch viewer` (somebody who may only look) open it that way, together too.

More seeds: `$V do session Solo` makes a session that is on no grid, `$V do note Plan "# Plan" '{"x":600,"y":0}'` a note. An agent's answer may be a tool it calls, by its name, and is followed by one for what comes back; one of the grid's own is called in a script, as a real model does:

```sh
$V do agent Boss '[{"place":{"items":[{"name":"Ann","at":{"beside":"Bob","side":"left"}}]}},"Moved."]' '{"operator":true}'
$V do agent Cy '[{"bash":{"command":"sleep 20"}},"Done."]' '{"y":700}'    # at work for a while; what else its card has, as JSON
```

An agent that the page or another agent spawns has no answers there: it fails with `no_model`, which is no fault of the plugin's.

## Doctor

`verify doctor` changes nothing and exits 1 when something is off: no browser (`npx playwright install chromium-headless-shell webkit`), nothing installed (`npm ci`), a test, command or agents' tool that is on no feature's page, or a command, tool, setting or theme that is on no page of the documentation. It also says which Pi Roam the tests run on and which one Pi's app runs. Run it first whenever anything looks off.

## Drive

`verify do <step> …`, as the browser gets it; a control under something else can't be pressed:

- `click`, `double`, `menu` (right click), `hover` on a target; `click <target> shift` or `mod`; `choose <words>` in an open menu
- `drag <from> <to> …`; `mouse down|move|up <spot>` for its parts, to look at what is held or to press a key meanwhile
- `swipe <on> <right>,<down> [times]`: the wheel in small turns, one after the other; `swipe <on> 0,-4 10 ctrl` is a trackpad's pinch, as Chromium tells it
- `pinch <on> <from> <to>`: two fingers on a screen, so many pixels to each side of it at first, and then; `touch start|move|end [<spot> …]` for fingers by themselves
- `type <words>`, `fill <field> <words>`, `key <key>` where the focus is, `gridkey <key>` on the grid. Keys: `Enter`, `Escape`, `mod+z`, `shift+!`
- `there`, `gone`, `read`, `errors`, `shot`, `eval <javascript>`
- `reload`; `size <width> <height>` for a narrow window; `wear neon`, `pi`, `pi-dark` or another theme, until the page is loaded again
- `other <step> …`: the same as another person, Mo, who may edit the project, on a page of his own. It opens with his first step; what one does the other sees, and each has an undo of their own
- `state [agents|cells|links|sectors|tasks|pins|settings|daemons]`, `folder` (the project's, to look in with git)

A step that says "it isn't there" did nothing, and won't later. From afar a card's head and its message box can't be pressed: `gridkey /`, `type Ann`, `key Enter` goes to an agent, `gridkey shift+@` to what is selected. `key Escape` in a message box stops its agent; `gridkey Escape` doesn't.

Targets: `card:Ann`, `head:Ann`, `write:Ann`, `item:Merge` (a menu's), `button:Done`, `dialog:agent`, `submit:agent`, `120,340`, or a selector. Good handles: `[data-kurowire-field="name"]`, `[data-kurowire-cell]`, `[data-kurowire-member="Bob"]`, `[data-kurowire-show-sector="Core"]`, `[data-kurowire-more]`, `[data-kurowire-toast]`.

## Evidence

Proofs go to `~/.cache/verify-kurowire/<when>-<what>/` (or `KUROWIRE_PROOFS`), never into the repository: Pi reads the plugin's folder again at each change in it. `result.txt` has the commit, the Pi Roam it ran on and what failed; for each test there is a `.png` and a `.txt` with each press, each thing waited for, and what the page read at the end. `verify do shot` writes to `live/proof/` there.

What counts as proof:

- The way a person goes: a press on what is on top, a key where the focus is. Never a call into the plugin where a control exists; seeds may use the API.
- The action and what came of it, in the state of the grid, in git, or in the other agent's conversation, not only on the page.
- A fix has a test that fails without it. Take the fix away once, in a copy, and see that very test fail: another one that fails may only be flaky or miss what its group did before it.
- One that hangs is a failure like any other: a test gives up after a minute, a step by hand after 10 seconds.
- Look at the pictures. A test doesn't see an ugly card; for anything drawn, look at it in light, dark and neon.
- **Judge a card by real, long words, never by short ones you made up:** a note, an answer, a plan, a name. In 0.19.0 a note from afar looked well to all of us with five invented lines, and was a grey wall with the first real one. `verify themes` has this repository's own pages on its cards; by hand:

  ```sh
  $V do note "How to help" "$(cat CONTRIBUTING.md)"
  $V do agent Ann "$(node -p 'JSON.stringify([require("fs").readFileSync("CONTRIBUTING.md", "utf8")])')" '{"x":600,"y":0}'
  ```

  Somebody's own notes are there to look at. They never come into the repository, nor into a picture others see.

## Speed

`verify speed` measures grids of 20, 100 and 300 agents (or as many as you say), a third as many notes, in crews with an operator, a cell and uplinks. Each agent has a conversation longer than what Pi loads of one at first, and a tenth of them is at work. A grid is made once, in minutes, and kept beside the proofs (`speed-seeds`); each run starts from a copy, so two versions are measured on the very same one.

```sh
$V speed 300 desktop phone               # all of it, both ways
$V speed 20 drag webkit                  # how well what one drags sticks to the pointer, in pixels and pictures
$V speed 300 wire                        # what goes over the wire, and what the page holds
$V speed 300 desktop spending            # who spends the time: which plugin, which function, what the browser does itself
$V speed 20 drag of 89bab3a              # the same of another commit
```

- `desktop` and `phone` are Chromium with the machine's own graphics, the phone's processor made six times slower. `webkit` and `webkit-phone` are the engine of Pi's Mac app and of every browser on an iPhone, as fast as this machine is.
- **The times need the machine for themselves.** The load is written down with them: above one for each processor they say nothing. `wire` is the same on a busy one.
- An engine has its own dear things: what costs Chromium a tenth of a second may cost WebKit nothing, and the other way round. Measure in both.

## Cleanup

Each run removes its own copies and processes. `verify stop` ends the one driven by hand. After a run that was killed, `verify clean` removes what it left in the temporary folder. A copy whose run goes on stays, whoever's it is; what doesn't say whose it is stays for six hours. Proofs stay; delete old ones by hand. Never kill by name: the Pi you work in may run on this machine.

## What coverage says

`coverage` counts, on a copy, which of the plugin's functions ran at all. It finds what nobody drives; it doesn't say that what ran was right, which is what the assertions are for. Each function that can't be reached is in `references/unreached.md` with its reason. One that is on no list fails the run: drive it, delete it, or write down why it can't be.

## What this can't prove

- **Real models.** They are scripted: that the tools work is proven, not that a model uses them well. Before a change to a tool's description or the briefing, and after it, run a small crew in a real Pi on a cheap model: `references/real-crew.md` has what to ask it, so that each tool is needed once, and what tells right from wrong.
- **WebKit.** The suites run in Chromium, Pi's Mac app is WebKit. `verify webkit` opens the grid there and does the main things, groups, plans and files with them; it is no full run.
- **Taste and sound, and a real phone.** Look, and listen. `verify speed` has a phone's size and a slow processor, not its graphics, its memory or its fingers.
- **Windows, and projects on another machine.** Sectors say they need macOS or Linux. The second machine of the tests is this one under another name; one over SSH was never driven.

## Upkeep

The skill `maintain-verification-skill` keeps the map honest against the source; use it now and then, or after a large change.
