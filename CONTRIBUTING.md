# Contributing

```sh
npm ci
npm run hooks
```

The second line sets up the git hooks, once for each clone. They look for the Node version in `.nvmrc`: `nvm install` gets it.

## Code

- **Before a commit**, what is in it is formatted and linted. Then the types and Pi's own check of the plugin run. It takes a
  few seconds.
- **Every finished lint rule is on**, and those still in the making that find mistakes. `biome.jsonc` lists what is off, each
  with its reason. A rule that is wrong in one place gets a `biome-ignore` there, with the reason.
- **A file is about one thing**, in 600 lines at most, and a function in 100. What the page shows is in folders by what one
  sees, each with its own styles. [How it is built](docs/guide.md#how-it-is-built)
- **`sure(value)`** is for what has to be there. In the plugin it stands where TypeScript's `!` would, and says so when it is
  wrong.
- **The tests** run on GitHub for each push. `npm test` runs them here, in some minutes.

## Changesets

A change that users will notice comes with a changeset:

```sh
npx changeset
```

It asks how big the change is and what to say about it, and writes a file in `.changeset` to commit along. Its words go into
the changelog as they are, so write them for the people who use Kurowire. For a change in the plugin's files that nobody will
notice, `npx changeset --empty` says so. A push that has neither is refused.

## Releases

```sh
npm run release:version
```

This takes all changesets, picks the next version, and writes it into `package.json`, `plugin.json`, the changelog, the
README and the site. The site's films are not in git: where they are missing, it leaves the site alone and says so.
Read the changelog, commit, and push. Then:

```sh
gh release create v1.2.3 --title "Kurowire 1.2.3" --notes "…"
```

GitHub checks that release, runs the tests and puts it on npm.
