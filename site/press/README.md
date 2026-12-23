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
| `gif/` | Films for posts and READMEs, 800 to 960 wide |
| `films/` | The short films, 1920 wide (made by `../build.sh`) |
| `screenshots/` | Screenshots, 2560 by 1440 |

Colours: seal red `#ff3a1d`, ink `#0a0a0c`, void `#05070b`, arc `#35dcff`. Type: Dela Gothic One for headlines, Saira for
the rest (both SIL Open Font License, in `../fonts`).

## Words to use

**One line:** Run a crew of agents on one grid.

**In a paragraph:** Kurowire is a plugin for Pi Roam that puts multi-agent orchestration on one live grid. An operator
breaks a goal into tasks and delegates them, agents work in parallel, each in a git worktree of its own where code is
involved, and you decide what gets merged. It is made for work that outgrows a single context window.

**Short, for a post:** Multi-agent orchestration you can see: an operator delegates, agents work in parallel in their own
worktrees, and I review and merge. A plugin for Pi Roam.

## Pi's logo

It is Earendil's, used unmodified from their press kit to say what this is a plugin for. Never put it in ours, and never say
or suggest that Earendil makes or endorses this. For anything joint, ask brand@earendil.com first.

## Before you publish

- The page says a public address comes with the first public release. Once there is one, put it in `../src/page.tmpl`.
- The name and address stand in `../brand.json`; `../build.mjs` puts them in the page. The social card has its own.
