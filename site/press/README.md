# Kurowire press folder

Everything here is free to use for Kurowire's own site, posts and talks. The films and pictures are Kurowire itself,
with agents that follow a script; `../studio/studio.ts` films them again after the app changes.

## What is here

| Files | For |
| --- | --- |
| `kurowire-mark.svg`, `-light.svg`, `kurowire-icon.svg`, `.png` | The mark on light, on dark, and as an app icon |
| `kuro.svg` | The character 黒 as drawn on the site |
| `social-card.png` | Link previews, 1200 by 630 |
| `gif/` | Films for posts and READMEs, 800 to 960 wide |
| `../assets/*.mp4` | The same films, 1920 wide |
| `screenshots/` | Screenshots, 2560 by 1440 |

Colours: seal red `#ff3a1d`, ink `#0a0a0c`, void `#05070b`, arc `#35dcff`. Type: Dela Gothic One for headlines, Saira for
the rest (both SIL Open Font License, in `../fonts`).

## Words to use

**One line:** Run a crew of agents on one grid.

**The name:** *Kuro* (黒) is Japanese for black. Kurowire is the black wire between your agents. You never have to touch
it, and it lights up when work goes over it.

**In a paragraph:** Kurowire is a plugin for Pi Roam that puts your agents side by side on one grid. Tell the Operator
what you want once. It splits the work, gives each agent its task over an uplink and opens a git branch for each feature.
Answers find their own way back, and you merge what is ready, on your own machine.

**Short, for a post:** I tell one agent what I want. It splits the work between a crew, each on its own git branch, and
brings me back one answer. That's Kurowire.

## Before you publish

- The page's **Get started** section says to add Kurowire on Pi's Plugins page. Once it has a public address, put it there.
- The site is at https://kurowire.fly.dev. If it moves to a domain of its own, change that address in `../index.html`
  (`og:url`, `og:image`, `canonical`), or link previews will point to the old one.
- The name's domains, npm and GitHub were checked on 22 December. Trademarks were not.
