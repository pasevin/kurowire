# Kurowire press folder

Everything here is free to use for Kurowire's own site, posts and talks. The films and pictures are Kurowire itself,
with agents that follow a script; `../studio/studio.ts` films them again after the app changes.

## What is here

| Files | For |
| --- | --- |
| `kurowire-mark.svg`, `-light.svg`, `kurowire-icon.svg`, `.png` | The mark on light, on dark, and as an app icon |
| `kuro/` | Kuro in seven poses, in ink and in neon, and on red, as SVG and PNG. `kuro.mjs` draws them |
| `kuro.svg` | The character 黒 by itself, as Kuro looks asleep |
| `films/opening-day.mp4` | The film "Opening day": 108 seconds, 1920 by 1080 at 60 pictures a second, with sound |
| `opening-day-4k.mp4` | The same, 3840 by 2160: a file of its own on the releases page |
| `social-card.png` | Link previews, 1200 by 630 |
| `../../.github/header.svg` | The moving header of the README, drawn by `header.py` |
| `gif/` | Films for posts, 800 to 960 wide |
| `films/` | The app at work, 1920 wide (made by `../build.sh`) |
| `films/short/` | A few seconds each, 768 or 1280 wide: what each concept is, and four ideas |
| `screenshots/` | Screenshots, 2560 by 1440 |

The films, GIFs, screenshots and PNGs aren't in git: they are large, and everyone who installs the plugin would download
them. They are in `kurowire-press.zip` on the [releases page](https://github.com/pasevin/kurowire/releases).

Colours: seal red `#ff3a1d`, ink `#0a0a0c`, void `#05070b`, arc `#35dcff`. Type: Dela Gothic One for headlines, Saira for
the rest (both SIL Open Font License, in `../fonts`).

## Kuro

Kuro is the character 黒 with its eyes open, and the face of every agent on the grid. The name is Japanese for black. The K is
the mark, and Kuro is who you meet.

- It is black. Only its eyes have a colour. On a dark ground it gets a thin line around it, or a dark blue-grey face as in
  the app (`#40566d`).
- Its eyes say how it is: open, looking down (at work), aside (waiting), wide and amber (needs you), smiling and green (has an
  answer), closed (asleep), crosses (failed). It has no mouth.
- Write "Kuro" and "it".

## Words to use

**One line:** Break out of threads. Create your own workflow.

**Also good:** Manage your project at any resolution.

**What it is:** An infinite grid for AI agents, as a plugin for Pi Roam.

**Why:** Since the first ChatGPT, nearly every AI tool has been a chat with a list of older chats beside it. We think that was
a wrong turn. One gets too long, so you start another, and none of them knows what is in the others. Work branches, waits
and comes back, and people put things side by side, draw arrows and step back. So on Kurowire a conversation is one card on
a grid without edges.

**In a paragraph:** Kurowire is an infinite grid for AI agents, as a plugin for Pi Roam. You put agents where they make sense,
draw who talks to whom, and see a project of months at once. They can give each other tasks, share notes, work in git
worktrees of their own, wake up on a schedule and spawn other agents. Which of these you use, and how, is up to you.

**Short, for a post:** I had a dozen chats open for one project, and none of them knew what was decided in the others. On
Kurowire every conversation is a card on an infinite grid. I put agents where they make sense, draw lines between those that
should talk, and zoom out to see all of it. A plugin for Pi Roam, MIT license.

**What not to say:** that Kurowire works in one certain way ("each feature gets a worktree", "the operator runs the crew").
Its parts are tools, and roles say what agents do with them. Say "can". And don't say that Pi Roam is a thread: its plugins can bring interfaces of their
own, which is why this one is possible.

**About the film:** "Opening day" shows a concert hall's ticket shop from the prompt that starts it to day 184. The project is
made up. The zoom after "See your project at any resolution." is the real app with scripted agents, and the models on their
cards are examples. The rest is drawn (`../promo/film.ts`), also the tool with the threads, which is no real product.

**About its music:** Written for the film and played on Surge XT and on recorded instruments in the public domain
(VCSL, VSCO 2), then recorded again with ACE-Step 1.5 (MIT). `../promo/score.py` and `../promo/takes.py` make it.

## Pi's logo

It is Earendil's, used unmodified from their press kit to say what this is a plugin for. Never put it in ours, and never say
or suggest that Earendil makes or endorses this. For anything joint, ask brand@earendil.com first.

## Before you publish

- The name and address stand in `../brand.json`; `../build.mjs` puts them in the page. The social card has its own.
