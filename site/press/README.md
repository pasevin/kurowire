# Kurowire press folder

Everything here is free to use for Kurowire's own site, posts and talks. The films and pictures are Kurowire itself,
with agents that follow a script; `../studio/studio.ts` films them again after the app changes.

## What is here

| Files | For |
| --- | --- |
| `kurowire-mark.svg`, `-light.svg`, `kurowire-icon.svg`, `.png` | The mark on light, on dark, and as an app icon |
| `kuro.svg` | The character 黒 as drawn on the site |
| `films/184-days.mp4` | The film "184 days": 72 seconds, 1920 by 1080 at 60 pictures a second, with sound |
| `social-card.png` | Link previews, 1200 by 630 |
| `../../.github/header.svg` | The moving header of the README, drawn by `header.py` |
| `gif/` | Films for posts, 800 to 960 wide |
| `films/` | The short films, 1920 wide (made by `../build.sh`) |
| `screenshots/` | Screenshots, 2560 by 1440 |

The folders aren't in git: they are large, and everyone who installs the plugin would download them. They are in
`kurowire-press.zip` on the [releases page](https://github.com/pasevin/kurowire/releases).

Colours: seal red `#ff3a1d`, ink `#0a0a0c`, void `#05070b`, arc `#35dcff`. Type: Dela Gothic One for headlines, Saira for
the rest (both SIL Open Font License, in `../fonts`).

## Words to use

**One line:** Run a crew of agents on one grid.

**In a paragraph:** Kurowire is a plugin for Pi Roam that runs a crew of agents on one live grid. Give an operator the goal.
It spawns the agents and hands out the work. Features are built in parallel, each in a git worktree of its own, and one
result comes back. Guardrails say whether agents merge and push by themselves. You can step in at any time.

**Short, for a post:** I give an operator the goal. It spawns its own crew, and they work in parallel in their own git
worktrees. I can read along, step in, or let them merge. Kurowire is a plugin for Pi Roam, MIT license.

**About the film:** One project on one grid. It starts with one sentence and ends 184 days later, when the old code is
deleted. The billing project in it is made up. The shots marked "The real app" are the app with scripted agents.

**About its music:** Written for the film and played on Surge XT and on recorded instruments in the public domain
(VCSL, VSCO 2), then recorded again with ACE-Step 1.5 (MIT). `../promo/score.py` and `../promo/takes.py` make it.

## Pi's logo

It is Earendil's, used unmodified from their press kit to say what this is a plugin for. Never put it in ours, and never say
or suggest that Earendil makes or endorses this. For anything joint, ask brand@earendil.com first.

## Before you publish

- The name and address stand in `../brand.json`; `../build.mjs` puts them in the page. The social card has its own.
