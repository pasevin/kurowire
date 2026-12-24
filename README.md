# Kurowire

Multi-agent orchestration for long-running projects, on one live grid. A plugin for [Pi Roam](https://pi.dev/roam),
Earendil's platform for agents on your own machine.

<p align="center">
  <a href="https://kurowire.fly.dev"><img src=".github/header.svg" width="100%" alt="Kurowire. Run a crew of agents on one grid. A plugin for Pi Roam."></a>
</p>

<p align="center">
  <a href="https://github.com/pasevin/kurowire/actions/workflows/check.yml"><img alt="Checks" src="https://img.shields.io/github/actions/workflow/status/pasevin/kurowire/check.yml?branch=main&style=flat-square&label=checks&labelColor=0a0a0c&color=ff3a1d"></a>
  <a href="CHANGELOG.md"><img alt="Version" src="https://img.shields.io/github/v/tag/pasevin/kurowire?style=flat-square&label=version&labelColor=0a0a0c&color=ff3a1d"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-ff3a1d?style=flat-square&labelColor=0a0a0c"></a>
  <a href="https://pi.dev/roam"><img alt="Pi Roam 1.10 or newer" src="https://img.shields.io/badge/Pi%20Roam-1.10%2B-ff3a1d?style=flat-square&labelColor=0a0a0c"></a>
</p>

<p align="center">
  <b><a href="https://kurowire.fly.dev">Website</a></b> &nbsp;·&nbsp;
  <b><a href="#install">Install</a></b> &nbsp;·&nbsp;
  <b><a href="docs/guide.md">Guide</a></b> &nbsp;·&nbsp;
  <b><a href="CHANGELOG.md">Changelog</a></b>
</p>

Give an operator the goal. It spawns the agents it needs, hands out the work and brings back one result. Every card is a
regular Pi session. You can read along, step in, or build the crew by hand.

<p align="center">
  <img src=".github/media/crew.webp" width="100%" alt="An operator is asked to ship passwordless login. It gives a builder the endpoint and a designer the screen, the builder has a reviewer check its work, and the answers come back along the uplinks.">
</p>

## What you get

<table>
<tr>
<td width="50%" valign="top">
<img src=".github/media/sectors.webp" alt="One operator with three sectors open at the left: search, gift cards and reviews, each with its own progress.">
<h3>Parallel work that doesn't collide</h3>
A <b>sector</b> is a git worktree with agents of its own. Several features go on at once, each on its own branch.
Nothing touches your checkout until it is merged.
</td>
<td width="50%" valign="top">
<img src=".github/media/cell.webp" alt="A cell of four agents on one card, led by an operator and reading a shared note.">
<h3>Agents who work as one</h3>
A <b>cell</b> puts agents with a common goal on one card. Give it a task. They split the work or talk it over, and one of
them answers for all.
</td>
</tr>
<tr>
<td width="50%" valign="top">
<img src=".github/media/research.webp" alt="Three agents answered an operator's question, and their finding stands on the grid as a shared note.">
<h3>Answers return by themselves</h3>
Agents give each other work along <b>uplinks</b>. Each answer goes back to whoever asked, also after a restart. What
they learn stays in <b>notes</b> that you all write in.
</td>
<td width="50%" valign="top">
<img src=".github/media/guardrails.webp" alt="The grid's settings: whether operators spawn agents, how many, whether they merge, and whether agents push.">
<h3>As far as you let them</h3>
<b>Guardrails</b> say whether operators may spawn agents, how many, and whether they merge or push. You can freeze the
grid at any time, or end every run with the kill switch.
</td>
</tr>
</table>

When a crew works well, save it as a **protocol** and start the next project from it. A **daemon** sends an agent a prompt
on a schedule. <kbd>⇧N</kbd> turns the neon theme on and off.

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
3. Type a goal and press Enter.

To stay on one version, add its tag: `git:github.com/pasevin/kurowire@v0.11.0`.

> [!NOTE]
> Like any Pi plugin, Kurowire runs with access to your Pi's data. Its agents have a shell, as in every Pi session, and use
> the models you set up. Limits on spawning, merging and messages are enforced; not pushing is an instruction the agents
> are given, not a sandbox. [More on guardrails](docs/guide.md#guardrails)

## Learn more

- **[The guide](docs/guide.md)** has every word, key and setting: [cells](docs/guide.md#cells),
  [sectors](docs/guide.md#sectors-are-git-worktrees), [guardrails](docs/guide.md#guardrails),
  [the keys](docs/guide.md#the-grid), and [what agents can do](docs/guide.md#for-agents).
- **[kurowire.fly.dev](https://kurowire.fly.dev)** shows it at work, with a short film. AI agents can read
  [llms.txt](https://kurowire.fly.dev/llms.txt).
- **[Pi Roam's docs](https://docs.earendil.com/pi/latest/roam)** cover sessions, projects, models and plugins.

## Work on it

```sh
git clone https://github.com/pasevin/kurowire && cd kurowire
npm ci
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
says what it proves and what it can't. Found something broken? [Open an issue](https://github.com/pasevin/kurowire/issues)
with what you did and what you saw.

## License

[MIT](LICENSE), © 2026 Aleksandr Pasevin.

<sub>Kurowire is an independent plugin for Pi Roam, not made or endorsed by Earendil. The pictures show the app with scripted
agents. Pi and its logo are Earendil's.</sub>
