# Kurowire press folder

Everything here is free to use for Kurowire's own site, posts and talks. The films and pictures are Kurowire itself,
with agents that follow a script; `../studio/studio.ts` films them again after the app changes.

## What is here

| Files | For |
| --- | --- |
| `kurowire-mark.svg`, `-light.svg`, `kurowire-icon.svg`, `.png` | The mark on light, on dark, and as an app icon |
| `kuro.svg` | The character 黒 as drawn on the site |
| `../assets/promo.mp4` | The film: 68 seconds, 1920 by 1080, with sound. The larger master is `../promo/out/promo.mp4` |
| `social-card.png` | Link previews, 1200 by 630 |
| `../../.github/header.svg` | The moving header of the README, drawn by `header.py` |
| `gif/` | Films for posts, 800 to 960 wide |
| `films/` | The short films, 1920 wide (made by `../build.sh`) |
| `screenshots/` | Screenshots, 2560 by 1440 |

The last three aren't in git: they are large, and everyone who installs the plugin would download them. They are in
`kurowire-press.zip` on the [releases page](https://github.com/pasevin/kurowire/releases).

Colours: seal red `#ff3a1d`, ink `#0a0a0c`, void `#05070b`, arc `#35dcff`. Type: Dela Gothic One for headlines, Saira for
the rest (both SIL Open Font License, in `../fonts`).

## Words to use

**One line:** Run a crew of agents on one grid.

**In a paragraph:** Kurowire is a plugin for Pi Roam that puts multi-agent orchestration on one live grid. Give an operator
the goal: it assembles the crew, agents work in parallel, each in a git worktree of its own where code is involved, and one
result comes back. They can take it all the way to a merge or a pull request. You set the guardrails, and step in whenever
you like.

**Short, for a post:** Multi-agent orchestration you can see. I give an operator the goal, it builds its own crew, and they
work in parallel in their own worktrees. How far they go without me is a setting. A plugin for Pi Roam.

## Pi's logo

It is Earendil's, used unmodified from their press kit to say what this is a plugin for. Never put it in ours, and never say
or suggest that Earendil makes or endorses this. For anything joint, ask brand@earendil.com first.

## Before you publish

- The name and address stand in `../brand.json`; `../build.mjs` puts them in the page. The social card has its own.
