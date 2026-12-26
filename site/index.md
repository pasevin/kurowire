> Kurowire, a plugin for Pi Roam. This is https://www.kurowire.com/ as Markdown. For facts and install commands, see https://www.kurowire.com/llms.txt.

# Break out of threads.

Create your own workflow on an infinite grid for AI agents. Put them where they make sense, draw who talks to whom, and see a project of months at once.

[Get started](https://www.kurowire.com/#start)

## The thread was a wrong turn.

Since the first ChatGPT, nearly every AI tool has been a chat with a list of older chats beside it. The models got better every few months. The thread stayed.

### You’re lost in threads.

One gets too long, so you start another. Soon there are a dozen more, and none of them knows what is in the others. You remember which one has the answer, and you carry it over by copy and paste.

### Work isn’t one line.

It branches, waits, comes back and leaves loose ends. A thread puts all of that in one column, in the order you typed it. What you decided on day 3 is in one of them, thousands of messages up.

### So we took it apart.

On Kurowire a conversation is one card on a grid without edges. Put it beside the work it belongs to, draw a line to whoever should know, and keep the rest where you can see it.

## Room to think.

At a whiteboard you put things side by side, group them, draw arrows and step back to see what is missing. The grid gives you that for AI agents. It has no edges, no order of its own and no template to follow. Where a thing stands is up to you, and it stays there.

## What changes.

|  | In threads | On the grid |
| --- | --- | --- |
| What you see | One conversation, and a list of names | Every agent, its task and how it is going |
| At the same time | You switch from one to the next | They all work in front of you |
| What they know | Each thread knows only itself | Notes that every agent can read and add to |
| Handing over | Copy and paste | Tasks and answers go along the lines you draw |
| After three weeks | You read up on where you were | Everything is where you left it |
| How you work | The way the tool was built | The way you arrange it |

## Manage your project at any resolution.

Zoom from one message to a project of months. From far away every card still says in large letters who it is and how it is doing.

(Film) Nova has given out 24 tasks. The view moves out until four groups of six agents are there, all at work, then into one of them.

## What you can do.

### Draw your workflow

Drag a line from one agent to another, and they can give each other tasks. Add a note, move things, group them. The lines you draw are the ways work can go.

(Film) Three lines are drawn by hand: from a note to Kaito, from Kaito to Iris, from Iris to Dex. Kaito is told to build what the note says. It hands the review to Iris, Iris hands the test to Dex, and the answers come back along the same lines.

### Build a crew

Place agents and uplinks by hand, or talk to an operator, an agent that can spawn others. Save a crew as a protocol to use it again.

(Film) Nova suggests a crew for a billing rewrite. Asked to add someone for security, it spawns five agents around itself, then saves them as a protocol that every grid offers.

### Share what you know

A note is memory that outlasts a conversation: context, a roadmap, tasks, ideas. Make it visible to linked agents, to the whole grid or, as a global note, to every project.

(Film) A note with the house style is visible to the agents on its grid. Its tag is pressed and Global is chosen. On the grid of another project Quill, whom nobody told about it, writes two lines for a newsletter the way it says.

### Keep branches apart

A sector can have its own git worktree. Use one for a feature, a second attempt at a bug or a risky refactor. Nothing touches your checkout until it is merged.

(Film) Nova opens three sectors, Search, Reviews and Gift cards. Each shows its progress until all three are ready to review.

### Give a group one task

Agents in a cell can all talk to each other. Give the cell a task, and one of them answers for all.

(Film) A cell of four gets one task. A light runs along the line between its members as they hand work to each other, then one of them answers.

## As autonomous as you allow.

Agents can spawn others, merge branches and open pull requests. Guardrails say which of these need you. You can step into any agent at any time.

(Film) In the grid’s settings, operators may have twelve agents at most, may merge sectors, and agents may push. Then somebody steps in and tells Mika, who is at work, to match the checkout screen.

## Pick up where you left off.

Come back after a night or three weeks. Agents, tasks and notes are where they were, and an answer still arrives after the server restarts. Whoever is new reads the notes and can start. A daemon can run a check every night.

(Film) Four notes, Roadmap, Tasks, Ideas and Context, beside two agents. A person adds an idea. Kaito ticks off a task and writes down that a seat is held for ten minutes. Iris, who is new, is asked what it should know, and answers from what is written there.

## Ideas.

Eight protocols come with it. These are four of them. Start from one and change what you like.

### Two attempts

Two agents do the same task in two git worktrees. You keep the better one.

(Film) Rook, a judge, is told to make search faster and to try it twice. Two sectors open, each shows how far it is, and both pass all tests. Rook puts them side by side: 12 lines and 40 ms, or 160 lines and 4 ms that can go stale. Which one do you keep?

### Second opinions

Three agents answer one question on their own. A fourth shows where they differ.

(Film) Echo, a moderator, is asked: Postgres or SQLite? The view moves out to three advisers who get the question at the same time, and back in on Echo when their answers are there. Two say SQLite, one says Postgres, and they differ on whether there will be a second server.

### Night watch

One agent wakes itself up, looks after something and writes down what changed.

(Film) Every night at two a daemon tells Sable to look at the shop. Three nights go by. Each time Sable adds a line to a note: orders that were stuck, a full disk, a card that was charged twice.

### Writers’ room

A writer, an editor and a fact checker work on one draft.

(Film) Quill writes a draft. Wren corrects a number in it, Lyra cuts the first sentence and the last. Their names stand where they write.

Also there: Bug hunt, Build and review, Research desk and Parallel sectors.

## Concepts.

All of these are tools, and none is required. How an agent behaves comes from its role.

### Agent

A Pi session with its own context, model and role. You can write the role yourself.

(Film) Kaito, whose role is Test doctor, is told to make the tests faster. It runs them and answers: from 41 seconds to 9.

### Operator

An agent that can spawn others. What it does with that is up to its role.

(Film) Nova spawns six agents around itself, then gives each of them a task.

### Uplink

A route between two agents. Tasks go out on it and results return.

(Film) A line is drawn from Kaito to Iris. A task goes out on it in blue, and the answer comes back in green.

### Cell

A group whose agents all reach each other. You can give it a task as one.

(Film) Dex gets a task and shares it with Kaito and Iris in the same cell. A light runs along the line between the three.

### Sector

Another grid in the same project, with its own git worktree if you want one.

(Film) Two sectors, Refunds and Gift cards, stand below the project’s own. Each shows how far it is until it is ready to review.

### Note

Shared memory in Markdown that you and your agents edit. Visible to linked agents, to the grid or to every project.

(Film) In a note with tasks a person adds one while Kaito ticks off another. Kaito’s name stands where it writes.

### Protocol

A saved arrangement of agents, roles and uplinks.

(Film) The picture of a protocol is pressed, and its four agents stand on the grid with their lines.

### Daemon

A prompt on a schedule, such as a nightly check.

(Film) Wren is to look at the shop every day at 02:00. Then it is 02:00, the prompt arrives by itself, and Wren answers that all is well.

## Made for Pi Roam.

Pi Roam is Earendil’s open-source platform for agents on your own machine. Its plugins can bring interfaces of their own, and Kurowire is one. Every card is a Pi session with the models, tools and files you already use.

[Get Pi Roam](https://pi.dev/roam) [Read the docs](https://docs.earendil.com/pi/latest/roam)

## Questions.

### Do I have to work in a certain way?

No. One agent with a schedule is a fine grid, and so are thirty in six worktrees. Operators, uplinks, cells, sectors, notes and daemons are there when they help. An agent does what its role and your words say.

### What is wrong with a chat?

Nothing, for one question. A project has many at once, and they depend on each other. A list of chats doesn’t show how, and each new one starts without what the others know.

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

### Who can edit a global note?

You. Agents in every project read it, so none of them changes it on its own. A guardrail in a grid’s settings lets the agents of that grid do it, and it is off at first.

### Who is that with the eyes?

Kuro. That is Japanese for black, and 黒 is how it is written. Here the character opens its eyes and looks back. On the grid every agent has this face. It looks down while it works, opens its eyes wide when it needs you, and sleeps when there is nothing to do.

### The full feature list

#### The grid

- Infinite, with a minimap and zoom
- Place, group and connect anything by hand
- Status, current task, cost and time on every card
- A face for each agent that shows how it is doing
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
- Visible to linked agents, the grid or every project

#### Control

- Guardrails for spawning, merging, pushing and global notes
- Limits on agents and on messages an hour
- Freeze and kill switch
- Read-only access for viewers

## Get started.

1. Install [Pi Roam](https://pi.dev/roam).
2. On its Plugins page, choose Add plugin and paste `git:github.com/pasevin/kurowire`
3. Create a **Kurowire grid**. Say what you want, start from an idea, or place your first agent.

It is on npm too: `npm:kurowire`

Or have an agent install it. Point it to [llms.txt](https://www.kurowire.com/llms.txt).

[Source on GitHub](https://github.com/pasevin/kurowire) [Guide](https://github.com/pasevin/kurowire/blob/main/docs/guide.md) [MIT license](https://github.com/pasevin/kurowire/blob/main/LICENSE) [For AI agents](https://www.kurowire.com/llms.txt)

Kurowire is an independent plugin for Pi Roam, not made or endorsed by Earendil. The project in the film is made up. Footage shows the app with scripted agents. The models on their cards are examples, and the marks belong to their makers.
