# Changelog

## [0.21.0]

**Ask an agent only when there is something to ask.** A daemon can look first, and wakes its agent only when that is worth it.

- **Give a daemon a command,** such as one that lists the open issues or looks how full the disk is. The clock runs it without a
  model. Your agent is asked only if it says something new, with what it said. While nothing is new, that costs nothing.
- **Try it** in the form shows what the command says now, and asks nobody. The list of daemons shows the command and how the last
  look ended, in red if it went wrong. After three times in a row its agent is told once.
- **A command that an agent wrote waits for your Allow.** Your yes is for this command, this agent and the folder it works in. If one
  of them changes, you are asked again.
- [Three commands to copy](https://www.kurowire.com/docs/daemons/#three-to-copy) are in the documentation.

**Mended:**

- **A merge that a hook refuses no longer deletes what you staged meanwhile.** A new file you had added in the project while the hook
  ran was gone from your disk. Now only what the merge itself had begun is taken back. Where you changed the same files, nothing is
  touched, and Kurowire tells you what may still be staged.
- **What you type goes to the agent you opened large.** With Pi 1.12 the keys stayed with the grid after `F`, a double click or **Open
  large**: a message that began with a `t` opened a new sector, one with an `n` a note, and the agent got nothing. Now the caret is in
  the message box from the first letter on. Escape closes the large agent while nothing is written there.
- **Paths and links in an agent's question can be pressed,** as in an answer: a file opens over the grid,
  a page in a tab of its own.
- **A window you have just opened no longer closes by itself.** If you left a window while it was still making something, such as a new
  sector, it closed whatever you had opened since, with what you had begun to write.
- **The name on a collapsed card is whole from every distance.** Zoomed out to about 30 to 40 percent, only the tops of its letters
  were there.
- **On a phone, Tidy up can be taken back.** It moves every card of the sector, and there was no way to undo it without a keyboard.
  Now it says so, with **Undo** beside it.
- **On Android, whoever you pick in the list is whom you come to.** If they stood right beside the agent you were with, you often stayed
  where you were.
- **Git in a large repository** has half an hour for what changes something, and where it never ends, your project and its branches are
  as they were before. A look that gets no answer within a minute says so.
- In the window that exports notes, only the folder opens the picker for it. A press on the title did, too.

## [0.20.0]

**See what your agents move, and find your notes by their colour.**

- **Cards glide to their new place** when an operator arranges the grid, when you press **Tidy up**, or when you undo either. So you
  see what went where. Uplinks go along, and notes go into the group they are put in. What you move yourself stays in your hand.
- **Zoom out, and a tinted note shows its colour strongly.** Near it is as gentle as before. Groups do the same, and the small map
  has the tints, too.

**Also better:**

- **What you type in a note lands in the note.** A `-`, `=` or `0` zoomed the grid instead and was lost, and on a German keyboard `ß`
  and `´` did too. `⌘/Ctrl` with `-`, `=` and `0` still zooms the grid while you write. Thanks to
  [@forresto](https://github.com/forresto) for the report.
- **A grid with hundreds of cards no longer stands still when many are moved at once.** With 300 agents that took up to 0.4 seconds
  each time, and three times as long on a slow phone.
- An uplink goes along when an operator moves its card while you move another one. It stayed where the card had been until you let
  go of yours.
- A new card comes in its place. Far from the middle of the grid it flew in from the side.
- On a phone, going back closes a sheet also after a question was open over it, as in Daemons or Settings. It stayed open, and going
  back once more could lead out of the grid.

## [0.19.0]

**Zoom out, and every card still has something to tell you.** On your phone and on your desk a card uses the room it has, nothing
on it gets smaller as you come nearer, and what waits for you catches your eye first.

- **A note from afar is still your page:** its headings, paragraphs, lists and ticks, with room to breathe and the first sentence a
  little brighter. Where there is more, it fades out. **A group of notes is a stack**, and says what lies in it, a line for each.
  On a phone, tap a note and you are in it.
- **An agent** shows how its answer begins, its plan while it works and the last it said, or what it asks you. **A cell** shows who
  is in it, and what each of them does.
- **Answer right on the card.** On a desk, what an agent asks has its answers there, wherever they have room: pick one, then
  **Send**.
- **Press a card to work in it**, from half size on. It shows its conversation, and you write in it without zooming in. All others
  stay easy to read until you are near enough for theirs.
- **A thick edge means there is something for you:** somebody needs you or failed, or there is a new answer. Who simply works has a
  thin one.

**Also better:**

- An agent that asks by Pi's own way says "Needs you" until you've answered, and its question is always on its card. On a desk, what
  you began to answer stays as you zoom out.
- Names have as many lines as fit, and are never broken within a word.
- Names and searches can be written in Japanese, Chinese and Korean: the Enter that takes a word there no longer keeps half a name.
- With 300 agents, zooming in from afar in a large window stops for about 60 ms in Safari's engine. Before, it was 330 to 590.
- In Safari inside Radius's page, a note's "Done" no longer hides under the keyboard.

## [0.18.1]

**Swiping on a phone, made right.**

- **A swipe takes you one card further, also when your finger rests on the way.** Past the middle the page jumped away under it,
  and as you went on you came to the card after the next.
- **On an Android phone, swipe on from a conversation you just wrote in.** In Chrome that swipe did nothing where it began on the
  conversation.
- **A text with very many spaces in a row no longer holds up the grid.** With a thousand of them at the start of a line, as in a
  pasted page or a log, it took half a second each time such a text was shown in short, and with more of them far longer.

## [0.18.0]

**Your whole grid now travels with you - reshaped for mobile.** Swipe from one agent to the next, answer what they ask on the
way, and stay focused. The grid is a map on your phone, and a card is a place you step into: one finger moves the map, two zoom
it, and a tap opens a card over the whole screen.

- **Swipe** to the side for the next card. The phone's own way back leads to the map. What you began to write to somebody stays
  with them.
- **3 for you** at the foot goes to those who need you, one after the other. What an agent asks has answers as wide as the
  screen.
- **Hold a card** to move it, or let go for what you can do with it. Laid on another card it goes into that: two notes become
  one card, an agent joins a cell. Near the edge the map goes along. **Undo** takes it back.
- **Everything else comes up from below**, as wide as the screen: new agents, notes and cells, who is here, the sectors,
  settings, merging. What a sheet is there for stands at its foot, in reach of a thumb, above the keyboard.
- **It wears the theme you chose**, in every sheet, note and hint. The first time, a few hints show you the gestures.

Two things to know: on a phone, what you typed into a widget and haven't sent is gone once you go back to the map or two cards
further. And half an answer to a question an agent asks by Pi's own way is gone once you zoom far out, on a desk, too. A later
version keeps both.

You open it as you open Pi on your phone. [On a phone](https://www.kurowire.com/docs/phone) has all of it.

**Smooth with 300 agents.** In case you're crazy. For those who like numbers: what the page has to do for one picture, with 300
agents at rest, in Safari's engine on a Mac. To be smooth it has to stay under 17 ms:

| | 0.17.1 | 0.18.0 |
| --- | ---: | ---: |
| A phone's size, moving far out | 26 ms | 2 ms |
| A phone's size, zooming far out | 91 ms | 2 ms |
| A large window, moving near the cards | 616 ms | 8 ms |
| A large window, zooming from afar | 159 ms | 15 ms |

- **Looking at the grid no longer starts anybody.** With 15 agents at rest, opening it started all 15, with 2 GB of memory. Now
  it starts none. A card has the end of its conversation as text, and the agent wakes when you write to it, open something in it
  or ask for what was said before.
- **Read many agents at work at once.** Each card near enough to be read gets what is new once a second. Press what it says and
  the conversation itself comes, word by word: three at a time, on a phone one.
- **From afar** a card is its face, how it does and its name, in letters you can read. Furthest out it is a colour: who needs you
  and who failed is bright, a new answer and one at work only faint, so among hundreds you see at once where to go.
- **A grid that is long in use opens with less to load.** The words of a task come as you press it in the activity (**I**), and
  all of them do: a long one was cut off there.

**Also better:**

- **Group notes with your finger, wherever you hold them.** On a touch screen a note you could read only lifted by its head.
- On a tablet, a finger on a card with nothing to scroll moves the grid, as it does elsewhere.
- What an agent asks by Pi's own way, for a right it needs, is on its card also while it sleeps.
- A daemon can be switched off right after **Run now**.
- "Ready" has a dot. The empty ring was easy to take for one that runs.
- Once after this update, each agent is still started when you first look at it from near, to read what it said last.

## [0.17.1]

**A card in sight never stands empty.** On a busy machine a card could be there with its head and no conversation, until you
scrolled it away and back. The browser then tells late, and several things at once, and the oldest of them was taken for true.

## [0.17.0]

**What you move sticks to your hand.** Dragging, panning and zooming are fast now, above all in Pi's Mac app, in Safari and on
the iPhone. Measured on a grid with 20 agents, two of them at work, in pictures a second:

| | Before | Now |
| --- | --- | --- |
| Drag a card or a group, Chrome and Edge | 9 | 54 |
| Drag a card or a group, Mac app and Safari | 41 to 49 | 49 to 60 |
| Move the grid near the cards, iPhone | 0 to 1 | 33 to 37 |
| Move the grid from afar, iPhone | 23 | 57 |
| Zoom near the cards, iPhone | 5 | 39 |

- **Selecting a card is instant** in the Mac app and Safari. With a long conversation in it, that took an eighth of a second,
  and so did every change of what its agent does.
- While something is carried, only its own uplinks go along with it, straight. They find their way around the cards again once
  you let go. Ten cards at once still go at 20 to 25.
- Grab a card, a cell or a group anywhere on its head, by its name or a tag too. A short press there does what it did.

**The grid by touch.** On a phone or a tablet, one finger moves the grid, and it glides on as a map does. It never drags a card
away by accident: hold a card for a moment to lift it, then move it. Hold it and let go, and you have its menu. Hold an empty
place to select with a frame. Text in a card scrolls as it should, and everything to press is as large as a finger.

**Zoom with two fingers**, on a screen and on a trackpad, in Pi's Mac app and in Safari too. On a screen two fingers move and
zoom at once, over cards as well. What the first finger had begun is dropped as the second comes down.

**A swipe keeps moving the grid.** It no longer stops as a card comes under the pointer, and it moves the grid from a card too,
where nothing scrolls that way. Text that scrolls in a card still does. In Chrome and Edge, a swipe that begins on a widget
stays the widget's. Thanks to @dylankilkenny.

**Notes on one card.** Lay a note over another, let go, and they are a group: the list on the left, the open one on the right.
Drag one out of the list and it stands on its own again. Or select some and press ⌘G, use the menu, or do it all by keys. A
group has one uplink and one "Visible to". What you drop onto decides who sees it, and the message says who sees more by it,
with Undo.

- **Tints.** Right-click a note, several or a group for a row of eight. Each theme has its own, light or dark, so they always
  fit.
- **Export…** writes a note as a Markdown file, or a group as a folder of them, where you choose. Nothing is replaced unasked.
- **Whoever writes goes on writing** while others group the note, move it or take it off.
- A note or a group can move to another sector: drag it onto the sector's row. Operators can do all of this too, with
  `group_notes`, `ungroup_notes`, `change_note` and `add_note`.

**See what an agent means to do, and how far it is.** With work of several steps, an agent now says its plan as it begins and
ticks the steps as it gets on. It stands under the head of its card: the step it is at, a bar and "3 of 7". Press it for all
the steps.

- **It says no more than the agent did.** When the agent stops before the end or begins something else, the plan turns grey and
  says how long ago it was. Done, it goes by itself.
- **In short elsewhere:** a bar on collapsed cards, from afar, in a cell's rows and on the sector. Point at it for the steps.
- **"Answered", not "Done"**, stands on an agent that answered while its plan isn't through.

**Press a path in an agent's answer, and the file opens.** On a card or in a cell nothing happened there until now. Now it comes
over the grid, as large as there is room, as Pi shows it: text, code and Markdown, a folder you can go on from, a picture in
full size.

- **The line of steps above an answer** opens too: what the agent did, with every change it made. So do its terminals, and what
  a question says to look at first.
- **Escape, the cross or a press beside it** closes it, and the grid is as you left it, with what you had begun to write.

**The sectors are cards, and say more in less room.** What needs you comes first, and what runs in the background has a line of
its own.

- **Merged** is a state of its own: a tick, when that was, and the card steps back. It is read from git, so it also holds for a
  merge by hand or as a single commit.
- **The bar is true.** Agents count their steps and no longer guess a percentage. If nobody counts, Kurowire counts the tasks
  given there.
- **Git in signs you can ask:** an arrow up for commits to merge, an arrow down for those you are behind, a pencil for files not
  committed. A sector has an icon of its own, a field with one part filled.

**In a cell nothing overlaps any more.** Each row has one time, that of its task, and the name stays whole the longest. Nothing
moves when you point at a row.

**Also better:**

- Short lines show words, not Markdown signs, in the activity, on cards, in cells, sectors and tooltips. Thanks to @rcarmo.
- The bars at the top never cover each other, at any width, and the page of an empty sector keeps clear of them.
- The question before a merge names the notes that go with the sector.
- **Take 2 notes off the grid…** means all that are selected.
- Undo no longer says it took something back that isn't on the grid any more.
- An agent that asks to be told when something ends is no longer woken by an earlier one of the same name.
- A long name stays inside its box in a protocol's small picture.
- Fixed: a question that came up over the settings could stop the page for half a second.

Kurowire needs nothing but Pi Roam, and that is a rule now: see
[CONSTITUTION.md](https://github.com/pasevin/kurowire/blob/main/CONSTITUTION.md).

## [0.16.1]

**Put the sessions you have on the grid, all at once.** In **Add something already here…** you can tick several sessions, or
all that are found, and put them on together. They stand side by side, keep what was said in them, and stay at rest. What
changes is said once for all of them, whoever can't come is named with the reason, and one Undo takes all of them off again.

**Agents know what to say about your other sessions.** An agent can't read them. Asked about one, it now tells you how to
bring it onto the grid, where an operator can ask it what was done.

The documentation has a new part for that: [You have sessions already](https://www.kurowire.com/docs/first-grid).

## [0.16.0]

**Whatever runs can be seen, as it runs.** An agent that starts two hours of tests and ends its turn is at rest, its work
isn't. The run now stands on its card with its name, a clock and the last line it wrote: open, collapsed, from afar, in a cell
and in the list of sectors. The top right counts it, and Pi's sidebar has a mark. Nobody has to report it.

- **Press it** for the whole command, its folder and what it wrote. Stop it there, after a question. Leave a server that stays
  on out of the count.
- **Whatever ends an agent's work names what still runs**, and can end it too: Stop, Remove, Close sector, Merge and the kill
  switch. The kill switch is there while only such runs go on.
- **An agent** can name what it left running, say how far it is, and be told when it ends.
- **A card says what its agent does this minute**, and how long a step has taken once that is over a minute. One that hangs is
  seen.

**Themes.** Neon has company. **Settings → Look** shows each on a small piece of grid: pick one, and you see it at once.

- **Deep Field**: quiet greys and one violet blue, light or dark as Pi is, or held at one.
- **Flight Plan**: a chart on warm paper, with work drawn in magenta.
- **A theme is in all of Pi now**, with its sidebar, inbox, sessions and settings. If you had Neon on and never said where it
  goes, it is in all of Pi too. **Only the grid** keeps a theme to the grid. What you chose before stays.
- **⇧N** goes between Pi's own look and the theme you had last. A theme is only for you, on this device.

**Icons, and fewer words.** Each section of the settings has an icon, and the same action has the same one everywhere. What
repeats on every card is an icon alone, and says its name as you point at it. Main actions and questions keep their words.
Commands no longer begin with "Kurowire:"; Pi's command menu still finds them all by that word.

**Documentation**, with a page for each thing: every key, setting, tool, limit and theme, and how each part uses Pi. It is at
[www.kurowire.com/docs](https://www.kurowire.com/docs/) and in the plugin's `docs` folder. Each page is there as Markdown too,
for your agents.

## [0.15.0]

**Agents ask you, and one press answers.** An agent with a decision that is yours puts a form on its card: choices, a light
bulb at the one it would take, or your own words. Answer all of it, some of it, or take the rest as suggested. The same
questions stand in Pi's Inbox, on a phone too. The card turns amber and says **Needs you**, and what you began to fill in is
still there after a reload. An agent takes a question back once you have said it in the chat.

**All settings are in one window**, behind the gear at the top right: this grid and its guardrails, roles, protocols, the
system prompt, and the look.

- **Roles and protocols are yours.** Make them, rename them, use them in one project or in all. The ones that come with
  Kurowire are only examples, folded below your own: change or delete them, one by one or all at once, and no update brings
  them back. Mark the role that new agents start with.
- **System prompt.** Read what Kurowire tells its agents, and add a part of your own for every agent on the grid.
- **Neon for all of Pi**, if you like: sidebar, Inbox and settings too. Neon itself is easier on the eyes now.

**Operators do on the grid what you can.** They see every task, uplink, cell, note and daemon. Ask one to "put Ann right of
Bob", "tidy up this sector" or "show me the reviewers"; what it arranged is yours to undo. It can stop an agent, but only one
it spawned or that is on work it gave, and never at something you asked for.

**Nothing ends or leaves without a question.** Removing agents, notes and cells, taking a task back, stopping, deleting: each
says first what goes, what stays and whether Undo brings it back. The keys start on Cancel.

**Answers come back at once**, and are the right ones. An agent with several tasks gets them one at a time, so each has an
answer of its own. If an agent is stopped or its run fails, whoever waits for it is told.

**The list of sectors tells you what goes on**: who works on what, who waits for whom, and who needs you. "Ready to review"
goes once work begins again. A sector shows its agents whenever you come to it.

**A session you have goes on a grid in one step**: right-click it in Pi's sidebar, **Put on a grid…**. It works in its
sector's folder from then on, and where it did before once it is off again.

**Notes** that agents add are as large as their text, and grow with it until you size them. **Delete note…** deletes the
document too; operators can do that if you ask them.

- Agents on a busy grid use far fewer tokens: only what changed is sent to them again.
- What you type right after pressing a message box goes into the box. Until now those keys could reach the grid, and
  Select all with Backspace could take agents off it.
- Two cells, or a cell and an agent, can no longer have the same name, so a task reaches the one you mean.
- "+3" below a card opens. Buttons in a cell no longer cover its notes, and those of a dialog stay in view.
- **Undo** beside a message takes back what that message says. A protocol put on the grid can be undone too.
- A grid can no longer be made inside a session, where no agent could ever be on it. A grid can be deleted in its settings.
- A daemon's turn that was missed while Pi was off is shown as missed.
- Roles you saved are kept in another place from now on: an earlier version won't find them.

## [0.14.1]

- The enlarged card and the words on an uplink fade in again. One commit is "1 commit", no longer "1 commits".
- An answer that is on your screen no longer stays marked as new.
- For plugins that build on Kurowire: what its data looks like is in `kurowire/shapes`. `kurowire/contract` keeps the two kinds.

## [0.14.0]

- **Every agent has a face now: Kuro**, the character 黒 with its eyes open. It shows how the agent does. It looks down at
  work, looks aside while it waits for another agent, opens its eyes wide and hops when it needs you, smiles when it has an
  answer you haven't seen, and sleeps when it is done. It is on cards, in cells, zoomed out, in the finder and, as an icon,
  in Pi's sidebar.
- **Whose model an agent runs on** stands beside its name now: the mark of Anthropic, OpenAI, Google or whoever makes it.
  From afar a model's name is there whole or not at all, which leaves the role more room.
- Kuro waits on an empty grid, too. It looks at your pointer and at what you write, and falls asleep when nobody comes.
- Fixed: in a small window or on a phone, the field for your goal on an empty grid was out of reach. The list of sectors
  starts folded there, so the grid has room.

## [0.13.0]

- **Global notes are yours to edit.** What stands in one holds in every project, so agents read it and can't change it. Any
  tool that would is refused, also in a subagent and in a session that is on no grid.
- The new guardrail **Agents may edit global notes**, in a grid's settings, lets the agents of that grid do it. It is off
  at first, on the grids you have too.
- A note's tag and the Add note dialog say who may edit a global note.

## [0.12.0]

Kurowire's parts are tools, and it no longer tells you or your agents how to use them.

- **Agents are told what they can do, not how to work.** That comes from their role, their brief and you. The standing
  orders Kurowire added are gone, such as "work out whom it needs", "commit as you go" and "say where you stand".
- **Operator is an ability, not a job.** An operator can spawn agents and arrange the grid. The built-in role by that name
  has no brief now. For an agent that hands out work and brings the answers together, there is the new role **Lead**.
  Agents already on your grids keep the brief they have.
- **A note says who sees it:** every agent on every grid, in any project (Global), every agent on its grid (Grid), or the
  agents with an uplink to it, and operators (Linked). A tag beside its name says which, and a press on that changes it.
  A new note is for its whole grid. The ones you have stay with the agents they are linked to until you say otherwise.
- A global note lives in Pi's own Global place. Every grid can show it: **Add note** lists them. Making a note global is
  yours alone. Operators can choose between Grid and Linked, with `add_note` and `change_note`.
- **Eight protocols instead of four, as examples.** New: Two attempts (the same task in two git worktrees), Second opinions
  (three answers to one question, compared), Writers' room (a cell around one draft) and Night watch (one agent that wakes
  itself up). Protocols you saved come first, on the start page too.
- An empty grid asks what you want to do, and shows another idea each time.
- The New sector dialog is shorter: protocols are pictures with a name, and the one you pick says what it is for.
- The dialogs, the settings and the guide say what each part does and give examples, no rules.
- Deleting a grid while Kurowire was reading one of its sectors from git could take Pi's server down. In a large
  repository that takes a second or more. It no longer does.
- A note's card has the name its document has in Pi, also after you rename it there.
- What you add from the project ("Add something already here") goes to a free spot. It landed on what stood in the middle.

## [0.11.0]

- The plugin is `pasevin.kurowire` now. It was `ghost.kurowire`. Your grids come over by themselves at the first start,
  with their agents, tasks, messages, notes and sectors, and so do saved roles and protocols. A grid's address is new.
- In scripts, the grid's tools are under `pasevin__kurowire__grid`.
- An agent that waits for others isn't taken for done. With many at work at once, its "Waiting for the review." could go
  back as the answer to its task.
- When an agent fails on what it was waiting for, whoever asked is told so. They got its earlier words instead.
- Tasks given out together never share an id. When ten went out at once, one was lost in about 1 of 30 cases: nobody got
  its answer.
- What you write in a note stays where you write it when an agent arrives. What you typed in that moment could land at the
  note's start, with the caret left there. In Pi's Mac app nearly every agent did it.
- MIT license.

## [0.10.1]

- Writing in a note goes on while agents arrive. Each new agent's card took the caret away, and what you typed was lost
  or taken for the grid's keys.
- Pi's command menu (⌘K) lists Kurowire's commands again. Its search field counted as writing on the grid, which turns
  them off.
- Pressing a card's head leaves the keys to the grid. While its conversation was still loading, the message box took them.
- After finding an agent by name, the next key goes to nobody else. A card beside it that was still loading took the caret:
  what you typed then was in another agent's message box.
- "Take out of its cell" in an agent's menu can be undone, as dragging it out could.
- An agent opened in a cell at the edge of the window is shown whole: the view moves along.
- `.agents/skills/verify-kurowire`: a skill for agents who work on Kurowire, that drives all of it and counts what ran.

## [0.10.0]

- An empty grid asks for a goal. An operator takes it, builds the crew and stays in view with it while it grows. The
  protocols are there below, and a single agent.
- Guardrails, in the grid's settings: whether operators spawn agents and how many there may be, whether they merge,
  whether agents push and open pull requests, and how many messages an hour. Operators are told what holds and what is
  yours. Nothing changes on a grid until you change it.
- An operator can save its crew as a protocol when you ask it to, and offers to when one has done well.
- Agents an operator spawns gather around it, three to a side, on lower cards that all fit in one look. They stood in one column.
- The sector you are in has an even tint in neon, without a line at its left; the activity has dots in place of lines.

## [0.9.2]

- Writing to a cell or to several agents closes its dialog at once. It waited until every session had woken up.
- A cell shows what was asked of it, not the line that tells the agent it answers for the whole cell.

## [0.9.1]

- A press anywhere in a card's message box puts the caret there. Since its last row holds the model and the cost, more than
  half of the box took no press.
- The box keeps its card's tint while it is pointed at and written in.
- A new sector asks who works there with each crew drawn and in plain words, instead of a list of names. Its branch is one
  line, opened to be changed.

## [0.9.0]

- Agents have names of their own from the start (Nova, Kaito, Iris…), not their role's, which stands beside it. So have
  those of the protocols that come with Kurowire, and operators are told to name who they spawn the same way.
- An agent named anew is so everywhere: its card, its session, and in the briefs of others that name it. An agent on no
  grid may do it too when asked, with `rename`.
- The line under a sector's status shows how far its work is, with the percentage beside it, and only while it goes on.

## [0.8.0]

- An operator's card is teal, not red, which read as an error; in neon it is magenta. The field one writes in has the tint
  too, and so have its role and its icon in Pi's sidebar. Notes there are amber, as on the grid.
- Every card says its agent's role in a tag under the name, and always there: open, collapsed, from afar and in a cell.
- Pi's own theme is calm: an uplink with work on it only moves, slowly, and nothing glows or breathes. Neon keeps all of
  that, and shines more.
- Pointing at the button that folds a crew away lights up the ways to its agents in other sectors as well. Folded, each is
  a small round mark in its sector's colour; a press on one still goes there.

## [0.7.1]

- An operator's card is on red paper, so it stands out among those it leads.
- An uplink with work on it pulses with light in every theme, not only in neon, and stays wide enough to be seen from
  afar. All of them move on one beat, at a quarter of what they cost to draw before.
- Zoomed out, a cell shows its name, how it does and its agents; no more of its rows come through.
- Zoomed out, agents keep their colour: they took the notes' tint. In neon a running card has its bright edge there too.

## [0.7.0]

- A cell is a card of its own now, not a frame around cards: agents who work as one, a row for each with whose model it is,
  what it was asked for, how it does and for how long, on a line that sparks when two of them talk. It says how all of it
  does, what it cost and which notes it reads, and is as large as who is in it: no gaps. A press on a row opens that
  agent's conversation beside the rows. Cells there were become such cards, where their frames stood.
- A cell has a goal its agents are told, an operator who leads it, and notes all of it reads and edits, given when it is
  made or later, by you or by the operator. Give it a task and one of it answers for all; they talk to each other when it
  helps. Nobody in a cell spawns agents.
- Pointing at the button that folds an operator's crew away lights up the cards and uplinks that would go.
- Notes have a tint of their own and the page's sans-serif letters. The grey strip over a note is gone; **Edit** floats at
  its corner while you point at it.
- What a card runs on, its context and its cost show in the composer's last row, only while you point at the card or write
  in it.
- Sectors say what they are: git worktrees, with what that gives and when to want one, in **New sector**, the list, the
  settings and the README.
- Keys no longer stick out of the menus. An agent's status stands in the middle of its card's head.
- A redo pressed right after an undo waits for it.

## [0.6.0]

- Collapsed cards show the job, not the messages: whose model it is, the agent's name, how it does in one word (Ready,
  Running, Waiting, Needs you, Failed, Stopped, Done), what it was asked for with the tools it uses for it, what it cost
  and how long it took. Nothing it says is on them, or kept for them. Zoomed out, every card shows the same.
- An operator's card counts the agents it leads; a press folds them away behind it, with a mark while one runs, failed or
  needs you.
- How long a job runs counts from when it was asked for, over a reload too.
- Open cards have the same head. A link leaves the agent that leads with a small ring, and a task's name is on a link
  only where the card it goes to shows its conversation.

## [0.5.0]

- Cards collapse: to a small card that says live what its agent does, what it answered last, its model, how full its
  context is and what it cost. One by the button on its head, those selected with **C**, a cell from its menu, every
  agent, new ones too, with **⇧C**, the button by the zoom or Grid settings. For you, on your device.
- Zoomed out, cards say the same in letters that can be read, sized to the card.
- A large grid is smooth: conversations load where they can be read, one a frame, never while you move about. With 30
  agents, zooming out no longer stops the page for two seconds. Collapsed, an idle agent's session may sleep.
- A cell stays when nobody is in it, until it is dissolved: drop agents in it, spawn them there, move it. **New cell** on
  a right click makes an empty one.
- In Pi's sidebar a press on an agent shows its card on the grid; its session opens from its menu. Every sector and cell
  has a line of its own, with who is in it and a **+** for a new agent there; notes stand under Notes; agents have an
  icon. A press on a sector or a cell shows it on the grid.
- Cards that open or load no longer take the caret from where you are.

## [0.4.0]

- In Pi's sidebar each grid is a folder: its agents and notes open below it, a cell's or a sector's under its name, and
  the project's list keeps to its grids and to who is on none. Folded, a grid shows how many agents are on it and a mark
  when one works, failed or answered. Folds are kept on each device. Projects without a grid look as before.
- An agent's menu in the sidebar has "Show on its grid".

## [0.3.0]

- Pi's own controls in a card work: the model and the effort, figures, menus. Their presses no longer reach the grid.
- A double click counts only when both presses were on the same thing: on a card's head it opens it large, on a cell's
  name it renames it.
- Moving an agent to a sector where another stands no longer stops the Pi.
- The grid's keys leave you alone while you write, in a note's editor too, Undo and Select all included.
- Enter writes to the selected agent from however far away; merging and closing look at git again as they open.
- Operators choose the model and effort of the agents they spawn, and change them later. Protocols keep them.
- An agent outside a grid may start one with a crew it describes: agents, cells, notes, uplinks, models.

## [0.2.0]

- The name is Kurowire, with words of its own: grids, sectors, operators, uplinks, tasks, cells, protocols, daemons.
- An optional neon theme (⇧N): a dark grid with uplinks that glow, for each person on their device.
- An agent refused on a frozen grid is no longer told it will hear when the grid goes on: the person tells it.

## [0.1.0]

- Live agent cards on a grid, uplinks, tasks whose answers come back by themselves, sectors on git worktrees, cells,
  notes, protocols, daemons.
