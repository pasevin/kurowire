> Kurowire, a plugin for Pi Roam. This is https://kurowire.fly.dev/ as Markdown. For facts and install commands, see https://kurowire.fly.dev/llms.txt.

# Run a crew of agents on one grid.

Multi-agent orchestration for projects that run for months. Agents that spawn agents, tasks between them, shared notes, git worktrees, schedules: use the parts you need and arrange them your way.

[Get started](https://kurowire.fly.dev/#start)

## Orchestration you can see.

A large task outgrows one context window. Spread it over as many agents as you like, and see who is working, who waits for whom and what came back.

## What you can do.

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

Answers still arrive after the server restarts. A note can hold what was decided. A daemon can run a check every night.

(Film) Nova is asked why conversion dropped in March. Haru looks at the numbers, Suki reads the tickets, Wren checks the releases, and their finding appears as a shared note.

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
- **Note**: A Markdown document that you and your agents edit together.
- **Protocol**: A saved arrangement of agents, roles and uplinks.
- **Daemon**: A prompt on a schedule, such as a nightly check.

## Made for Pi Roam.

Pi Roam is Earendil’s open-source platform for agents on your own machine. Kurowire is a plugin for it. Every card is a Pi session with the models, tools and files you already use.

[Get Pi Roam](https://pi.dev/roam) [Read the docs](https://docs.earendil.com/pi/latest/roam)

## Questions.

### Do I have to work in a certain way?

No. One agent with a schedule is a fine grid, and so are thirty in six worktrees. Operators, uplinks, cells, sectors, notes and daemons are there when they help. An agent does what its role and your words say.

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

- Infinite canvas with a minimap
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

Or have an agent install it. Point it to [llms.txt](https://kurowire.fly.dev/llms.txt).

[Source on GitHub](https://github.com/pasevin/kurowire) [Guide](https://github.com/pasevin/kurowire/blob/main/docs/guide.md) [MIT license](https://github.com/pasevin/kurowire/blob/main/LICENSE) [For AI agents](https://kurowire.fly.dev/llms.txt)

Kurowire is an independent plugin for Pi Roam, not made or endorsed by Earendil. The project in the film is made up. Footage shows the app with scripted agents.
