---
title: Daemons
description: "Send an agent a prompt by the clock: every so often, on days you pick, or once. Or only when a command finds something."
---

A daemon sends an agent a prompt by the clock. Use one for a nightly check, a morning report or a reminder in two hours.

![The list of daemons: a morning report on weekdays, a check every six hours, a clean-up on Fridays.](media/daemons.webp)

## Start one

1. Open **⋯ → Daemons**, "Daemons of the grid…" in ⌘K, or **Start a daemon** in an agent's menu.
2. Give it a name, the agent and the prompt.
3. Choose when: **On days** at a time, **Every so often** in minutes (at most a week), or **Once**.

An operator can do it too, if you ask it.

## Look first

Most of the time nothing is new, and asking a model to find that out costs as much as if there were. Write a command into **Look
first**, below the prompt. The clock runs it, without a model:

- **It says nothing:** nobody is asked. The list says "looked at 09:15, nothing new".
- **It says something:** the agent gets your prompt, with what the command said below it.
- **It says the same as the last time:** nobody is asked again, until it has said nothing or something else in between.
- **It goes wrong:** nobody is asked, and the list says why, in red. The third time in a row the agent is told once, so that it mends
  the command or tells you.

**A command says how things stand, not what is new.** Finding out what is new is the daemon's part: it compares what the command
says now with what it said before. So let the command change nothing and put nothing away. It may run twice, or at **Try it**, and
nobody would be told of what it took away by then.

**Try it** runs the command once and shows what it said, without asking anybody. A command has to end with exit code 0, also when it
finds nothing. So end it with `|| true` where a tool takes "nothing found" for a mistake, as `grep` does.

### Three to copy

They work on a Mac and on Linux.

A build that ended, where your build writes its result into a file. The time of the file stands before it, so that two builds that
say the same are two:

```sh
[ ! -f build.result ] || { date -r build.result; cat build.result; }
```

A disk that gets full, the one your home folder is on:

```sh
df -P "$HOME" | awk 'NR == 2 && $5 + 0 >= 90 { print "The disk is more than 90% full" }'
```

It doesn't say how full exactly: each percent would be something new to ask about.

New issues on GitHub, with `gh` signed in:

```sh
gh issue list --state open --limit 20 --json number,title --jq '.[] | "#\(.number) \(.title)"'
```

The list stays the same until an issue is opened, closed or renamed, and the agent is asked then.

### Where it runs, and what it may do

- It runs on the machine and in the folder its agent works in, and may do there what that agent may. An agent that works in no folder
  can't look first. It needs macOS or Linux.
- It has 60 seconds. Then it is ended, with everything it started. One that ends in time leaves nothing running either, nor does one
  that Pi's own end interrupts: a look is no way to start a server. One thing escapes that on a Mac: a program of macOS's own, such
  as `sleep` or `perl`, that the command puts into a session of its own (`setsid`, a daemon). It can't be told whose it is then, and
  it runs on.
- **A command that an agent wrote or changed runs only after you pressed Allow** for that very command, in the list of daemons. Your
  yes is for this command, for this agent, in the folder and on the machine it works in. If the daemon goes to another agent, or its
  agent works somewhere else, by a move to another sector for example, you are asked again, and the list says why. Until then it
  counts among what is **for you**, at the top of the grid.
- A command with letters in it that nobody sees is refused, and so are blanks that only look like a space.
- Whoever may have agents work on that machine may write a command, try it and allow it.
- What it says may come from strangers, for example the title of an issue. The agent gets it set apart, line by line, as something to
  read and not as an order, without the letters a person wouldn't see. That is no guarantee: give such an agent no more than it needs.
- The agent gets the first 8,000 characters, and is told if there was more.
- **Freeze** ends a command that is running, and so do the kill switch, switching the daemon off and deleting it.

## Run, pause, delete

In the list, **Run now** sends the prompt at once. A daemon that looks first looks at once, by the same rules, and says what came of
it. The switch pauses a daemon. **Delete…** asks first.

## When it doesn't run

- A daemon runs while Pi does. A turn that was due while Pi was off is missed once it is more than ten minutes late.
- On a frozen grid nothing is sent, and nothing looks.
- A turn is skipped while its agent is busy. Its command isn't run then either, so nothing it finds is lost.
- What a command found reaches its agent, also if Pi ends right after it. If the agent can't be reached, it is tried again. While the
  daemon is paused, it waits. Give the daemon to another agent, and that one gets it.
- The list says what became of the last turn.
- Times are those of the machine Pi's server runs on.

## How it uses Pi

- **From Pi:** the session that gets the prompt, the server that runs all the time, and the machine the command runs on, with its
  rights.
- **Kurowire adds:** the clock, the list, and what comes of a command. The prompt comes under the daemon's name, not under yours.
- **Without Kurowire:** no daemon runs.
