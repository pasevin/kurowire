# Kurowire

An infinite grid for AI agents. A plugin for [Pi Roam](https://pi.dev/roam), Earendil's platform for agents on your own
machine.

[![Kurowire. Break out of threads. Create your own workflow. A plugin for Pi Roam.](.github/header.svg)](https://www.kurowire.com)

[![Checks](https://img.shields.io/github/actions/workflow/status/pasevin/kurowire/check.yml?branch=main&style=flat-square&label=checks&labelColor=0a0a0c&color=ff3a1d)](https://github.com/pasevin/kurowire/actions/workflows/check.yml)
[![Version](https://img.shields.io/github/v/tag/pasevin/kurowire?style=flat-square&label=version&labelColor=0a0a0c&color=ff3a1d)](CHANGELOG.md)
[![MIT license](https://img.shields.io/badge/license-MIT-ff3a1d?style=flat-square&labelColor=0a0a0c)](LICENSE)
[![Pi Roam 1.10 or newer](https://img.shields.io/badge/Pi%20Roam-1.10%2B-ff3a1d?style=flat-square&labelColor=0a0a0c)](https://pi.dev/roam)

**[Website](https://www.kurowire.com)** ·
**[Install](#install)** ·
**[Docs](docs/index.md)** ·
**[Changelog](CHANGELOG.md)**

Put agents where they make sense, draw who talks to whom, and see a project of months at once. Some can spawn others, some
can have their own git worktree, one can wake up every night and look after something. Every card is a regular Pi session,
so you can read along and step in at any time. A card shows its agent's plan step by step, and a file the agent names opens
over the grid.

![An operator is asked to ship passwordless login. It gives a builder the endpoint and a designer the screen, the builder has a reviewer check its work, and the answers come back along the uplinks.](.github/media/crew.webp)

## Why a grid

Since the first ChatGPT, nearly every AI tool has been a chat with a list of older chats beside it. The models got better
every few months, and the thread stayed. We think it was a wrong turn.

One thread gets too long, so you start another. Soon there are a dozen, and none of them knows what is in the others. Work
isn't one line either: it branches, waits, comes back and leaves loose ends. When people plan something hard, they go to a
whiteboard. They put things side by side, group them, draw arrows and step back to see what is missing.

So on Kurowire a conversation is one card on a grid without edges. Put it beside the work it belongs to, draw a line to
whoever should know, and manage your project at any resolution: one message, one branch, or all of it.

| | In threads | On the grid |
| --- | --- | --- |
| **What you see** | One conversation, and a list of names | Every agent, its task and how it is going |
| **At the same time** | You switch from one to the next | They all work in front of you |
| **What they know** | Each thread knows only itself | Notes that every agent can read and add to |
| **Handing over** | Copy and paste | Tasks and answers go along the lines you draw |
| **After three weeks** | You read up on where you were | Everything is where you left it |
| **How you work** | The way the tool was built | The way you arrange it |

![A ticket shop as one project on the grid: 27 agents and notes placed by hand, with lines between those that belong together. Work is running along five of them.](.github/media/map.webp)

## What you get

| ![The sectors at the left, each a card: one is merged, one is ready to review, and two are at work, with a bar for how far they are. Their operator waits for them.](.github/media/sectors.webp) | ![A cell of four agents on one card, led by an operator and reading a shared note.](.github/media/cell.webp) |
| --- | --- |
| **Branches that stay apart.** A **sector** is another grid in the same project, and it can have its own **git worktree**. Use one for a feature, a second attempt at a bug or a risky refactor. Nothing touches your checkout until it is merged, and the list says how far each one is and which are merged. | **Groups you can give a task.** Agents in a **cell** can all talk to each other. Give the cell a task, and one of them answers for all. Whether they split the work or talk it over is up to them and to the goal you give the cell. |

| ![Four notes, Roadmap, Tasks, Ideas and Context, beside two agents who read them and write in them.](.github/media/memory.webp) | ![The grid's settings: whether operators spawn agents, how many, whether they merge, and whether agents push or edit global notes.](.github/media/guardrails.webp) |
| --- | --- |
| **A project that remembers.** **Notes** are its memory: roadmap, tasks, ideas and context, in Markdown that you and your agents keep together. Several can share one card as a group, and each can have a tint. Each is visible to **linked** agents, to the whole **grid** or, as a **global** note, to every project. | **As far as you let them.** **Guardrails** say whether operators may spawn agents, how many, and whether they merge. Pushing and editing global notes stay with you until you allow them. You can freeze the grid at any time, or end every run with the kill switch. |

![Kuro's seven faces: ready, at work, waiting for another agent, in need of you, with an answer you haven't seen, asleep, and failed.](docs/kuro.svg)

**Kuro** is the face of every agent. The name is Japanese for black, and 黒 is how it is written: the same character, with
its eyes open. One look at a card says how its agent is doing.

## Use it your way

All of these are tools, and none is required. How an agent behaves comes from its **role**, which you can write yourself.
An **operator** is an agent that can spawn others. What it does with that is up to its role and to you.

Eight **protocols** come with Kurowire as ideas. Start from one, change what you like, and save your own:

| Protocol | What happens | Uses |
| --- | --- | --- |
| Two attempts | Two agents do the same task without knowing of each other. You keep the better one. | Operator, git worktrees |
| Second opinions | Three agents answer one question on their own, each on another model if you like. A fourth shows where they differ. | Uplinks |
| Night watch | One agent wakes itself up, looks after something and writes down what changed. | Daemon, note |
| Writers' room | A writer, an editor and a fact checker work on one draft. | Cell, note |
| Bug hunt | One agent finds the cause. Another tries to break the fix. | Uplinks, note |
| Build and review | One leads, one builds and one looks for what is wrong with it. | Operator, uplinks |
| Research desk | Three agents dig into a question and compare notes. One writes it up. | Operator, cell |
| Parallel sectors | Several features at the same time, each on its own branch. | Operator, git worktrees |

A **daemon** sends an agent a prompt on a schedule, or only when a command finds something new.
It starts in Pi's own look. Pick a [theme](docs/themes.md) in **Settings → Look**, and all of Pi wears it, or **Only the
grid**. **⇧N** goes between Pi's own look and the theme you had last.

When an agent needs a decision of yours, it **asks**: its card turns amber and shows a form with choices, and what it would
take itself. Answer there or in Pi's Inbox. The gear at the top right opens all **settings**: guardrails, roles, protocols,
your own part of the system prompt, and the look.

| ![A grid at work in Pi's own light look: an operator, three agents, a note and a cell.](.github/media/theme-pi.webp) | ![The same grid in Neon: dark, with uplinks that glow.](.github/media/theme-neon.webp) |
| --- | --- |
| **Pi's own.** Light or dark, as Pi is. | **Neon.** A dark grid, and uplinks that glow. |
| ![The same grid in Deep Field: dark greys and a violet blue.](.github/media/theme-deep-field.webp) | ![The same grid in Flight Plan: a chart on warm paper with magenta lines.](.github/media/theme-flight-plan.webp) |
| **Deep Field.** Quiet greys, light or dark as Pi is. | **Flight Plan.** A chart on warm paper. |

## Install

You need [Pi Roam](https://pi.dev/roam) 1.10 or newer, which is in public alpha, and git on macOS or Linux for sectors.

1. In Pi, open **Plugins → Add plugin** and paste:

   ```text
   git:github.com/pasevin/kurowire
   ```

   Or from a terminal: `pi-roam plugin install git:github.com/pasevin/kurowire`

2. In a project, choose **New → Kurowire grid**.
3. Say what you want, start from a protocol, or spawn your first agent.

It is on npm too, as `npm:kurowire`. To stay on one version, add it: `git:github.com/pasevin/kurowire@v0.21.0` or
`npm:kurowire@0.21.0`.

> [!NOTE]
> Like any Pi plugin, Kurowire runs with access to your Pi's data. Its agents have a shell, as in every Pi session, and use
> the models you set up. Limits on spawning, merging, messages and global notes are enforced; not pushing is an
> instruction the agents are given, not a sandbox. [More on guardrails](docs/guardrails.md)

## Learn more

- **[The documentation](docs/index.md)** has every word, key and setting: [cells](docs/cells.md),
  [sectors](docs/sectors.md), [guardrails](docs/guardrails.md),
  [the keys](docs/keys.md), and [what agents can do](docs/tools.md).
- **[www.kurowire.com](https://www.kurowire.com)** shows it at work, with a short film. AI agents can read
  [llms.txt](https://www.kurowire.com/llms.txt).
- **[Pi Roam's docs](https://docs.earendil.com/pi/latest/roam)** cover sessions, projects, models and plugins.

## Work on it

```sh
git clone https://github.com/pasevin/kurowire && cd kurowire
npm ci
npm run hooks     # each commit is formatted, linted and type-checked from now on
npm run check     # types, lint, and Pi's own check of the plugin
npm test          # everything that needs no browser
```

It takes Node 26.15.1 or newer. Install your checkout in Pi as a folder (**Add plugin**, with its full path) to use what you
change. [How it is built](docs/how-it-is-built.md) says which file does what.

The page is verified by driving the real thing, with mouse, keys and scripted models:

```sh
npx playwright install chromium-headless-shell webkit
.agents/skills/verify-kurowire/verify doctor       # is anything missing?
.agents/skills/verify-kurowire/verify prove cells  # one feature
.agents/skills/verify-kurowire/verify prove all    # all of them, about 8 minutes
```

It is also a skill: an agent working in this repository finds it by itself. [Its page](.agents/skills/verify-kurowire/SKILL.md)
says what it proves and what it can't. [CONSTITUTION.md](CONSTITUTION.md) has the rules that don't bend, such as no dependencies, and [CONTRIBUTING.md](CONTRIBUTING.md)
those for code and releases. Found something broken? [Open an issue](https://github.com/pasevin/kurowire/issues)
with what you did and what you saw.

## License

[MIT](LICENSE), © 2026 Aleksandr Pasevin.

Kurowire is an independent plugin for Pi Roam, not made or endorsed by Earendil. The pictures show the app with scripted
agents. Pi and its logo are Earendil's.
