# Kurowire press folder

Everything here is free to use for Kurowire's own site, posts and talks. The films and pictures are Kurowire itself,
with agents that follow a script; `../studio/studio.ts` films them again after the app changes.

## What is here

| Files | For |
| --- | --- |
| `kurowire-mark.svg`, `-light.svg`, `kurowire-icon.svg`, `.png` | The mark on light, on dark, and as an app icon |
| `kuro.svg` | The character 黒 as drawn on the site |
| `films/opening-day.mp4` | The film "Opening day": 83 seconds, 1920 by 1080 at 60 pictures a second, with sound |
| `films/184-days.mp4` | An alternative in the same style, "184 days": 80 seconds |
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

**One line:** Break out of threads. Create your own workflow.

**Also good:** Manage your project at any resolution.

**What it is:** An infinite grid for AI agents, as a plugin for Pi Roam.

**Why:** Since the first ChatGPT, most AI tools have been a chat: one message below the other. We think that was a wrong
turn. Work branches, waits and comes back, and people think in places: they put things side by side, draw arrows and step
back. So on Kurowire a conversation is one card on a grid without edges.

**In a paragraph:** Kurowire is an infinite grid for AI agents, as a plugin for Pi Roam. You put agents where they make sense,
draw who talks to whom, and see a project of months at once. They can give each other tasks, share notes, work in git
worktrees of their own, wake up on a schedule and spawn other agents. Which of these you use, and how, is up to you.

**Short, for a post:** I got tired of scrolling through one long chat to find what we decided on day 3. On Kurowire every
conversation is a card on an infinite grid. I put agents where they make sense, draw lines between those that should talk,
and zoom out to see all of it. A plugin for Pi Roam, MIT license.

**What not to say:** that Kurowire works in one certain way ("each feature gets a worktree", "the operator runs the crew").
Its parts are tools, and roles say what agents do with them. Say "can", or tell what
happened in one project, as the films do. And don't say that Pi Roam is a thread: its plugins can bring interfaces of their
own, which is why this one is possible.

**About the films:** Each tells the story of one project, from one sentence to its last day, and shows what it would have been
in a chat: one long thread, which snaps. "Opening day" builds a concert hall's ticket shop. "184 days" moves billing out of
a monolith, until the old code is deleted. Both projects are made up. The shots marked "The real app" are the app with scripted agents.

**About their music:** Written for the films and played on Surge XT and on recorded instruments in the public domain
(VCSL, VSCO 2), then recorded again with ACE-Step 1.5 (MIT). `../promo/score.py` and `../promo/takes.py` make it.

## Pi's logo

It is Earendil's, used unmodified from their press kit to say what this is a plugin for. Never put it in ours, and never say
or suggest that Earendil makes or endorses this. For anything joint, ask brand@earendil.com first.

## Before you publish

- The name and address stand in `../brand.json`; `../build.mjs` puts them in the page. The social card has its own.
