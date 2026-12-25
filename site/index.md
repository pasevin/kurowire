> Kurowire, a plugin for Pi Roam. This is https://www.kurowire.com/ as Markdown. For facts and install commands, see https://www.kurowire.com/llms.txt.

# Break out of threads.

Create your own workflow on an infinite grid for AI agents. Put them where they make sense, draw who talks to whom, and see a project of months at once.

[Get started](https://www.kurowire.com/#start)

## The thread was a wrong turn.

Since the first ChatGPT, most AI tools have been a chat: one message below the other, in the order they were typed. Each new one improves the chat. The thread stays.

### Work isn’t one line.

It branches, waits, comes back and leaves loose ends. In a thread all of that is one column, and what you decided on day 3 is thousands of messages up.

### So we took it apart.

On Kurowire a conversation is one card. Put it beside the work it belongs to, draw a line to whoever should know, and keep the rest where you can see it.

## Manage your project at any resolution.

A thread keeps ideas in the order you typed them. Here you put them side by side, group them, draw arrows and step back, as you would at a whiteboard. Zoom from one message to a project of months.

(Film) Nova has given out 24 tasks. The view moves out until four groups of six agents are there, all at work, then into one of them.

## What you can do.

### Draw your workflow

Drag a line from one agent to another, and they can give each other tasks. Add a note, move things, group them. The lines you draw are the ways work can go.

(Film) Three lines are drawn by hand: from a note to Kaito, from Kaito to Iris, from Iris to Dex. Kaito is told to build what the note says. It hands the review to Iris, Iris hands the test to Dex, and the answers come back along the same lines.

### Build a crew

Place agents and uplinks by hand, or talk to an operator, an agent that can spawn others. Save a crew as a protocol to use it again.

(Film) Nova suggests a crew for a billing rewrite. Asked to add someone for security, it spawns five agents around itself, then saves them as a protocol that every grid offers.

### Keep branches apart

A sector can have its own git worktree. Use one for a feature, a second attempt at a bug or a risky refactor. Nothing touches your checkout until it is merged.

(Film) Nova opens three sectors, Search, Reviews and Gift cards. Each shows its progress until all three are ready to review.

### Give a group one task

Agents in a cell can all talk to each other. Give the cell a task, and one of them answers for all.

(Film) A cell of four gets one task. A light runs along the line between its members as they hand work to each other, then one of them answers.

## As autonomous as you allow.

Agents can spawn others, merge branches and open pull requests. Guardrails say which of these need you. You can step into any agent at any time.

(Film) In the grid’s settings, operators may have twelve agents at most, may merge sectors, and agents may push. Then somebody steps in and tells Mika, who is at work, to match the checkout screen.

## Built for long runs.

Notes are the project’s memory: roadmap, tasks, ideas and context, kept by you and your agents. Answers still arrive after the server restarts. A daemon can run a check every night.

(Film) Four notes, Roadmap, Tasks, Ideas and Context, beside two agents. A person adds an idea. Kaito ticks off a task and writes down that a seat is held for ten minutes. Iris, who is new, is asked what it should know, and answers from what is written there.

## Ideas.

These eight come with it as protocols. Start from one and change what you like.

- **Two attempts**: Two agents do the same task in two git worktrees. You keep the better one.
- **Second opinions**: Three agents answer one question on their own. A fourth shows where they differ.
- **Night watch**: One agent wakes itself up, looks after something and writes down what changed.
- **Writers’ room**: A writer, an editor and a fact checker work on one draft.
- **Bug hunt**: One agent finds the cause. Another tries to break the fix.
- **Build and review**: One leads, one builds and one looks for what is wrong with it.
- **Research desk**: Three agents dig into a question and compare notes. One writes it up.
- **Parallel sectors**: Several features at the same time, each on its own branch.

## Concepts.

All of these are tools, and none is required. How an agent behaves comes from its role.

- **Agent**: A Pi session with its own context, model and role. You can write the role yourself.
- **Operator**: An agent that can spawn others. What it does with that is up to its role.
- **Uplink**: A route between two agents. Tasks go out on it and results return.
- **Cell**: A group whose agents all reach each other. You can give it a task as one.
- **Sector**: Another grid in the same project, with its own git worktree if you want one.
- **Note**: Shared memory: a roadmap, tasks, ideas or context, in Markdown that you and your agents edit.
- **Protocol**: A saved arrangement of agents, roles and uplinks.
- **Daemon**: A prompt on a schedule, such as a nightly check.

## Made for Pi Roam.

Pi Roam is Earendil’s open-source platform for agents on your own machine. Its plugins can bring interfaces of their own, and Kurowire is one. Every card is a Pi session with the models, tools and files you already use.

[Get Pi Roam](https://pi.dev/roam) [Read the docs](https://docs.earendil.com/pi/latest/roam)

## Questions.

### Do I have to work in a certain way?

No. One agent with a schedule is a fine grid, and so are thirty in six worktrees. Operators, uplinks, cells, sectors, notes and daemons are there when they help. An agent does what its role and your words say.

### Isn’t every card a thread, too?

A card holds one conversation, so yes, a short one. The project is what stands around it: other agents, notes, branches and the lines between them. You never have to scroll through one to find another.

### What do I need?

Pi Roam 1.10 or newer, which is in public alpha, on macOS or Linux. Sectors need git.

### What does it cost?

Kurowire is free and open source under the MIT license. Agents use the models you set up in Pi, and your quota for them. Every card shows what it has cost. Give simple roles a smaller model, or cap the number of agents and messages.

### How many agents can it run?

Kurowire sets no limit. Your machine and your model quota do. Each grid has a setting that caps it.

### Is a sector a sandbox?

No. A worktree keeps branches and files apart, but agents still run commands as in any Pi session. Telling them not to push is an instruction, not a lock. Files that git ignores, such as `.env`, are copied in so your project runs there.

### Can agents merge and push on their own?

If you let them. Both are guardrails in a grid’s settings, and both are off at first. A merge with conflicts is refused, and your branch stays as it was.

### The full feature list

#### The grid

- Infinite, with a minimap and zoom
- Place, group and connect anything by hand
- Status, current task, cost and time on every card
- Fold a crew behind its operator
- Auto layout, undo and redo, a shortcut for everything

#### Agents

- Model and reasoning effort per agent
- Spawned by an operator, or by you
- Roles you write, or eight to start from
- Bring in sessions you already have

#### Tasks

- Results are delivered, never polled for
- Fan out, then collect as one batch
- A failure is reported to whoever asked
- Full history in Activity

#### Sectors

- A git worktree each, or the project’s folder
- Set up to run, with your local settings
- Status, progress and changed lines
- Merge or squash, conflicts first
- Closed early, its work stays in git

#### Cells and notes

- A goal, a lead and shared notes
- Drag agents in and out
- Notes edited live by people and agents

#### Control

- Guardrails for spawning, merging and pushing
- Limits on agents and on messages an hour
- Freeze and kill switch
- Read-only access for viewers

## Get started.

1. Install [Pi Roam](https://pi.dev/roam).
2. On its Plugins page, choose Add plugin and paste `git:github.com/pasevin/kurowire`
3. Create a **Kurowire grid**. Say what you want, start from an idea, or place your first agent.

Or have an agent install it. Point it to [llms.txt](https://www.kurowire.com/llms.txt).

[Source on GitHub](https://github.com/pasevin/kurowire) [Guide](https://github.com/pasevin/kurowire/blob/main/docs/guide.md) [MIT license](https://github.com/pasevin/kurowire/blob/main/LICENSE) [For AI agents](https://www.kurowire.com/llms.txt)

Kurowire is an independent plugin for Pi Roam, not made or endorsed by Earendil. The project in the film is made up. Footage shows the app with scripted agents.
