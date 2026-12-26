# Sectors (git worktrees)

A sector is another grid in the project, with a git worktree and a branch of its own or in the project's folder: opened, worked in, merged back and closed without losing anything.

## Sub-features

- `sector-open` new branch, shared folder, with a protocol, from a commit.
- `sector-go` between them, the list folded.
- `sector-move` agents to another.
- `sector-merge` as commits or one, conflicts refused.
- `sector-close` with a recovery ref.

## How to get to it (user POV)

- `open-sector` (`T`), "New sector" in the list at the left, the + when it is folded.
- `next-sector` (`]`), `previous-sector` (`[`), a press on a row.
- A row's ⋯: Rename, Merge, Close. A card's menu "Move to", or drop it on a row.
- Agents: `open_sector`, `inspect`, `commit`, `merge_sector`, `close_sector`, `move_agent`.

## Driving it with verify

Preconditions:

- `verify doctor` is good. Each test opens a Pi of its own with an empty git project, a grid and scripted models.

- **Open.** Run `verify prove "opens a sector by hand, renames it, and moves an agent there by dropping it on it"`. Run `verify prove "opens a sector on a branch of its own, works there, and merges it"`. Run `verify prove "opens one that shares the project's folder"`. Run `verify prove "opens one with a protocol on it"`. Run `verify prove "opens one from the folded list, on a branch and from a commit one names"`. `git worktree list` has it.
- **Its branch.** Run `verify prove "starts a branch from the commit one names, and takes along what isn't committed"`. The worktree has the file.
- **No commit yet.** Run `verify prove "gets an empty first one where a sector is opened, once one says so"`. Git's log has an empty first commit, and nobody made it unasked.
- **The worktree.** Run `verify prove "gives it a worktree beside the project, ready to run, its builds its own"`. Run `verify prove "leaves uncommitted work behind, or brings it"`. Run `verify prove "makes a branch name of any sector name"`. Ignored files such as `.env` are there.
- **Refused.** Run `verify prove "refuses a base or a name that isn't one"`. Run `verify prove "tells of a refusal where it was asked, and changes nothing"`. The dialog stays and says why.
- **Go about.** Run `verify prove "goes through the sectors by the keys, and folds their list"`. The sector shown changes.
- **In the folded list.** Run `verify prove "says in the folded list where somebody has an answer nobody saw"`. A dot on its row.
- **Move agents.** Run `verify prove "moves an agent back from its menu, and closes the sector"`. Run `verify prove "moves an agent to another sector, and its work with it"`. Run `verify prove "moves agents where others stand already, each to a spot of its own"`. The session works in the other folder.
- **Merge.** Run `verify prove "is renamed and merged from its menu, who still works there named"`. Run `verify prove "merges as a single commit and keeps the sector when asked"`. Run `verify prove "merges it into the project's branch"`. Run `verify prove "squashes to one commit when asked"`. Run `verify prove "says so when there is nothing to merge"`. `git log` on the project's branch.
- **No merge.** Run `verify prove "names the files a merge would conflict in, and refuses it"`. Run `verify prove "refuses a conflict, naming the file, and changes nothing"`. Run `verify prove "refuses uncommitted work on either side, and changes nothing"`. Run `verify prove "backs out of a merge an untracked file is in the way of"`. Run `verify prove "reads the names of changed files as they are"`. Both branches are as they were.
- **Close.** Run `verify prove "keeps what wasn't merged under a recovery ref, uncommitted files too"`. `git show-ref` has the recovery ref.
- **Its grid deleted meanwhile.** Run `verify prove "may be deleted while something on it is still being read, and Pi goes on"`. No error in the server: one there ends Pi.
- **What goes wrong.** Run `verify prove "a sector git won't let go of stays, says why, and closes once it can"`. Run `verify prove "a project that is under git no more says so for each sector"`. The sector is still there and says why.
- **After a reload.** Run `verify prove "is as it was after the page is loaded again"`. The same sector, the same view.

## Gotchas

- Never run this in a repository that matters: every test makes one of its own in the temporary folder.
- A merge is offered only once the row was pointed at.
