---
title: How it is built
description: "Which file of the plugin does what, for people who want to change it."
---

A file is about one thing, and says in its first lines which.

- **What a grid is**: `contract.ts` and `shapes.ts`, with its rules in `board.ts` and `board/`, all of it pure.
- **Roles**: `roles/`, what counts where (`here.ts`), the box, the list and the window. `role-store.ts` keeps them,
  `ops/roles.ts` changes them.
- **On the server**: `server.ts` and `server/` answer each call. `ops/` does it, `git.ts` for sectors on git. `engine.ts` has
  agents go on, `ops/turns.ts` with their tasks and the answers to those they gave, and `ops/daemons.ts` sends daemons. `looking/` runs the
  command one looks with first, where its agent works, and says what comes of what it said. `runs/` finds what goes on
  behind the agents. `deliver.ts` puts the
  words, and `queue.ts` and `stands.ts` on a session's worker say them there and read what came of them. `store.ts` keeps it.
- **For the agents**: `briefing.ts` is what they are told, `worker.ts` and `tools/` are their tools. `lock.ts` guards global
  notes.
- **The grid on the page**: `grid-view.tsx` and `grid/`, a mouse in `pointer.ts`, fingers in `finger.ts` and `pinch.ts`, and the grid that moves along at the edge in `edges.ts`. On it stand `cards/`, `cells/` and `groups/`, the notes on one card, each in short in `glance/`, with
  Kuro's face from `kuro.ts`. `links/` are the uplinks. `routing/` and `geometry.ts` find their way around the cards.
- **Around it**: `rail/` for the sectors, `controls/`, `dialogs/`, `settings/` and `roles/` (on a phone in the frame of `sheets/`, which has what is only there), and `sidebar/` for the folders in Pi's sidebar. `stores/`
  has what moves without rendering. What a note shows is drawn once and goes from card to card (`stores/bodies.ts`), so whoever
  writes in it keeps the caret. The stage and what holds the cards never get a style or a variable
  that is handed down and changes while one moves: every open conversation would be styled anew. What has to know how far away
  one is has it for itself (`stores/unzoom.ts`).
- **Where a card stands** is in `stores/boxes.ts`: the grid has its new place at once, and `stores/glides.ts` has it drawn on its way
  there, picture by picture, where somebody else or an undo put it. What a press hits and what the uplinks go to is where it is drawn
  (`drawn`); what the view is moved to is where it belongs (`all`). Each card stands in an element that moves and does nothing else
  (`cards/stand.tsx`): a card has colours and edges by the dozen, and whenever its own style changes Chrome works out all of them anew.
- **On a phone** (`phone/form.ts` says when) `phone/phone.tsx` stands in for the desk, with the same grid, cards and steps under
  it. The map is `map.tsx`, its fingers `hand.ts`, and `world.ts` has it follow the view: cards are laid out as large as they are
  shown, so a move shifts one layer. Inside a card is `inside.tsx`: `pager.tsx` has the cards side by side in the browser's own
  scroller, `riding.ts` keeps the box on the keyboard, and `place.ts` keeps which card is open in the address. `bar.tsx` puts the
  names into Pi's bar. A list of hundreds (`sheets/long.tsx`) has a screen of rows as its sheet comes and all of them once that
  stands: Chrome styles the whole page anew for each row that comes or goes. What such a row says is worked out for all of them
  together (`sheets/facts.ts`). Which of the first hints (`hints.tsx`) somebody has had is a preference of theirs in Pi
  (`seen-hints.ts`), not only the browser's: what a page inside another one keeps there goes as a phone's browser is quit.
- **What is on a card** goes by how large it is on the screen (`stores/levels.ts`, one table for the desk and the phone) and
  whether it is in sight (`stores/sight.ts`): all of it, a glance, its name, or nothing. Where one of these ends the next one
  begins with letters of the same size, which the stylesheets work out from the card's width by the same numbers. The card itself
  is one element that is always there, with its place, its name and its state, so it can be seen, pressed, carried and read out
  without anything on it. All of it is decided as the view rests, from the places Kurowire knows. A part that asks the page for
  something on a card has to reckon with a bare one. On a desk a card shows what it holds from where that can be read, and the one
  that was pressed sooner (`SightStore.choose`); until its conversation is drawn it says what it said from afar.
- **What a page is sent** as it opens is what stands on the grid now. What is past, all that went between the agents and the
  words of their tasks, is read where it is shown (`past.ts`): of a grid long in use that is most of it.
- **How every agent does** comes from the project's list of its sessions, the one Pi's sidebar shows (`grid/watch.tsx`), and
  goes to each card from there (`stores/statuses.ts`). So the page asks once, however many there are.
- **An agent's conversation on a card** is Pi's own only while somebody is with it, three at most and one on a phone (`stores/awake.ts`,
  `grid/awake.ts`): it is thousands of elements, and Pi runs a process for each agent whose conversation is shown. Any other
  card has the end of it as still text, from the same parts (`cards/still.tsx`). The agent's own process says that end as a
  run of its ends, and the server keeps it (`ends/`), so a look starts nobody. While the agent works its process tells the
  same of what it did so far, once a second and only to who looks (`ends/at-work.ts`). `cards/either.tsx` changes one for the
  other within one picture. What is drawn on a card or a row must hold nothing else of the session's own process:
  `test/looked-at.e2e.test.ts` finds what does.
- **What another agent said** is a line on both (`cards/from-agent.tsx`), with the words `gist.ts` has for it, which knows the
  heads `deliver.ts` writes. Pi's conversation has no place for it, so `cards/from-agents.tsx` puts it into Pi's row, and a
  stylesheet hides Pi's own message only while a line stands there: where ours fails or comes late, that is there.
  All of it can be read once it is open (`cards/heard.tsx`): `letters.ts` counts the letters of each block as written and as shown,
  and one that would hide any stands as it was written. `unseen.ts` names the signs nobody sees.
- **What a note begins with**, for a card seen from afar, is worked out on the server from the document's text and told to who
  may read that (`starts/`), so no page loads a whole text to show its first lines. Only a card that has room for them asks. It is
  Markdown still: the page takes it apart with Pi's own parser (`starts/blocks.ts`), an agent's answer as well, and sets as many
  blocks of it as fill the card (`starts/setting.ts`). Where the text ends is the stylesheet's to find out: nothing is measured.
- **What a conversation opens**: `shown/` gives the parts of Pi that show a file, a folder, steps or a terminal a window over the
  grid.
- **Its look**: a stylesheet beside each part. What a theme may change there is a variable, `--kurowire-…`, with Pi's own look as
  its value where there is no theme. No part names a theme.
- **Icons**: `action-icons.tsx` says which one stands for what one does. Those that Pi hasn't are drawn in `icons.tsx`. Where one stands
  alone, in rows and for signs everybody knows, it is a `Sign` (`parts/sign.tsx`): its name comes as it is pointed at. What is the
  main thing to do, and what a question asks, keeps its words.
- **Themes**: `themes/`, a file for each. `theme.ts` says what one is made of, `sheet.ts` makes a stylesheet of it, and `look.ts`
  has the page wear it. [To add one](https://github.com/pasevin/kurowire/blob/main/CONTRIBUTING.md#a-theme)
- **Beside the plugin**: `test/`, `.agents/skills/verify-kurowire/` to drive the real page, and `site/` for the website
  (how to deploy it: CONTRIBUTING.md).

How to run and check changes is in the [README](https://github.com/pasevin/kurowire#work-on-it).

## How these pages are built

The pages are the Markdown files in `docs/`. `site/docs/` has a package of its own that builds them with
[Blume](https://useblume.dev) as plain files, for www.kurowire.com/docs. The changelog page is made from `CHANGELOG.md`. A command, a
setting, a tool or a theme that is on no page fails `verify doctor`.
