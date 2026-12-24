# Kurowire press folder

Everything here is free to use for Kurowire's own site, posts and talks. The films and pictures are Kurowire itself,
with agents that follow a script; `../studio/studio.ts` films them again after the app changes.

## What is here

| Files | For |
| --- | --- |
| `kurowire-mark.svg`, `-light.svg`, `kurowire-icon.svg`, `.png` | The mark on light, on dark, and as an app icon |
| `kuro.svg` | The character 黒 as drawn on the site |
| `films/opening-day.mp4` | The film "Opening day": 75 seconds, 1920 by 1080 at 60 pictures a second, with sound |
| `films/184-days.mp4` | An alternative in the same style, "184 days": 72 seconds |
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

**In a paragraph:** Kurowire is a plugin for Pi Roam that puts many agents side by side on one live grid. They can give each
other tasks, share notes, work in git worktrees of their own, wake up on a schedule and spawn other agents. Which of these
you use, and how, is up to you. Guardrails say whether agents merge and push by themselves. You can step in at any time.

**Short, for a post:** All my agents on one grid. I connect the ones that should talk, give some of them their own git
worktree, and let one of them spawn others. I can read along or step in at any time. Kurowire is a plugin for Pi Roam, MIT
license.

**What not to say:** that Kurowire works in one certain way ("each feature gets a worktree", "the operator runs the crew").
Its parts are tools, and roles say what agents do with them. Say "can", or give an example.

**About the films:** Each shows one project on one grid, as an example. "Opening day" builds a concert hall's ticket shop,
from one sentence to the day it opens. "184 days" moves billing out of a monolith, until the old code is deleted. Both
projects are made up. The shots marked "The real app" are the app with scripted agents.

**About their music:** Written for the films and played on Surge XT and on recorded instruments in the public domain
(VCSL, VSCO 2), then recorded again with ACE-Step 1.5 (MIT). `../promo/score.py` and `../promo/takes.py` make it.

## Pi's logo

It is Earendil's, used unmodified from their press kit to say what this is a plugin for. Never put it in ours, and never say
or suggest that Earendil makes or endorses this. For anything joint, ask brand@earendil.com first.

## Before you publish

- The name and address stand in `../brand.json`; `../build.mjs` puts them in the page. The social card has its own.
