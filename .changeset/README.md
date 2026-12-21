# Changesets

Every pull request that changes what users get adds a changeset: run `pnpm changeset`, pick
patch, minor or major, and write one line for the changelog. Merged to `main`, changesets gather
in a "Version Packages" pull request; merging that one publishes to npm.

Before 1.0, a breaking change is a minor bump (0.1 → 0.2) and everything else a patch.
