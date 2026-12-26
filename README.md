# Kurowire

An infinite grid for AI agents. A plugin for [Pi Roam](https://pi.dev/roam), Earendil's platform for agents on your own
machine.

<p align="center">
  <a href="https://www.kurowire.com"><img src=".github/header.svg" width="100%" alt="Kurowire. Break out of threads. Create your own workflow. A plugin for Pi Roam."></a>
</p>

<p align="center">
  <a href="https://github.com/pasevin/kurowire/actions/workflows/check.yml"><img alt="Checks" src="https://img.shields.io/github/actions/workflow/status/pasevin/kurowire/check.yml?branch=main&style=flat-square&label=checks&labelColor=0a0a0c&color=ff3a1d"></a>
  <a href="CHANGELOG.md"><img alt="Version" src="https://img.shields.io/github/v/tag/pasevin/kurowire?style=flat-square&label=version&labelColor=0a0a0c&color=ff3a1d"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-ff3a1d?style=flat-square&labelColor=0a0a0c"></a>
  <a href="https://pi.dev/roam"><img alt="Pi Roam 1.10 or newer" src="https://img.shields.io/badge/Pi%20Roam-1.10%2B-ff3a1d?style=flat-square&labelColor=0a0a0c"></a>
</p>

<p align="center">
  <b><a href="https://www.kurowire.com">Website</a></b> &nbsp;·&nbsp;
  <b><a href="#install">Install</a></b> &nbsp;·&nbsp;
  <b><a href="docs/guide.md">Guide</a></b> &nbsp;·&nbsp;
  <b><a href="CHANGELOG.md">Changelog</a></b>
</p>

Put agents where they make sense, draw who talks to whom, and see a project of months at once. Some can spawn others, some
can have their own git worktree, one can wake up every night and look after something. Every card is a regular Pi session,
so you can read along and step in at any time.

<p align="center">
  <img src=".github/media/crew.webp" width="100%" alt="An operator is asked to ship passwordless login. It gives a builder the endpoint and a designer the screen, the builder has a reviewer check its work, and the answers come back along the uplinks.">
</p>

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

<p align="center">
  <img src=".github/media/map.webp" width="100%" alt="A ticket shop as one project on the grid: 27 agents and notes placed by hand, with lines between those that belong together. Work is running along five of them.">
</p>

## What you get

<table>
<tr>
<td width="50%" valign="top">
<img src=".github/media/sectors.webp" alt="One operator with three sectors open at the left: search, gift cards and reviews, each with its own progress.">
<h3>Branches that stay apart</h3>
A <b>sector</b> is another grid in the same project, and it can have its own <b>git worktree</b>. Use one for a feature, a
second attempt at a bug or a risky refactor. Nothing touches your checkout until it is merged.
</td>
<td width="50%" valign="top">
<img src=".github/media/cell.webp" alt="A cell of four agents on one card, led by an operator and reading a shared note.">
<h3>Groups you can give a task</h3>
Agents in a <b>cell</b> can all talk to each other. Give the cell a task, and one of them answers for all. Whether they
split the work or talk it over is up to them and to the goal you give the cell.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src=".github/media/memory.webp" alt="Four notes, Roadmap, Tasks, Ideas and Context, beside two agents who read them and write in them.">
<h3>A project that remembers</h3>
<b>Notes</b> are its memory: roadmap, tasks, ideas and context, in Markdown that you and your agents keep together. Each is
visible to <b>linked</b> agents, to the whole <b>grid</b> or, as a <b>global</b> note, to every project.
</td>
<td width="50%" valign="top">
<img src=".github/media/guardrails.webp" alt="The grid's settings: whether operators spawn agents, how many, whether they merge, and whether agents push or edit global notes.">
<h3>As far as you let them</h3>
<b>Guardrails</b> say whether operators may spawn agents, how many, and whether they merge. Pushing and editing global
notes stay with you until you allow them. You can freeze the grid at any time, or end every run with the kill switch.
</td>
</tr>
</table>

<p align="center">
  <img src="docs/kuro.svg" width="100%" alt="Kuro's seven faces: ready, at work, waiting for another agent, in need of you, with an answer you haven't seen, asleep, and failed.">
</p>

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

A **daemon** sends an agent a prompt on a schedule. <kbd>⇧N</kbd> turns the neon theme on and off.

<p align="center">
  <img src=".github/media/light.webp" width="49%" alt="The grid in the light theme.">
  <img src=".github/media/neon.webp" width="49%" alt="The same grid in the neon theme.">
</p>

## Install

You need [Pi Roam](https://pi.dev/roam) 1.10 or newer, which is in public alpha, and git on macOS or Linux for sectors.

1. In Pi, open **Plugins → Add plugin** and paste:

   ```text
   git:github.com/pasevin/kurowire
   ```

   Or from a terminal: `pi-roam plugin install git:github.com/pasevin/kurowire`

2. In a project, choose **New → Kurowire grid**.
3. Say what you want, start from a protocol, or spawn your first agent.

It is on npm too, as `npm:kurowire`. To stay on one version, add it: `git:github.com/pasevin/kurowire@v0.14.1` or
`npm:kurowire@0.14.1`.

> [!NOTE]
> Like any Pi plugin, Kurowire runs with access to your Pi's data. Its agents have a shell, as in every Pi session, and use
> the models you set up. Limits on spawning, merging, messages and global notes are enforced; not pushing is an
> instruction the agents are given, not a sandbox. [More on guardrails](docs/guide.md#guardrails)

## Learn more

- **[The guide](docs/guide.md)** has every word, key and setting: [cells](docs/guide.md#cells),
  [sectors](docs/guide.md#sectors-and-git-worktrees), [guardrails](docs/guide.md#guardrails),
  [the keys](docs/guide.md#the-grid), and [what agents can do](docs/guide.md#for-agents).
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
change. [How it is built](docs/guide.md#how-it-is-built) says which file does what.

The page is verified by driving the real thing, with mouse, keys and scripted models:

```sh
npx playwright install chromium-headless-shell webkit
.agents/skills/verify-kurowire/verify doctor       # is anything missing?
.agents/skills/verify-kurowire/verify prove cells  # one feature
.agents/skills/verify-kurowire/verify prove all    # all of them, about 8 minutes
```

It is also a skill: an agent working in this repository finds it by itself. [Its page](.agents/skills/verify-kurowire/SKILL.md)
says what it proves and what it can't. [CONTRIBUTING.md](CONTRIBUTING.md) has the rules for code and releases. Found something broken? [Open an issue](https://github.com/pasevin/kurowire/issues)
with what you did and what you saw.

## License

[MIT](LICENSE), © 2026 Aleksandr Pasevin.

<sub>Kurowire is an independent plugin for Pi Roam, not made or endorsed by Earendil. The pictures show the app with scripted
agents. Pi and its logo are Earendil's.</sub>
