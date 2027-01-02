# Sectors (git worktrees)

A sector is another grid in the project, with a git worktree and a branch of its own or in the project's folder: opened, worked in, merged back and closed without losing anything.

## Sub-features

- `sector-open` new branch, shared folder, with a protocol, from a commit.
- `sector-go` between them, the list folded.
- `sector-move` agents to another.
- `sector-merge` as commits or one, conflicts refused.
- `sector-close` with a recovery ref.
- `sector-story` what goes on in each, from what its agents do: who works and on what, and what was reported last.
- `sector-steps` how far it is, counted by an agent or from the tasks given there.
- `sector-git` its branch in signs, and merged, however that was done.

## How to get to it (user POV)

- `open-sector` (`T`), "New sector" in the list at the left, the + when it is folded.
- `next-sector` (`]`), `previous-sector` (`[`), a press on a row.
- A row's ⋯, but Core's: Rename, Merge (with a branch of its own), Close. A double click on a row names it anew.
- "Merge…" in the bar at the top, while there is something to merge or to commit; "Commit them" in its dialog.
- A card's menu "Move to", or drop it on a row.
- Agents: `open_sector`, `change_sector`, `inspect`, `commit`, `merge_sector`, `close_sector`, `move_agent`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Open.** Run `verify prove "opens a sector by hand, renames it, and moves an agent there by dropping it on it"`. Run `verify prove "opens a sector on a branch of its own, works there, and merges it"`. Run `verify prove "opens one that shares the project's folder"`. Run `verify prove "opens one with a protocol on it"`. Run `verify prove "opens one from the folded list, on a branch and from a commit one names"`. Run `verify prove "leaves the next window open, though one went out of the first while its sector was still being made"`. `git worktree list` has it.
- **Another name.** Run `verify prove "takes another name while it is opened, none while it is closed, none another has, and Core keeps its own"`. Run `verify prove "is found by its name before another's branch of that name"`. Run `verify prove "is renamed and merged from its menu, who still works there named"`. A name that is taken is refused with a toast as one is renamed, and the row keeps its own; one that is opened by a taken name gets a number: "Login 2".
- **Its branch.** Run `verify prove "starts a branch from the commit one names, and takes along what isn't committed"`. The worktree has the file.
- **No commit yet.** Run `verify prove "gets an empty first one where a sector is opened, once one says so"`. Git's log has an empty first commit, and nobody made it unasked.
- **The worktree.** Run `verify prove "gives it a worktree beside the project, ready to run, its builds its own"`. Run `verify prove "leaves uncommitted work behind, or brings it"`. Run `verify prove "makes a branch name of any sector name"`. Ignored files such as `.env` are there.
- **Refused.** Run `verify prove "refuses a base or a name that isn't one"`. Run `verify prove "tells of a refusal where it was asked, and changes nothing"`. The dialog stays and says why.
- **Go about.** Run `verify prove "goes through the sectors by the keys, and folds their list"`. The sector shown changes.
- **What goes on.** Run `verify prove "says that work goes on in one that was ready for review, and never again that it is ready, over a reload too"`. Run `verify prove "doesn't flicker between a run and the one that follows on it"`. Run `verify prove "keeps saying what one needs while another works, and names it in the folded list's tooltip"`. Run `verify prove "doesn't say for a moment that one works there who was just moved away"`. A ring and who works while somebody does; "Last:" before what was said earlier, once no answer is new; and the row as high as before.
- **Many.** Run `verify prove "keeps the one that is shown in sight, however many there are, and says a name whole that is cut"`. The one shown is within the list.
- **Its rules.** Run `verify prove "is who works, how many and on what, then who waits, and who needs the person before both"`. Run `verify prove "is the one it was given at rest, whatever it is told meanwhile, and the first of those that waited"`. Run `verify prove "isn't one that waits while it talks with the person"`. Run `verify prove "isn't one that waits for a helper while it does another, and is it once that helper is through"`. Run `verify prove "isn't one it has answered, which stays open while the grid is frozen"`. Run `verify prove "is true while nobody has begun anything since, but for one that says it works"`. Run `verify prove "is no longer ready or done while anybody works, nor ever again once somebody else was at it"`. Run `verify prove "is over for good once who said it said that it goes on"`. Run `verify prove "stands while who said so is at that work, over what its helpers bring back too"`. Run `verify prove "says it is blocked until its author goes on, whoever else begins beside it"`. Run `verify prove "is ready or blocked while its author waits for a helper, and blocked still as it hears from that one"`. Run `verify prove "ends an agent's report as it goes on with something else, not with what its helper brings back"`. Run `verify prove "leaves an agent's report as it was while a subagent of its works, and as that brings back what it found"`. No report comes back that is over.
- **As agents read it.** Run `verify prove "is what somebody last said, by name, and no word on what goes on now"`. "Sill last said review: …". Run `verify prove "keeps an agent's report its own as it is renamed, by a person or by an agent"`. The report has the new name.
- **In the folded list.** Run `verify prove "says in the folded list where somebody has an answer nobody saw"`. A dot on its row.
- **How far it is.** Run `verify prove "shows what one counted, between its turns and over a reload too, until it is through"`. Run `verify prove "is what its agent counted, between two turns and while that waits or asks too"`. Run `verify prove "goes once that is through, its task is answered, or who counted is there no more"`. Run `verify prove "is never a guess: a share alone says nothing"`. Run `verify prove "is else how many of its tasks are answered, from when the first of those still open came"`. Run `verify prove "keeps the count until the work is through, or it is counted anew"`. Run `verify prove "is stored, and a grid from before it opens as it was"`. The bar has as many parts filled as steps are done.
- **Its branch in signs.** Run `verify prove "is three signs, each with a sentence where it is pointed at, and in what the row is called"`. Run `verify prove "is said to who comes by the keys, too"`. Run `verify prove "has its signs in the middle of their digits, all of one size, in each look"`. Look at them enlarged after a change of a font.
- **Merged.** Run `verify prove "isn't where nothing was committed, though it was brought up to date"`. Run `verify prove "isn't where its commits were dropped, or came to nothing"`. Run `verify prove "is by a merge by hand, and since when, until there is more"`. Run `verify prove "is where the project was moved on to it by hand, too"`. Run `verify prove "is after a rebase, by its commits as they are then"`. Run `verify prove "is as one commit made by hand, and stays so as the project goes on, not once that is taken back"`. Run `verify prove "is known of a branch Kurowire merged as one commit, and forgotten with the branch"`. A tick and "Merged into main" on its card, and closing it warns of nothing.
- **Move agents.** Run `verify prove "moves an agent back from its menu, and closes the sector"`. Run `verify prove "moves an agent to another sector, and its work with it"`. Run `verify prove "moves agents where others stand already, each to a spot of its own"`. The session works in the other folder.
- **At work.** Run `verify prove "moves an agent at work only once one says so, by its menu, by a drag and by an undo"`. Run `verify prove "moves one that rests at once, and an undo puts it back in its cell"`. The question names who works and both folders.
- **Its bar.** Run `verify prove "offers a merge in a sector's bar once there is something to, and says what closes with it"`. No button while there is nothing to merge; the dialog's button says "and close" while it closes, and names its agents and notes. Run `verify prove "has its two bars and an empty sector's page clear of each other at every width"`. What stands at the top is never under another, whatever goes on.
- **Merge.** Run `verify prove "is renamed and merged from its menu, who still works there named"`. Run `verify prove "merges as a single commit and keeps the sector when asked"`. Run `verify prove "merges it into the project's branch"`. Run `verify prove "squashes to one commit when asked"`. Run `verify prove "says so when there is nothing to merge"`. Run `verify prove "merges by a press made while the commit before it goes on, once that is through"`. `git log` on the project's branch.
- **Nothing slips.** Run `verify prove "does nothing on an old look at git, and keeps what one presses in its place as the new one comes"`. The buttons are off while git is read, and stand where they stood once it was.
- **No merge.** Run `verify prove "names the files a merge would conflict in, and refuses it"`. Run `verify prove "refuses a conflict, naming the file, and changes nothing"`. Run `verify prove "refuses uncommitted work on either side, and changes nothing"`. Run `verify prove "backs out of a merge an untracked file is in the way of"`. Run `verify prove "reads the names of changed files as they are"`. Both branches are as they were.
- **Close.** Run `verify prove "keeps what wasn't merged under a recovery ref, uncommitted files too"`. `git show-ref` has the recovery ref.
- **Its grid deleted meanwhile.** Run `verify prove "may be deleted while something on it is still being read, and Pi goes on"`. No error in the server: one there ends Pi.
- **What goes wrong.** Run `verify prove "a sector git won't let go of stays, says why, and closes once it can"`. Run `verify prove "a project that is under git no more says so for each sector"`. The sector is still there and says why.
- **Git that takes long.** Run `verify prove "merges for longer than a look may take"`. Run `verify prove "leaves the project as it was where a merge or a commit never ends, and nothing of it running"`. Run `verify prove "leaves no worktree and no branch where one never gets ready"`. Run `verify prove "takes what git couldn't say in time for no answer: work that is there would seem not to be"`. `git status` is empty, no lock is left, and nothing of it runs on.
- **A hook refuses a merge.** Run `verify prove "keeps what somebody staged meanwhile"`. Run `verify prove "keeps it where it is merged as one commit"`. Run `verify prove "keeps what somebody wrote in a file of the merge, and says that it is half there"`. What was staged or written in the project while the hook ran is there as it was.
- **After a reload.** Run `verify prove "is as it was after the page is loaded again"`. The same sector, the same view.

## Gotchas

- Never run this in a repository that matters: every test makes one of its own in the temporary folder.
- A busy button isn't `disabled`: it says `aria-busy`, and a press on it does nothing. `h.click` waits until it is over.
- What is in a worktree is read every few seconds: after a change by hand, wait for `[data-kurowire-merge]`. A row's ⋯ shows only while the row is pointed at.
