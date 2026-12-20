# Contributing to oura-cli

Thanks for considering a contribution. This document covers what we need from you to keep things moving.

## Local setup

```bash
git clone https://github.com/drakulavich/oura-cli
cd oura-cli
bun install
bun test          # all tests should pass before you start
bun run check     # type-check, lint (bun lint + Knip) and tests
```

Runtime: [Bun](https://bun.sh/) >= 1.4.4, the version in `.bun-version`. No Node.js fallback yet.

## Pull request expectations

- **One logical change per commit.** Bug fixes, features, and refactors do not share a commit. Related issues may share a PR, one commit per issue, so each fix can be read on its own.
- **Tests required.** A PR that adds or changes behaviour must add a test. We use `bun test` with co-located `*.test.ts` files next to the modules they cover. A new test must fail under a one-line mutation of the code it pins; reviews check this by making the mutation.
- **Match existing patterns.** New commands go under `src/commands/`; new library helpers under `src/lib/`. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the dependency rules.
- **CHANGELOG entry.** Add a bullet under `## [Unreleased]` in `CHANGELOG.md` describing the user-visible change. Follow [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) categories (Added / Changed / Fixed / Removed / Security).

## Style

- TypeScript strict mode is on; `bun run check` should pass. It runs `bun run typecheck` (`bun check --no-script`, Bun's built-in type checker; `--no-script` keeps it from running the `check` script), `bun run lint` and `bun test`.
- `bun run lint` is `bun fmt --check` (Bun's Prettier-compatible formatter; `bun run fmt` fixes what it flags), then `bun lint` (layer boundaries, import cycles and type-aware rules, tests and scripts included) followed by Knip (unused files and exports). An export nothing imports fails it; unexport it.
- Named exports only. There are no default exports anywhere in `src/`.
- Errors that reach the CLI surface should be `CliError` instances with a documented `ErrorCode`.
- Output: JSON for agent/pipe contexts, table/text for TTY. Both modes are mandatory for new user-facing commands.

## Regenerating the demo

The README screencast at `assets/demo.gif` is generated from a checked-in
[VHS](https://github.com/charmbracelet/vhs) tape script. The GIF is tracked
with Git LFS (see `.gitattributes`).

The GIF is public, so it must never show a real account: no real scores, steps,
SpO2, temperatures, HRV, dates of real nights, or a live token check.
`scripts/demo-fixture.ts` builds a fake home directory with 60 days of seeded
synthetic data, a placeholder token file and a `bin/oura-cli` that runs this
checkout; the tape runs `doctor --offline` so the placeholder is found but never
sent. Without an argument it creates a fresh directory under the system temp dir;
with one, it refuses a directory that already exists and never deletes anything.
Record with `HOME` pointed at that directory:

```bash
brew install vhs                       # one-time; pulls in ttyd + ffmpeg
brew install --cask chromium           # one-time; VHS drives a headless browser
git lfs install                        # one-time per clone
bun scripts/demo-fixture.ts            # prints the directory it built under the temp dir
HOME=<dir> PATH=<dir>/bin:$PATH vhs assets/demo.tape
```

Before committing, step through the frames (`ffmpeg -ss <s> -i assets/demo.gif
-frames:v 1 frame.png`) and check that every number on screen is the fixture's.
A recording made with the real `HOME` is a leak, and LFS history keeps it.

Keep the recording under 40 seconds and the GIF under 2 MB. The tape
deliberately omits `login` and `sync`: the demo focuses on what a first-time
user reads, not what they type to set up.

vhs 0.12.0 exits 0 and writes no file
([charmbracelet/vhs#787](https://github.com/charmbracelet/vhs/issues/787)); use
0.11.0 until the fix ships.

## Releasing (maintainers)

Releases are tag-driven (audit issue #1, finding 15):

1. Bump the version in `package.json` (the CLI reads it at runtime).
2. Add a `## [x.y.z] - YYYY-MM-DD` section to `CHANGELOG.md`.
3. Commit on a branch and open a PR; `main` is protected, so it cannot be pushed to directly.
4. Once it merges, fetch and tag the commit the merge produced — it has a new SHA, and `origin/main` stops pointing at it the moment anything else lands: `git fetch origin && git tag vx.y.z "$(gh pr view <n> -R drakulavich/oura-cli --json mergeCommit -q .mergeCommit.oid)" && git push origin vx.y.z`. Skip the fetch and the tag fails: the merge commit is not in your clone yet. Nothing checks the tag against `main`; the workflow builds whatever the tag points at.
5. The `release.yml` workflow runs tests, publishes to npm (with provenance), and creates a GitHub Release whose body is the matching CHANGELOG section.

If the workflow fails, fix forward — the published version is permanent. Do not re-use a tag.

Publishing uses npm Trusted Publishing (`id-token: write` plus `--provenance`), so there is no `NPM_TOKEN` secret to configure — the trust relationship lives in the npm package settings, not in GitHub Actions secrets.

## Reporting bugs

Open an issue at <https://github.com/drakulavich/oura-cli/issues>. Include:

- `oura-cli --version`
- OS and Bun version
- Minimal command that reproduces, with full output (redact your token first)
- Expected vs actual

## License

By contributing, you agree that your work will be released under the MIT License.
