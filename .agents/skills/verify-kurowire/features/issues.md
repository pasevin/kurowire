# From an issue to a release

The scripts of the skill `issues`: what tells of news on GitHub, runs the full list before a release, and makes one. Nobody who installs Kurowire has them.

## Sub-features

- `news` what others wrote on GitHub, each once.
- `full-list` what is checked before a release, and the one page of what came of it.
- `going-out` the release itself, on the person's word alone.

## How to get to it (user POV)

- `.agents/skills/issues/issues`, as its [page](../../issues/SKILL.md) says. Nothing of the plugin has a part in it.

## Driving it with verify

- **News.** Run `verify prove "tells what others wrote, once, and nothing of the owner's"`. Run `verify prove "asks one thing only while nothing moves"`. Run `verify prove "is quiet about what was there before it began, and not about what comes to it"`. Run `verify prove "tells all of it where more came than GitHub gives at once"`. Run `verify prove "tells another text, a label not, and who closed it"`. Run `verify prove "tells of a pull request, its new commits and its reviews"`. Run `verify prove "lets no stranger's words pass for its own"`.
- **No answer.** Run `verify prove "counts nothing as seen where an answer is missing"`. Run `verify prove "reads what gh prints, and takes an error for no answer"`. Run `verify prove "waits without a word until there is something, says it and ends"`. Run `verify prove "says once that GitHub gave no answer for six hours, and then goes on quietly until it does"`. Run `verify prove "keeps what it told until somebody has taken it, and then says nothing at all"`.
- **What is checked.** Run `verify prove "is the full list, however small the release"`. Run `verify prove "is noted as small only if no rule speaks against it"`. Run `verify prove "goes by the words of its changesets, and doubt is not small"`. Run `verify prove "knows the version in package.json from anything else, and another Pi"`.
- **What came of it.** Run `verify prove "ends with one page, and what is green isn't done twice"`. Run `verify prove "says what is red and what nobody ran, and what was red before it was green"`. Run `verify prove "stops where the files aren't the commit any more"`. Run `verify prove "takes a check for green only when all of its machines are"`.
- **Going out.** Run `verify prove "has its own part of the changelog, its next version, and the issues its commits mend"`. Run `verify prove "goes out step by step on the word, and says which issues it mends"`. Run `verify prove "changes nothing without a word, whatever is ready"`. Run `verify prove "stops before anything went out where the word is for something else, or something is red or moved"`. Run `verify prove "writes no version where there is none to write, or the website couldn't have it"`. Run `verify prove "stops where something fails, and goes on from there when it is asked again"`. Run `verify prove "finds a package that isn't what git has"`.

## Gotchas

- git is real in these tests. GitHub, npm, the website and `fly` are made in them: that the real ones answer so is not shown.
