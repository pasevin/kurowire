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
$V coverage                    # all of it, and which functions never ran
$V upgrade                     # grids stored by every earlier release, opened by this one
$V webkit                      # the main things in the engine of Pi's Mac app, with pictures
```

What there is to verify is in `features/README.md`, one file for each feature. Read the feature's file first: it names every way in, what to run and what proves it.

## Which to run

- One thing changed: `prove` its feature, then `prove all`.
- What is stored changed (`shapes.ts`, `contract.ts`, `store.ts`): `upgrade` too.
- Before a release, or an update of the plugin in a Pi people use: `coverage`, then `prove all --installed`, then `webkit`, then look at the pictures.
- Something new was built: write its test, put it on the map; `doctor` fails until it is there.

`prove all` takes about 8 minutes, `coverage` 9, a feature up to 3, `webkit` and `upgrade` half a minute. Exit code 0 is a pass; a test that didn't run is a failure.

## Launch

Nothing to start for `prove` and `coverage`: each test file starts a Pi of its own (server, project in a new git repository, grid, headless Chromium, scripted models), in the temporary folder, and ends it. Runs may go side by side.

To drive by hand, for something no test covers:

```sh
$V launch                      # answers once an empty grid is on the page
$V do agent Ann '["First answer.","Second."]'     # seed: an agent, its model's answers in order
$V do click write:Ann          # press in Ann's message box
$V do type "Hello"
$V do key Enter
$V do there 'js:[...document.querySelectorAll("p")].find((p) => /First answer/.test(p.textContent))'
$V do state agents             # what the grid holds, read past the page
$V do shot hello               # picture, steps and words; answers the file
$V do errors                   # [] when the page wrote none
$V stop
```

One at a time; it ends itself after half an hour of silence.

## Doctor

`verify doctor` changes nothing and exits 1 when something is off: no browser (`npx playwright install chromium-headless-shell webkit`), nothing installed (`npm ci`), or a test, command or agents' tool that is on no feature's page. It also says which Pi Roam the tests run on and which one Pi's app runs. Run it first whenever anything looks off.

## Drive

`verify do <step> …`, as the browser gets it; a control under something else can't be pressed:

- `click`, `double`, `menu` (right click) on a target; `click <target> shift` or `mod`; `choose <words>` in an open menu; `drag <from> <to> …`
- `type <words>`, `fill <field> <words>`, `key <key>` where the focus is, `gridkey <key>` on the grid. Keys: `Enter`, `Escape`, `mod+z`, `shift+!`
- `there`, `gone`, `read`, `errors`, `shot`, `eval <javascript>`
- `state [agents|cells|links|sectors|tasks|pins|settings|daemons]`, `folder` (the project's, to look in with git)

Targets: `card:Ann`, `head:Ann`, `write:Ann`, `item:Merge` (a menu's), `button:Done`, `dialog:agent`, `submit:agent`, `120,340`, or a selector. Good handles: `[data-kurowire-field="name"]`, `[data-kurowire-cell]`, `[data-kurowire-member="Bob"]`, `[data-kurowire-show-sector="Core"]`, `[data-kurowire-more]`, `[data-kurowire-toast]`.

## Evidence

Proofs go to `~/.cache/verify-kurowire/<when>-<what>/` (or `KUROWIRE_PROOFS`), never into the repository: Pi reads the plugin's folder again at each change in it. `result.txt` has the commit, the Pi Roam it ran on and what failed; for each test there is a `.png` and a `.txt` with each press, each thing waited for, and what the page read at the end. `verify do shot` writes to `live/proof/` there.

What counts as proof:

- The way a person goes: a press on what is on top, a key where the focus is. Never a call into the plugin where a control exists; seeds may use the API.
- The action and what came of it, in the state of the grid, in git, or in the other agent's conversation, not only on the page.
- A fix has a test that fails without it. Take the fix away once, in a copy, and see that very test fail: another one that fails may only be flaky or miss what its group did before it.
- One that hangs is a failure like any other: a test gives up after a minute, a step by hand after 10 seconds.
- Look at the pictures. A test doesn't see an ugly card; for anything drawn, look at it in light, dark and neon.

## Cleanup

Each run removes its own copies and processes. `verify stop` ends the one driven by hand. After a run that was killed, `verify clean` removes its copies from the temporary folder. Proofs stay; delete old ones by hand. Never kill by name: the Pi you work in may run on this machine.

## What coverage says

`coverage` counts, on a copy, which of the plugin's functions ran at all. It finds what nobody drives; it doesn't say that what ran was right, which is what the assertions are for. Each function that can't be reached is in `references/unreached.md` with its reason. One that is on no list fails the run: drive it, delete it, or write down why it can't be.

## What this can't prove

- **Real models.** They are scripted: that the tools work is proven, not that a model uses them well. Before a change to a tool's description or the briefing, run a small crew in a real Pi on a cheap model.
- **WebKit.** The suites run in Chromium, Pi's Mac app is WebKit. `verify webkit` opens the grid there and does the main things; it is no full run.
- **Taste, sound and speed on a slow machine.** Look, listen, and `node --import @earendil-works/pi-roam/v1/testing/register test/perf.ts` for the numbers.
- **Windows, and projects on another machine.** Sectors say they need macOS or Linux; a remote machine was never driven.

## Upkeep

The skill `maintain-verification-skill` keeps the map honest against the source; use it now and then, or after a large change.
