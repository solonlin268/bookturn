# Changesets

Every pull request that changes what users get adds a changeset: run `pnpm changeset`, pick
patch, minor or major, and write one line for the changelog. Merged to `main`, changesets gather
in a "Version Packages" pull request. Merging that one stages the version on npm
(`scripts/release.mjs`), and it goes live once a maintainer approves it on npmjs.com, or with
`npx npm@latest stage approve`, using two-factor authentication. Within about an hour of that it
gets its tag and GitHub release (`.github/workflows/github-release.yml`).

Before 1.0, a breaking change is a minor bump (0.1 → 0.2) and everything else a patch.
