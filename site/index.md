> Kurowire, a plugin for Pi Roam. This is https://kurowire.fly.dev/ as Markdown. For facts and install commands, see https://kurowire.fly.dev/llms.txt.

# Run a crew of agents on one grid.

Multi-agent orchestration for projects that run for months. Give an operator the goal. It spawns the agents, hands out the work and brings back one result.

[Get started](https://kurowire.fly.dev/#start)

## Orchestration you can see.

A large task outgrows one context window. Kurowire splits it among agents and shows you who is working, who waits for whom and what came back.

## How it works.

### Build the crew

Place agents and uplinks by hand, or tell an operator what you need. When a crew works well, save it as a protocol and start the next project with it.

(Film) Nova suggests a crew for a billing rewrite. Asked to add someone for security, it spawns five agents around itself, then saves them as a protocol that every grid offers.

### Work in parallel

Each feature gets a sector, which is a git worktree with agents of its own. Nothing touches your checkout until it is merged.

(Film) Nova opens three sectors, Search, Reviews and Gift cards. Each shows its progress until all three are ready to review.

### Delegate to a team

A cell takes one task and divides it among its members. One result comes back.

(Film) A cell of four gets one task. A light runs along the line between its members as they hand work to each other, then one of them answers.

## As autonomous as you allow.

Agents can spawn others, merge branches and open pull requests. Guardrails say which of these need you. You can step into any agent at any time.

(Film) In the grid’s settings, operators may have twelve agents at most, may merge sectors, and agents may push. Then somebody steps in and tells Mika, who is at work, to match the checkout screen.

## Built for long runs.

Answers still arrive after the server restarts. Notes keep what the crew decided, and daemons run checks every night.

(Film) Nova is asked why conversion dropped in March. Haru looks at the numbers, Suki reads the tickets, Wren checks the releases, and their finding appears as a shared note.

## Concepts.

If you know orchestration, worktrees and cron, you know most of it.

- **Operator**: Your orchestrator. It turns a goal into tasks and spawns agents for them.
- **Agent**: A Pi session with its own context, model and role.
- **Uplink**: The route between two agents. Tasks go out on it and results return.
- **Cell**: A team behind one name. It divides a task and returns one result.
- **Sector**: A git worktree with its own agents.
- **Note**: A Markdown document that you and your agents edit together.
- **Protocol**: A crew saved with its roles, briefs and uplinks.
- **Daemon**: A prompt on a schedule, such as a nightly check.

## Made for Pi Roam.

Pi Roam is Earendil’s open-source platform for agents on your own machine. Kurowire is a plugin for it. Every card is a Pi session with the models, tools and files you already use.

[Get Pi Roam](https://pi.dev/roam) [Read the docs](https://docs.earendil.com/pi/latest/roam)

## Questions.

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
- Eight roles, or a brief of your own
- Bring in sessions you already have

#### Tasks

- Results are delivered, never polled for
- Fan out, then collect as one batch
- A failure is reported to whoever asked
- Full history in Activity

#### Sectors

- A worktree each, set up to run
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
3. Create a **Kurowire grid** and type your goal.

Or have an agent install it. Point it to [llms.txt](https://kurowire.fly.dev/llms.txt).

[Source on GitHub](https://github.com/pasevin/kurowire) [Guide](https://github.com/pasevin/kurowire/blob/main/docs/guide.md) [MIT license](https://github.com/pasevin/kurowire/blob/main/LICENSE) [For AI agents](https://kurowire.fly.dev/llms.txt)

Kurowire is an independent plugin for Pi Roam, not made or endorsed by Earendil. The project in the film is made up. Footage shows the app with scripted agents.
