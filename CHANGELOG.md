# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project
adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- CI runs `bun audit --audit-level=high`, installs wait 3 days for a new release (`minimumReleaseAge`), and tests run in random order and in parallel. Bun 1.4.5; the `typescript` devDependency is gone (`bun check` has its own).
- `tsconfig.json` turns on `noUncheckedIndexedAccess`: an array index is `T | undefined` until the code proves the element exists.
- `bun run lint` runs `bun lint` (type-aware rules, import cycles, layer boundaries; config in `bunfig.toml`) instead of Biome, which is gone.

## [0.10.0] - 2026-10-31

### Changed
- `describe`, `manifest`, `healthcheck` and `fetch` refuse `--format table` with `BAD_ARGS` (exit 1) and say they print JSON only; they printed JSON and exited 0, so the flag was dropped without a word. `fetch` refuses before it reads the token. `--format json` and no `--format` are unchanged. (#154)
- The skill says that `import.startDate` in `sync --format json` is the oldest resume day across collections, the window the terminal header stopped printing in #132. (#154)
- Requires Bun 1.4.4 or later (`engines.bun` was `>=1.0.0`). The type check is Bun's built-in `bun check` instead of `tsc --noEmit`, and `bun run lint` checks formatting with `bun fmt --check` first; CI and the release workflow read the Bun version from `.bun-version`.

### Fixed
- `healthcheck --help` fits 80 columns with a two-digit minor version: its banner `(oura-cli healthcheck v0.10.0)` made the line 81 characters. The description, also in the `describe` and `manifest` output, reads "JSON liveness probe: one query to the database."
- `sync` checks `--from`, `--to` and `--prune` before it looks for a token, as `fetch` does: `sync --to 2026-09-01` without `--from`, an impossible date or an unknown `--prune` collection is `BAD_ARGS` (exit 1), where a fresh install without a token said `TOKEN_MISSING` and the argument error surfaced only after `login`. (#145)
- A flag given without a value is refused the same way everywhere, as `--format`, `--db` and `doctor --token` already were: `--tz`, `report --period`, `--token` on `fetch`, `sync` and the `db` commands, and `login --token ""` now say `--<flag> has no value` and name what leaving the flag out falls back to. `--tz` said `Unknown timezone ""`, `--period` said `got ""`, `--token` was dropped for the token file (a `TOKEN_MISSING` naming the file, or silently accepted by `db today`), and `login` fell through to the interactive prompt. (#148)
- `login --path <directory>` (or `OURA_TOKEN_PATH` naming one) is `BAD_ARGS` saying the path is a directory, with a file path inside it as the example; it printed a raw `EISDIR: illegal operation on a directory` with no hint. (#149)
- `--db` or `OURA_DB_PATH` naming a directory is a `DB_ERROR` saying so, with `<dir>/oura.db` as the example, and `doctor` shows the same fix; SQLite's `unable to open database file` sent the user to check permissions that were fine. (#151)
- `TOKEN_MISSING` from `sync` and `fetch` names the token file with `~` for the home directory (`No Oura access token at ~/.oura-token.`), the way `doctor` does; it printed the full home path. The multi-line token error names the file the same way. (#146)
- The `error:` line is coloured only when stderr is a terminal (and `NO_COLOR` / `--no-color` are not set, or `FORCE_COLOR` asks for it). The decision followed stdout, so `oura-cli sync 2>err.log` on a terminal wrote ANSI codes into the file. (#150)
- `--help` fits an 80-column terminal again, bar the root USAGE line that lists every command. citty padded each OPTIONS row with trailing spaces to column 87, so every row wrapped though its text fitted; the padding is gone. A `db` subcommand's screen names it in full (`USAGE oura-cli db rows …`, banner `(oura-cli db rows v…)`) where it said `db rows`; `db stats` and `db rows` have shorter descriptions so the longer banner still fits. (#147)
- The progress line on a terminal names the collection, as the summary under it does: `syncing sleep` is the sleep collection and `syncing sleep-periods` the sleep periods, where it printed the API endpoint (`daily_sleep`, `sleep`, `vO2_max`, `ring_battery_level`). Its page counter starts again with each request, so a 61-day `fetch hr`, three 30-day requests, counts up to each request's own pages instead of running to page 87; the row count still runs across them. (#129)
- The progress line pads a shorter frame with spaces to the widest one written so far, so going from `page 10` to `page 1` of the next request no longer leaves the old last character on screen. (#181)
- `db trends` and `report` fit a 60-column terminal. A trend row pads its label to the widest label instead of 15, so a row with a five-digit value and `(365 days)` is 60 characters; a `report` average too wide for the screen puts its `(min, max, days)` under the value; a recommendation wraps under its own text. They were 62–63 characters and wrapped mid-row. (#153)
- A database file removed between the directory check and the open is a `DB_ERROR`, not a raw file error with `UNKNOWN`: the check is one `statSync` that tolerates a missing path. Four tests that stayed green with their fix reverted (#147, #150, #152, #131) now fail without it. (#180)
- The cache drops `idx_heartrate_ts`, an index on `heartrate(timestamp)` that `idx_heartrate_unique (timestamp, source)` already covers: every heartrate query keeps the same plan and time, and a 1.35 M-row cache is 44.6 MB smaller after `VACUUM` (199.4 → 154.7 MB). SQLite reuses the freed pages for new rows; the file itself shrinks only on a `VACUUM`. (#182)
- `db rows hr` and `db rows battery` end the table with `day is the UTC date of each sample; rows are selected by the local day in <tz>.` Rows were already bounded on the local day, like `fetch`, while `day` holds the UTC date of the sample, so `db rows battery --day 2026-09-10` in Asia/Dubai listed rows dated 2026-09-09 with nothing on screen to say why. JSON is unchanged. (#131)
- README links to CONTRIBUTING.md on GitHub; the relative link was dead in the installed package, which does not ship the file. `db` is described as "Query the local cache.", ending with a period like its siblings; it said "Query and manage the local SQLite database", and nothing has been manageable since `db reset` left in 0.5.0. (#152)

## [0.9.1] - 2026-09-15

### Fixed
- The agent skill says `hint` on the error envelope is optional, with the example showing a real one; it showed `hint` unconditionally, and several `BAD_ARGS` paths omit it. The date and positive-integer checks behind `--day`, `<day>`, `--from`/`--to`, `<days>`, `--days` and `--limit` now carry a hint naming the argument and showing the format. (#167)
- The agent skill lists `lastUpload` in the `report` JSON shape; the command has always returned it, and a test now holds the documented keys to the real ones. (#166)

## [0.9.0] - 2026-09-15

### Added
- `skills/oura-cli/SKILL.md`, an [Agent Skills](https://agentskills.io) file for OpenClaw, Hermes Agent and any harness that reads `SKILL.md`: which command answers which question, the JSON shapes, exit codes, and the rules an agent should keep. It ships in the npm package; the README says where to link it. A test resolves every `oura-cli …` line in it against `describe`, so it cannot drift from the CLI, and CI runs the reference `skills-ref` validator on the frontmatter.

### Changed
- No build step. The package ships `src/` and `bin` runs `src/index.ts` on Bun directly; `bun run build`, `prepublishOnly` and the `dist/` directory are gone, and so is the "~110 kB binary" README claim (part of #152). Nothing changes for users: `bun add -g @drakulavich/oura-cli` installs the same command.
- The cache remembers the checksum of every schema migration it ran, and refuses to open when a migration in the code no longer matches what was applied: `Schema migration N was changed after it was applied to this cache`, with the append-only rule in the hint. Caches from earlier versions gain the column on first open and are stamped with the SQL the binary carries. Nothing changes for a cache whose code is intact.

## [0.8.6] - 2026-09-14

### Fixed
- `db today` and `db date` round SpO2 to tenths and show them only when they are not zero (`97.7%`, `97%`); Oura stores three decimals and the day view printed them. JSON keeps the stored value. (#157)

## [0.8.5] - 2026-09-14

### Fixed
- `db trends` no longer counts a day whose SpO2 average is NULL in its `(N days)`; it printed 5 days where `report` printed 3 for the same cache. (#142)
- `db date` on an empty past day no longer sends every user to `oura-cli sync --from <day>`, which for a day Oura has no summaries for changed nothing and printed the same advice again. The hint now places the day against the cached summaries: before the cache begins, `sync --from <day>`; after it ends, a plain `sync` or the ring has not uploaded; a gap in between, most likely Oura has none for that day, with `sync --from` kept as the re-check. It says "no daily summaries", since the day may hold stress or battery rows. (#143)
- `doctor` names the rebuild when the cache file is too damaged to open at all (a truncated file, say): the `database` row now carries the same fix the DB_ERROR hint carries, so `Next:` no longer says "see the failing checks above" while `db today` on the same file gives the recipe. (#144)

## [0.8.4] - 2026-09-14

### Fixed
- A damaged cache is explained where it bites. `db today` and every other read used to answer "database disk image is malformed" with a hint about the path and whether oura-cli created the file; the hint now says the file is damaged and how to rebuild it, the same words `doctor` uses. `doctor`'s integrity row prints the one problem `quick_check` found instead of the pragma's multi-line dump, which spilled to column 0 and broke the table. README's "If something looks wrong" table has a row for it. (#134)
- `report`'s `*` note no longer says "averages cover through <day>" when only the activity and steps averages stop there; it names them, and every average line, SpO2 included, ends with the days it took (`(min: 71, max: 87, 4 days)`), as `db trends` already did; the JSON gains `spo2.count`. (#128)
- `db date` on a day the cache has nothing for explains itself the way `db today` does, instead of printing a row of dashes: an empty cache is told to sync, a past day gets `oura-cli sync --from <day>`, a future day is told nothing can be cached for it yet. (#133)
- `sync` no longer re-fetches two weeks of heart rate on every run. The fortnight behind the watermark is re-read on the first sync of the day and whenever the run brings samples newer than the cache, which is when the ring has uploaded and Oura can have appended workout samples to older days; a repeat sync on a quiet ring skips it. Measured on a live account: 37 requests and 9.2 s became 17 requests and 3.5 s. A new `_sync_state` table (schema version 5) remembers the day the re-read last ran. (#135)

## [0.8.3] - 2026-09-13

### Fixed
- `sync` on a terminal no longer reports every collection twice, nor a window no collection requested. An incremental run says `Syncing each collection from its last stored day, through <today>` instead of quoting the oldest watermark as if one request covered it; a collection gets a line of its own only when it has more to say than its counts (rows dropped, stale rows removed, rows kept back); the grid of counts, now headed `Rows fetched (+new):`, is the one summary; and `Import complete.` is gone. A first sync and an explicit `--from` keep their date range, which those runs do request. JSON output is unchanged. (#132)
- Prose no longer overhangs an 80-column terminal. Hints and notes — the empty-cache hints under `db today`, `db week`, `db trends`, `db stats` and `db rows`, the publish-delay note after `sync`, `doctor`'s details and its `Next:` line, `report`'s `*` note, and the `hint:` under an error — break between words at the screen width and continue under their own text; on a pipe nothing wraps. Every `--help` description fits 80 columns (`healthcheck`'s ran to 227 characters), and the root banner is now "Oura Ring data, cached locally, for humans and agents." The `COLLECTION` argument of `fetch` and `db rows` no longer lists every collection on its help line; leaving it out lists them in the error's hint instead. `doctor` prints the token and database paths with `~` for the home directory. (#130)

## [0.8.2] - 2026-09-13

### Fixed
- `doctor` no longer prescribes `oura-cli sync` for a stale cache that already matches Oura. When the ring has not uploaded for days, sync adds nothing, doctor says sync again, and the two looped forever. Live, doctor now asks Oura whether it holds any day after the newest cached one: if so the fix stays `oura-cli sync`; if not, the detail says the ring has not uploaded and the fix is to open the Oura app, then sync. Offline, or when the API cannot be reached, both causes are named. The limit reads `36 hours`, with its unit. `db today` on a cache that already holds days no longer says "download your data"; it explains the publish delay and says when to sync again. (#127)

## [0.8.1] - 2026-09-13

### Added
- `manifest` lists the subcommands of `db` (`today`, `date`, `week`, `trends`, `stats`, `rows`) with their descriptions, and a `db rows` example, so the OpenClaw registry shape no longer hides five sixths of what `db` does; `describe` already listed them. (#122)

### Fixed
- The two `--format` errors carry a hint like every other error path (`Valid values: table, json.`), and a bare `--format` with no value says so (`--format has no value`) instead of reporting an unknown value `""`. (#121)

## [0.8.0] - 2026-09-13

### Added
- `db rows <collection>` prints the cached rows of any collection, as stored, in both output modes: the cache-side twin of `fetch`, with the same range flags and defaults (`--day`, `--from/--to`, `--days`; today by default; none for `ring`). Eight of the seventeen collections were write-only from the user's side: `sync` filled resilience, VO₂ max, bedtime guidance, sessions, rest mode, tags, ring and battery, `db stats` counted them, and nothing read them back short of `fetch`, which goes to the API and ignores the cache. The table view shows one column per stored column, numbers right-aligned, text cells cut at 40 characters and, on a terminal, squeezed further so the table fits the screen; a column name is never cut, and when the names alone would not fit (sleep-periods has 19 columns) each row is printed as a block of `name  value` lines instead. `--limit N` prints the first N rows and the title says how many the range holds; a day of heart rate is hundreds. A newline in a tag comment shows as ⏎ instead of breaking the row. The JSON is the rows exactly as stored, so a JSON blob such as `contributors` stays a string. Heart-rate and battery samples are bounded on the local day asked for, the way `fetch` bounds its request, not on the UTC date their `day` column stores. An empty result names the range asked for and how to fill it. The `describe` manifest lists the subcommand with the collection enum. (#73)

### Fixed
- `doctor` no longer calls a cache current while `report` and `db week` mark its newest day as still accumulating. The `data` check compared calendar days and only warned past two, so on 2026-09-12 a cache ending on 2026-09-10 passed. It now measures hours from the end of the newest day (its local midnight in the cache timezone) and warns past 36: one missed night is ordinary ring lag, a second is worth the nudge. The detail names the limit, and `nextStep` points at `oura-cli sync`. (#114)
- Text output is tidier. Every view draws its horizontal rule at the same two-column indent as the text under it (`db today`, `db week`, `db trends`, `db stats`, `doctor` and the panel after `sync` drew theirs at column 0), as wide as the widest line it delimits (a fixed 50 sat under 63-column trend rows), and never wider than the terminal, where it wrapped onto a second line. `db week` no longer pads its last column, which left up to nine trailing spaces on every row. The empty-today panel after `sync` explains that Oura publishes a day's summary once the night's sleep has synced, as `db today` already did, instead of printing bare dashes. `oura-cli db` on its own, `db toady`, and `db --format json` with no subcommand name the subcommands `db` takes and point at `oura-cli db --help` rather than the root help; on a terminal a bare `oura-cli db` prints that help, as a bare `oura-cli` does. (#61)
- A `429 Too Many Requests` no longer ends a long `fetch` or `sync` on the spot. The page is retried up to three times after the wait `Retry-After` asks for (seconds or an HTTP date, each wait capped at one minute), or one, two and four seconds without it, and one command waits at most three minutes on 429 answers in total; only then is it an `API_ERROR`, with a hint that says how often the page was retried, how long the command waited, and to try again later or ask for a shorter range. A transport failure (DNS, connection refused) is an `API_ERROR` with a hint too, where it was an `UNKNOWN` with none. On a terminal, `fetch` and `sync` show a one-line progress counter on stderr (`fetching heartrate: page 41, 40000 rows so far…`), which also says when the client is waiting on a 429 (`; rate limited, retrying in 30 s…`) and is wiped when the command finishes; a 61-day `fetch hr` is 77 pages and was over a minute of silence, and a rate-limit wait was the same silence. On a pipe stderr stays clean, since it carries the error envelope. `doctor` names a next step when the API could not be reached, where it reported `ok: false` with `nextStep: null`. No upper bound was put on the range: a long backfill is a legitimate use, and pacing rather than refusing is what the API asks for. (#45)
- A malformed response body from the Oura API is now an `API_ERROR` (exit 3) naming the endpoint and what came back, instead of an `UNKNOWN` with an internal expression. `sync` and `fetch` walked whatever sat under `data`: an object failed with `{} is not iterable`, and a string was iterated character by character and reported as dropped samples that never existed. A missing or null `data` is still an empty page; a `next_token` that is not a string or null is the same error, not a last page. (#112)
- `db date` and `db today` mark a day whose activity totals are not final the way `db week` and `report` already do: `2026-09-10*` in the header and one note under the numbers. The JSON has carried `partial` since 0.7.1; the table output did not show it, so drilling from a marked week row into the day lost the mark. The note's wording is now one string shared by the day and week views. (#113)
- Small text inconsistencies from the eight-collection expansion. `db stats` names each table by both its collection name and its table (`sleep-periods (sleep_model)`), as the `sync` lines already did, and prints `1 row`, not `1 rows`; its JSON rows carry a `collection` field. `db stats` explains itself when the cache holds rows but no daily summaries, instead of printing counts and nothing else. The `*` note in `report` says "activity totals are not final" like the day and week views, which reads right when the marked day is in the past. `sync --help` describes what the command prints; the unknown-flag hint no longer claims there are no single-letter flags when `-v` and `-h` exist; README names the identity fields the per-collection schemas actually pin. (#72)
- A `sync` response that includes a row from outside the window it was asked for no longer widens that request's reconciliation scope. The scope of one request was taken from the timestamps that came back, so a single early or empty-string timestamp reached back over every stored sample between it and the window: on a 60-sample cache one stray value put 59 rows up as "not returned", with the truncation guard's own message naming the `--prune=hr` flag that would have deleted them. Each request now carries the range it asked for and only rows inside it count towards the scope; rows outside are still stored, they just vouch for nothing. (#111)

## [0.7.1] - 2026-09-12

### Fixed
- Whether a day's activity totals are final is now read off the day itself. Oura's `class_5_min` carries one character per five-minute slot, so a day reporting a full 288 of them has been closed out; `sync` stores the length in a new `daily_activity.class_5_min_slots` column and `report` reads it. The converse does not hold, and the rule does not claim it: a count *below* 288 is not evidence a day is still open. A day's span is `timestamp(d+1) − timestamp(d)`, so travelling east shortens it — 2023-12-15 came back with 276 slots and 13,637 steps, 2024-01-13 with 270 and 15,736, both closed long ago — while 288 also comes back for 23-hour days and caps longer ones. So the slot count is read as positive evidence of closure only, and a day short of 288 falls back to the old next-day rule rather than being called open. The old rule inferred it instead — a day counted as complete once a *later* day had its own record — which described the ring's behaviour rather than the day, and came apart wherever the two did: a ring that stopped uploading froze its last day as "still accumulating" forever, keeping real steps out of every average; a report timezone west of the ring's discarded a day the cache had already closed; and `completeThrough` could name a day holding no activity record at all, promising an average over a day the table never printed. Rows written before the column exists keep NULL and take the same fallback, so an upgraded cache fills in as `sync` re-fetches each day — `sync --from` fills older days on demand. Because the slot count can only ever close a day and never reopen one, upgrading never makes a day with an activity record *less* complete than it already was: over a real 1,044-day cache the two rules together name exactly the days the old rule named. (#74)
- `db trends`, `db stats` and `db week` now use that same judgement, so the screens stop disagreeing about one week (the all-time averages in `db stats` move by a few steps for the same reason: the day in progress no longer counts). `db trends` averaged the day in progress as though it were whole while `report` excluded it, and `db week` showed its part-day steps unmarked: the same seven days gave a 7,610 step average in one place and 6,639 in another. Activity, steps and active calories now stop at the last complete day in the window; sleep and readiness are final once they exist and still cover all of it. The week table marks the day with `*` and `DaySummary` carries `partial`, matching what `report` has always shown. (#75)
- `sync` no longer aborts on a heart-rate sample without a `timestamp`. The `day` column is derived from it, so a null threw a `TypeError` at insert time, outside the CLI's error mapping, and every collection after `hr` in the run never synced. A row whose identity field is missing, null, empty, or not the type the column stores is now dropped before insert, counted in the JSON under `dropped` and named on the collection's line (`1 dropped (no timestamp/source)`); the row was unusable anyway, since those columns are what it would have been stored under. A row is judged by the columns its table keys on, not by the manifest's identity fields: a daily summary Oura sends without an `id` is still stored under its `day`. (#106)
- An empty `200` from a snapshot endpoint no longer clears its table. `ring` is fetched whole every run and was replaced with whatever came back, so a partial read or an upstream hiccup deleted every ring and the JSON showed nothing in `removed`. The snapshot path now follows the rule the ranged collections already had: an empty answer describes nothing, so the rows are kept and reported under `refused` with the `--prune=ring` hint; a ring genuinely gone from the account is applied with that flag. Rings a non-empty response no longer lists are counted in `removed`, as they always should have been. (#105)
- `db trends` and `db stats` say what is missing on an empty cache instead of printing a header over nothing, or seventeen lines of `0 rows`. Both now carry the same "run `oura-cli sync`, then this command again" line that `db today` and `db week` already print. (#85)
- `report --period month` chunks its week buckets from the newest day back, so the remainder of a 30-day window is the oldest row and is labelled with its size (`2026-08-13 (2 days)`), not an unlabelled stub at the bottom that read as activity collapsing by 85 %. The `*` note names the bucket it marks (`the week of …`) instead of saying "today" above a table with no day rows. (#84)
- The `describe` and `manifest` snapshots now cover the real command registry. The old snapshot was built from a hand-listed fixture that did not include `sync`, so #103 added `--prune` to a published contract and no test moved. The registry lives in `src/commands/registry.ts`, the contract test asserts it matches the argv normalizer's command set, and the fixture-based tests stay as they were, since a controlled input is what they need. (#104)

## [0.7.0] - 2026-09-09

### Added
- `sync --prune=<collections>` applies removals the truncation guard refuses. The guard keeps rows when a response drops most of what one request described, which is right for a partial or short answer and wrong for a genuine large correction — and it cannot tell them apart, so a genuine one was refused on every run with no way through. Narrowing the window did not help: the scope is the returned rows' own bounds, so the ratio never moved, and `sync --from D --to D` refused identically. The flag is the user's answer to the question the guard cannot ask, per run and never stored.

  It is scoped to the collections named because consent is per collection: the refusal message names the collection to pass (`re-run with --prune=hr`), so lifting the guard for one does not lift it for another that answers short in the same run — a loss that never comes back behind `--from`, since the next ordinary sync resumes from the watermark. `--prune=all` covers every collection; a valueless `--prune` is refused, because as a string flag it would otherwise swallow whatever came next on the line. Removals that went past the guard are counted separately from ordinary reconciliation, in the JSON as `pruned` and on the collection line as `(N past the truncation guard)`, so a bypass is never silent. `refused` and `pruned` carry the collection name alongside the count (`{rows, collection}`), because they are the only fields that imply a follow-up command and the command takes a name the table-keyed payload did not contain — `sync` is JSON-only off a TTY, and an agent that cannot map `heartrate` back to `hr` would reach for `--prune=all`. A run that passed the flag also records `pruneScope`, so a kept JSON log can say whether the guard was lifted and over what. A piece that returns nothing still removes nothing, flag or not. Where two pieces overlap, every piece covering a row is consulted before that row is decided, and one doubting piece is enough to keep it — a verdict taken while walking the pieces would have been settled by whichever came first, so the same responses in a different order could delete a row instead of keeping it. (#100)

### Fixed
- `sync` kept both rows when Oura reclassified a heart-rate sample (`awake` → `workout` shares the timestamp, and the unique index is `(timestamp, source)`), and no command could repair it. A re-fetched window is now reconciled against the response: rows the API no longer has are removed, inside the same transaction as the inserts. Verified on a copy of a real cache, where it removed exactly the five stale samples the exploratory session had found. (#91)
- The same for the five tables whose `day` is not unique (`sleep_model`, `workouts`, `sessions`, `rest_mode_periods`, `enhanced_tags`): a record re-issued under a new id used to leave both rows, so `report` averaged one night twice. The scope of a removal always comes from the response and from one request at a time — a range wider than the endpoint allows is fetched in pieces, and a piece that answers with nothing describes nothing, so its days keep their rows. A piece whose answer would drop most of what is stored for it is treated as truncated: the removal is refused and reported. (#71)
- `sync` reports `removed` and `refused` per table in its JSON, and the progress line says how many stale rows went and how many were kept because the response looked truncated.
- `ensureSchema` read the schema version and applied migrations with nothing serialising the two, so concurrent commands recorded the same migration several times — harmless only while every migration is `CREATE ... IF NOT EXISTS`, and a hard failure for the loser as soon as one is an `ALTER TABLE`. Check and apply now run under `BEGIN IMMEDIATE`. Two processes creating the same cache also raced on `PRAGMA journal_mode = WAL`, which answers `SQLITE_BUSY` without waiting out `busy_timeout`; losing that race is no longer an error, since the winner set the mode this process wanted. (#77)
- A misspelled global flag left its value in the command position, so the CLI reported the value as the command name — and for `--tok <token>` that put a Personal Access Token into an error message. A near miss of a known flag is now blamed on the flag (`Unknown flag "--tok". Did you mean --token?`), and a value that cannot be a command name is never quoted back. (#95)
- An empty `--token` or `OURA_TOKEN` fell through to the token file, so a wrapper expanding an unset variable authenticated as whoever that file holds; an empty `OURA_TZ` fell through to the system zone and shifted every day boundary silently. Both are now `BAD_ARGS`, like the `--db` case fixed in 0.6.0, through one shared guard. (#92)
- A database in a directory the user cannot write reported `attempt to write a readonly database` with a hint about the file's format. The file is fine; SQLite needs to create `-wal` and `-shm` beside it. Permission failures now get their own hint. (#78)
- `doctor` runs SQLite's `quick_check` and reports it as a new `integrity` check, so a cache with a damaged page is named instead of passing every command until something touches the broken page. `doctor` also survives reading a corrupt cache rather than crashing part-way through its own checks, and `healthcheck`'s description now says it proves the file opens, not that its contents are intact. (#78)

## [0.6.0] - 2026-09-06

### Fixed
- A global flag between a command and its subcommand made the CLI reject the flag's *value* as a command: `db --format json today` failed with `Unknown command "json"`, and `db --db <path> today` echoed the whole path back. Global flags are now lifted to the end of the command line wherever they appear, so the three spellings of `--format json db today` all work. Tokens after `--` are left alone. (#79)
- `--no-color` left citty's help output coloured, because citty reads `NO_COLOR` when its module is evaluated and the variable was only set afterwards. The rule moved into `src/lib/color-mode.ts` and is applied by `src/lib/apply-color-mode.ts`, which the entry point imports first. Piped help is plain too unless `FORCE_COLOR` asks otherwise, `FORCE_COLOR=0` included, which chalk reads as off. (#80)
- `describe`, `manifest`, `healthcheck` and `login` accepted an unknown `--format` (`xml`) and exited 0, while every other command exited 1 with `BAD_ARGS`. The value is validated in `assertKnownArgs`, which every command calls, instead of only in the resolver the JSON-only commands never reach. (#81)
- `db week` lost its column alignment whenever colour was on: `padStart` counted the ANSI escapes chalk had already wrapped each score in, so it padded by nothing. Piped output was correct, which is why the tests never saw it. Padding now measures visible width (`src/lib/pad.ts`), and `report` uses the same helper. (#82)
- An empty `--db` (or `OURA_DB_PATH`) was falsy, so it fell through to the default and every command silently opened — and migrated — the home cache at `~/.oura-cli/oura.db`. A wrapper expanding an unset variable into `--db "$VAR"` therefore wrote to the user's real database. The same went for `--db=` and a trailing `--db` with no value. All of them now fail with `BAD_ARGS`, like the blank-but-not-empty value already did, and an `OURA_DB_PATH` set to an empty string is an error rather than a request for the default. `doctor` reports it as an argument error too, instead of a `database: fail` health finding with a database exit code. (#76)
- `sync` fetched nothing, and said nothing, for any collection whose last stored day was after the end of the window. A timezone west of the one the cache was built in (`--tz`, `OURA_TZ`, a laptop that travelled) did this to every daily collection for up to a day; a row dated in the future — a tag on next month, which Oura allows — did it to that collection on every run from then on. A collection now resumes from its newest stored day *at or before* the end of the window, so a future-dated row is ignored rather than freezing the collection, and the days behind it are still fetched. An explicit `--from` after the end of the window is rejected with `BAD_ARGS`. (#69)
- `sync` never fetched the heart-rate samples Oura adds to days already behind the watermark: on a live account 8,004 `source='workout'` samples over nine days were missing from an incrementally synced cache and present in a fresh one, with nothing in the output to say so. A collection can now declare `syncLookbackDays`, and `hr` re-walks the last 14 days on every sync. The window `sync` reports still describes what the cache needed, so a lookback does not make every run announce a fortnight. Samples Oura later reclassifies (`awake` → `workout`) are still kept, since `heartrate` never deletes. (#68)
- `report` decided whether a day's activity was complete from the newest heart-rate sample, but Oura publishes heart-rate days after the daily summaries: right after a ring sync the report called three fully synced days "still accumulating". A day now counts as complete once a later day has its own activity record; heart-rate plays no part. `lastUpload` stays in the JSON as information and the note no longer quotes it. (#57)

### Added
- Eight collections from the Oura OpenAPI spec (1.37), each available through `fetch <name>`, stored by `sync`, listed in `describe`/`manifest`, counted by `db stats`, with a JSON Schema under `docs/schemas/`: `resilience` (daily_resilience), `vo2max` (vO2_max — its table has existed since 0.1 and is finally populated), `sleep-time` (sleep_time), `session` (session), `rest-mode` (rest_mode_period), `tags` (enhanced_tag; the legacy `tag` endpoint is not offered), `ring` (ring_configuration) and `battery` (ring_battery_level, a timestamp-keyed timeseries fetched in pieces of at most 30 days like `hr`). Schema migration 3 creates the seven new tables. (#44)
- Collection registry: `rangeParams: 'none'` for snapshot endpoints that take no range. `fetch` rejects `--day`/`--from`/`--to`/`--days` for them with `BAD_ARGS` instead of ignoring the flags, and `sync` replaces the table with each response (a ring removed from the account disappears locally too) instead of keeping a watermark — also under `--from/--to`, since a snapshot has no history to backfill.

### Changed
- The `sync` text summary lists every registry collection by its `fetch` name (`sleep 28 (+2)  readiness 0 (+0)`), in a fixed-width grid whose column count follows the terminal width (up to four, and a single unpadded cell per line once two no longer fit — around 46 columns, sooner when a count is wide), instead of a hand-written list of nine tables. Cells no longer break across lines on a narrow terminal, and the counts line up. (#83)
- `sync` prints a progress line for every collection, including those that returned nothing, and names both the collection and its table (`  + tags (enhanced_tags): 0 fetched, 0 new`) so the lines and the summary can be read together. A silent collection used to be indistinguishable from a failed one while the summary listed it anyway. (#83)

## [0.5.2] - 2026-09-06

### Fixed
- `db trends N` covers N calendar days ending today; it used to include one day more than the heading claimed. (#52)
- `report` no longer averages a day whose activity is still accumulating as if it were complete. A day counts as complete once it is over in the report timezone and the ring has uploaded past its end (the newest heart-rate sample in the cache is the proxy); activity and steps averages, the high-activity pattern and the steps recommendation stop at the last complete day, while sleep and readiness — final once they exist — still use the whole window. The partial day stays in the daily table, marked `*`, with one line explaining it. (#57)
- A 401/403 from the Oura API carries a hint (`oura-cli login` with a fresh token), like a missing token already did. (#54)

### Changed
- `manifest`: `healthcheck.expects` lists the `error` field that `healthcheck` emits when `ok` is false. (#54)
- `report` JSON: `days[].partial`, `completeThrough`, `lastUpload` and `averages[].count` are added; nothing is removed or renamed. (#57)
- README's automation section no longer claims JSON Schemas for every output shape (they cover `fetch` and `doctor`), explains that `doctor` and `healthcheck` exit 0 with `ok: false` when the probe itself ran, and records two quirks kept for compatibility: `report --period month` returns `weekStart`/`weekEnd`, and `heartrate.day` is the date written in Oura's timestamp, UTC in practice. (#54)

## [0.5.1] - 2026-09-05

Fixes from the 0.5.0 exploratory testing sessions: the seam between citty and the command runner, and the sync window.

### Changed
- `sync` JSON: `import.counts` is replaced by `import.fetched` (rows the API returned per table) and `import.added` (net growth: days or samples the table did not hold before; a revised row for a day already stored counts as fetched, not new). The text summary prints `sleep 28 (+0)` in the same spirit, so a repeat run no longer looks like it imported 28 days. (#51)
- `sync --from YYYY-MM-DD [--to YYYY-MM-DD]` re-fetches an explicit window for every collection, for recovery after an interrupted run or a deliberate backfill. `--to` defaults to today and requires `--from`. (#53)

### Fixed
- `sync` resumes every collection from its own last stored day instead of a single watermark taken from the three daily tables. A run interrupted after those tables (Ctrl-C, a crash) used to advance the watermark and leave the other six collections with a permanent gap that no later sync could fill. (#53)
- First sync fetches exactly 30 inclusive days, as documented, not 31. (#46)
- `fetch sleep-periods --day D` and `sync` no longer miss the requested day's sleep periods, and `fetch workout --from A --to B` no longer drops workouts on day B: Oura treats `start_date` as exclusive for `sleep` and `end_date` as exclusive for `workout`, and the request bounds are now shifted accordingly. (#58)
- Two `oura-cli` processes on the same cache no longer fail with `database is locked`: connections wait up to 5 s for a lock, `PRAGMA journal_mode = WAL` is only issued when the file is not already in WAL mode (that statement itself needs an exclusive lock), and a lock that does outlast the wait reports a hint naming the cause. (#56)
- `~/.oura-cli/` and a newly created cache file are created with `0700` / `0600` permissions, matching the token file; existing files are left alone. (#60)
- `doctor --offline` reports the token check as `skip` rather than `ok`. The new status keeps `ok: true` and produces no next step, but an agent gating on the JSON can now tell "not checked" from "passed"; `docs/schemas/doctor.json` lists the value. (#59)
- README: bundle size, the sync wording above, the token-missing message shape, and the `fetch sleep` pipe example, which read a readiness contributor (`hrv_balance`) off the sleep collection and printed `null` for every row. (#62)
- A token containing whitespace or a line break (for example a token file with a second line) is rejected as `TOKEN_INVALID` (exit 2) naming the source; previously it reached the API layer and came back as `UNKNOWN` with the token quoted in the message. Every error message and hint is now passed through the secret redactor. (#47)
- `DB_ERROR` (exit 4) is reachable: a corrupt cache file, an unusable `--db` path or a failing query in `db *`, `sync` and `report` now report `DB_ERROR` with a hint instead of `UNKNOWN` / exit 1. (#48)
- Errors raised before a command runs — unknown command, missing positional, no command on a pipe — use the same envelope as every other error: JSON on stderr when piped, text on a TTY, nothing on stdout, `--no-color` honoured. The commands removed in 0.5.0 (`db reset`, `db import`, `sleep|readiness|activity|hr|spo2|stress|workout …`) point at `fetch`/`sync`. `--help` and a bare `oura-cli` on a TTY still show usage, and `--version` now answers even when other flags are present (it used to exit 1 with usage unless it was the only argument), but not when it sits in another flag's value position. (#49)
- Undeclared flags and extra positionals are `BAD_ARGS` instead of being ignored, for every command including `describe`, `manifest`, `healthcheck` and `login`: `fetch sleep --dayz 7` no longer returns today's data with exit 0, and `db trends -5` no longer falls back to the 30-day default. (#50, part of #52)
- Global flags placed before the subcommand are no longer moved past a `--` separator, and `oura-cli constructor` (any `Object.prototype` name) is an unknown command instead of a silent exit 0.

## [0.5.0] - 2026-09-05

### Breaking
- Per-collection API commands replaced by `fetch <collection>`; `db reset` and `db import` removed. See "Changed" and "Removed" below.

### Changed
- `sync` fetches heartrate over the same window as every other collection (from the last synced day, or 30 days back on first sync) instead of today only, in pieces of at most 30 × 24 hours because the heartrate endpoint rejects longer ranges; consecutive pieces do not share a boundary instant, so no sample is fetched twice. Days the ring synced while `oura-cli sync` did not run are no longer skipped; the unique `(timestamp, source)` index keeps re-fetched samples from duplicating.
- README "First five minutes" now leads with a concrete report sample,
  documents `login` → `doctor` → `sync` → `report` as the onboarding path,
  states plainly that `login` hides the token as you type, and adds a
  symptom → command recovery table.
- Text formatters moved from the repo root into `src/render/` (internal).
- Every data command runs through one runner that resolves the output format, opens and always closes the database, creates the API client and maps errors to exit codes. `sync` progress lines are printed together with the summary instead of streaming. `--no-color` now takes effect before any output (internal).
- Token resolution lives in `src/api/token.ts` and is shared by the API client and `doctor`; the two SQLite wrappers merged into `src/db/open.ts` (internal). A whitespace-only token is now rejected as missing instead of being sent as an empty bearer token.
- Every Oura collection is described once in `src/collections/`; table DDL, inserts and the sync loop derive from it. A test proves the derived DDL matches the shipped migrations (internal).
- **Breaking:** the seven per-collection commands (`sleep`, `readiness`, `activity`, `hr`, `spo2`, `stress`, `workout` × `today|date|week`) are replaced by `oura-cli fetch <collection> [--day D | --from A --to B | --days N]`. `sleep-periods` and `cv-age` are now fetchable too.
- `describe` and `manifest` are generated from the registered command tree, so they can no longer drift from the CLI; `manifest` examples that referenced a non-existent `--start` flag are gone.
- `docs/schemas/<collection>.json` are generated (`bun run schemas`) and checked by a test; added `sleep-periods.json` and `cv-age.json`.

### Removed
- `db reset` and the CSV importer it relied on (it read a hard-coded personal directory), and the `db import` alias of `sync`.
- `vo2max` no longer appears in `db stats`; the table was never populated. `db stats` now lists tables in registry order (`heartrate` fourth, `cardiovascular_age` last); key by `table`, not position.

### Added
- `oura-cli doctor` diagnoses token resolution (honoring `--token` like every
  other command), live token validity (skippable with `--offline`), local
  database health, and data freshness across sleep/readiness/activity in one
  pass. `ok` is true only when every check is clean — a warning is enough to
  clear "everything looks healthy". `nextStep` is the first non-ok check's
  fix, so it never recommends a command (like `sync`) that would just hit the
  same root cause (like an unreachable API) a check upstream already found.
  Both `table` and `json` output are supported; the JSON shape is published
  as `docs/schemas/doctor.json`.

### Fixed
- `fetch --day/--from/--to` and `db date` reject calendar-invalid dates such as `2026-02-30` with `BAD_ARGS` instead of sending them to the API or querying nothing. `db trends <days>` rejects anything but a positive integer instead of failing with `UNKNOWN` (`abc`) or silently returning nothing (`0`).
- An unknown `--format` is rejected for `fetch` too (it used to be silently accepted); `fetch` errors now render as text on a TTY and as JSON when piped.
- An unknown `--tz` / `OURA_TZ` is reported as `BAD_ARGS` with a hint instead of an `UNKNOWN` error from the date formatter.
- `fetch hr` and the heartrate step of `sync` now send `start_datetime`/`end_datetime` (UTC instants covering the requested local days in `OURA_TZ`), which is what the Oura heartrate endpoint takes; every other collection keeps `start_date`/`end_date`. Previously heartrate was queried with date parameters the endpoint does not define.
- The API client follows `next_token` and returns every page, so ranges longer than one page (heartrate over several days) are no longer silently truncated.
- Local-day boundaries are computed at local midnight instead of noon, so `fetch hr --day` on a DST transition day covers the whole 23- or 25-hour day rather than shifting by an hour (internal `localDateToUtcRange`, previously unused).
- Interactive `oura-cli login` now hides the Personal Access Token while it is
  typed and explains how to use `--token` safely in non-interactive contexts.
- `oura-cli report` now explains when no data is available and directs new
  users to run `oura-cli sync`, instead of showing an all-empty report table.
- Reports containing only sleep-detail data are no longer mistaken for empty
  reports and continue to show the available sleep metrics.
- `oura-cli db today` and `oura-cli db week` now explain when the local cache
  has no data for the requested range and point at `oura-cli sync`, instead of
  showing an all-dash table. JSON output is unchanged.
- `oura-cli sync` now says explicitly when it is a first sync backfilling the
  default 30 days, names the resolved date range for both first and
  incremental syncs, and prints a per-collection import count summary in
  table mode. JSON output gains an additive `import.isFirstSync` boolean.
- `OuraStressDay.day_summary`, `OuraWorkout.label` and `OuraSleepModel.type` are
  now typed `?: string | null`, matching the Oura OpenAPI spec (checked against
  1.37), which marks all three nullable and omits them from `required`. The
  declared types claimed a value is always present, so code reading them could
  assume one that never arrives. `importDaily` now maps an absent value to
  `NULL` explicitly instead of relying on `bun:sqlite` silently coercing
  `undefined`.
- `db week`, `db trends`, `db stats`, `report` and `sync` now compute "today"
  and every window boundary in the configured timezone (`--tz` / `OURA_TZ`);
  previously they used UTC and disagreed with `db today` around midnight.

## [0.4.5] - 2026-07-18

### Removed
- Dropped the unused `@typescript/native-preview` devDependency. The
  type-check now runs on the stable `typescript` compiler again: CI uses
  `bunx tsc --noEmit` in place of `bunx tsgo --noEmit`.

### Added
- CI now ships test runs to [flakiness.io](https://flakiness.io). `bun test`
  emits JUnit XML, the [official `flakiness` CLI](https://github.com/flakiness/flakiness-report)
  converts it to a Flakiness JSON Report (`--category bun`) and uploads to the
  `Laputa/oura-cli` project. Auth via GitHub OIDC — no
  `FLAKINESS_ACCESS_TOKEN` secret needed; the workflow grants `id-token: write`
  permission for the upload. Zero new runtime/dev deps; the CLI is installed
  ad-hoc via `curl https://cli.flakiness.io/install.sh | sh`.

## [0.4.4] - 2026-05-13

### Added
- README screencast (`assets/demo.webm`, ~270 KB) showing `--version`,
  `db today`, `db week`, the narrative `report`, and the agent-discoverable
  `describe` manifest. Generated reproducibly from `assets/demo.tape` via
  [VHS](https://github.com/charmbracelet/vhs); see CONTRIBUTING.md for the
  regeneration command. The `<video>` element renders inline on GitHub; the
  fallback link survives on npmjs.com where `<video>` is stripped.
- CONTRIBUTING.md "Regenerating the demo" subsection.

## [0.4.3] - 2026-05-13

### Changed
- Type-checker upgraded to TypeScript 7 via `@typescript/native-preview` (the
  Go-based `tsgo` binary). `typescript` devDep bumped to `^6.0.3` (current
  stable). CI now runs `bunx tsgo --noEmit` instead of `bunx tsc --noEmit`.
- `tsconfig.json` declares `types: ["bun", "node"]` explicitly so `tsgo`
  resolves ambient globals (`process`, `import.meta.dir`, `bun:test`).

## [0.4.2] - 2026-05-13

### Added
- `OpenClaw compatible` badge in the README and a matching `openclaw` keyword
  in `package.json`. Surfaces the existing `manifest`/`healthcheck` shapes that
  already integrate with the OpenClaw tool-registry.

## [0.4.1] - 2026-05-13

### Fixed
- Global flags (`--format`, `--token`, `--db`, `--tz`, `--no-color`) placed
  BEFORE the subcommand name are now hoisted to AFTER it before citty parses
  argv. Restores the v0.3.x flag-first form like
  `oura-cli --format json sleep today`. Regression introduced by the citty
  migration in v0.4.0.

## [0.4.0] - 2026-05-13

### Changed
- **Internal:** migrated CLI parsing from `commander` to `citty`. No CLI
  surface changes — same commands, flags, outputs, exit codes, and error
  envelope. Bundle size drops from ~153 KB to ~99 KB.
- Help text formatting differs slightly (citty's auto-generated help has
  a slightly different layout than commander's). All commands, flags, and
  positional args are described the same way.

### Removed
- `commander` dependency.
- `getGlobalOpts(command)` helper in `src/commands/helpers.ts` (no longer
  needed — citty passes args directly to each `run` function).

### Added
- `citty` dependency (already used by the sibling `kesha-voice-kit` project).
- `src/commands/common.ts` — shared `commonArgs` spec, `handleError`, and
  `applyNoColor` helpers spread into every leaf command.
- `src/commands/healthcheck.ts` and `src/commands/manifest.ts` — extracted
  from the inline definitions in `src/index.ts` for symmetry.

## [0.3.4] - 2026-05-13

### Fixed
- `oura-cli report` daily table: Sleep / Readiness / Activity / Steps
  columns now align under their headers. Previously, `chalk` ANSI codes
  inflated the byte count of coloured score strings, so `.padStart(...)`
  produced near-zero padding and adjacent scores ran together (e.g.
  `87 85 90` instead of separate right-aligned columns). The same bug
  affected the monthly bucket view.

## [0.3.3] - 2026-05-13

### Changed
- README refocused on the human reader: tagline, bullets, and "First five
  minutes" address terminal users first; automation/agents/MCP content moved
  to a single short section near the end.

### Build
- `release.yml` workflow re-enables `npm publish --provenance` now that the
  repository is public.

## [0.3.2] - 2026-05-13

### Changed
- All tests rewritten in a behavior-first style (Kent C. Dodds /
  Luca Rossi influence). No new behavioral coverage; the rewrite
  improves readability, drops internal-state peeks, and reorganises
  scenarios into nested describes. First release published via the
  tag-driven `release.yml` workflow.

## [0.3.1] - 2026-05-13

### Added
- `docs/ARCHITECTURE.md` documents the four-layer structure
  (`commands → api/db → lib`) and how to extend each layer. (#1, item 14)
- `.github/workflows/release.yml` — tag-triggered npm publish with provenance,
  GitHub Release creation with CHANGELOG-derived notes. Requires `NPM_TOKEN`
  repo secret. (#1, items 15 & 17)
- CI workflow gained a `tsc --noEmit` type-check step and an informational
  `npm audit --audit-level=high` step. (#1, item 16)
- CONTRIBUTING.md "Releasing" subsection documents the tag-driven flow.

### Removed
- Internal back-compat aliases `getWeeklyReport` / `formatWeeklyReport` /
  `WeeklyReportData` left over from v0.3.0. The package exports nothing
  internal, so these were dead code.

## [0.3.0] - 2026-05-13

### Changed (CLI surface)
- `oura-cli report weekly` is now `oura-cli report --period week` (default).
  `--period month` adds a 30-day report with weekly-bucket display.
  (#1, item 9). The old `weekly` subcommand is removed.
- `oura-cli db import` is now an alias of `oura-cli sync` — both run the same
  handler. (#1, item 8)
- Empty `200` response from the Oura API now throws `CliError('API_ERROR',
  'Empty response body from Oura API.')` instead of a raw JSON parse error.

### Added
- AJV-based test coverage for every `docs/schemas/*.json` file: validates
  JSON syntax, compiles against JSON Schema 2020-12, and asserts the
  describe-manifest shape against `describe.json`. (#1, item 10)
- Fixture-based tests for `OuraClient.fetch` error paths (401, 403, 429, 500,
  empty body, Bearer redaction). (#1, item 11)

### Renamed (internal API)
- `getWeeklyReport(db)` → `getReport(db, days)` in `src/db/report.ts`.
- `formatWeeklyReport(data, format)` → `formatReport(data, format, period)` in
  `src/format-report.ts`.
- Type `WeeklyReportData` → `ReportData`.

## [0.2.1] - 2026-05-13

### Added
- `CONTRIBUTING.md` — local setup, PR expectations, release flow (#1, item 13).
- `README.md` "Security" section — token storage, env exposure, telemetry
  statement (#1, items 19 & 20).

### Changed
- `describe.test.ts` — replaced per-element `.toContain` loops with sorted
  `.toEqual` for clearer diff on failure (#1, item 12).

## [0.2.0] - 2026-05-13

### Changed
- **BREAKING (typescript only):** `ErrorCode` is now a closed union of the
  documented codes (`BAD_ARGS`, `TOKEN_MISSING`, `TOKEN_INVALID`, `API_ERROR`,
  `DB_ERROR`, `UNKNOWN`). External code constructing `CliError` with a custom
  string code will fail to compile. Runtime behaviour for already-built code
  is unchanged. (#1, item 5)
- `exitCodeFor` is now an exhaustive `switch` over the closed union; future
  additions to `ErrorCode` require a corresponding branch.

### Added
- `describe` manifest now includes `compatManifestCommand: "oura-cli manifest"`
  so agents can discover the OpenClaw-compatible second manifest. (#1, item 6)
- README documents the two-manifest split under "Manifest formats".
- `getGlobalOpts(command)` helper in `src/commands/helpers.ts` walks the
  commander parent chain to the root program; api-command.ts and others now
  use it instead of `command.parent!.parent!.opts()`. (#1, item 7)

### Security
- API error messages now redact `Bearer <token>` and `"token":"<value>"`
  patterns and truncate bodies past 200 chars before printing. (#1, item 18)

## [0.1.3] - 2026-05-13

### Fixed
- `--token <pat>` global flag now uses the value as an inline token instead of
  trying to read it as a file path (#1, item 1).
- `--no-color` is now wired through to chalk and honors the `NO_COLOR` env
  variable; it was previously advertised in the `describe` manifest but never
  took effect (#1, item 2).
- `todayDate()` and `dateRange()` now use the configured/system timezone via
  `todayLocal(resolveDefaultTimezone())` instead of UTC-only `.toISOString()`,
  so users in non-UTC timezones get the correct "today" near midnight (#1,
  item 3).
- Single-day `start == end` API calls verified safe: `oura-cli sleep today`
  (which calls `client.fetch(endpoint, today, today)`) returns data correctly.
  No change needed to `api-command.ts` (#1, item 4).

### Note
- Several smells covered in the audit issue (#1) remain open for v0.2+:
  closed `ErrorCode` union, manifest documentation, commander chain helper,
  schema-validated test fixtures.

## [0.1.2] - 2026-05-13

### Fixed
- `oura-cli describe` now reports the real CLI surface. Data commands
  (sleep, readiness, activity, hr, spo2, stress, workout) advertise their
  `today | date <day> | week` subcommands instead of fictional `--start/--end`
  flags. `db` and `report` likewise list their real subcommands.

### Added
- `ManifestCommand.subcommands` field in the describe manifest, with a sibling
  `$def` in `docs/schemas/describe.json`.

## [0.1.1] - 2026-05-13

### Added
- `oura-cli healthcheck` — emits `{ok, version, latencyMs}` JSON for openclaw
  tool-registry compatibility.
- `oura-cli manifest` — emits openclaw-tool-registry-compatible package
  manifest (separate from `oura-cli describe` which targets generic agents).

### Fixed
- Restored compatibility with `tool-registry healthcheck` aggregator that
  expects `oura-cli healthcheck` to return parseable JSON.

## [0.1.0] - 2026-05-12

### Added
- Initial public release.
- Commands: `login`, `describe`, `sleep`, `readiness`, `activity`, `hr`,
  `spo2`, `stress`, `workout`, `sync`, `db`, `report`.
- TTY auto-detect for `--format` (table when interactive, JSON otherwise).
- Machine-readable error envelope with stable exit codes (0–4).
- JSON schemas for the `describe` manifest and all data-fetch outputs.
- Local SQLite cache at `~/.oura-cli/oura.db`.
- Auth via `oura-cli login`, `OURA_TOKEN`, `OURA_TOKEN_PATH`, or `~/.oura-token`.

[0.5.2]: https://github.com/drakulavich/oura-cli/releases/tag/v0.5.2
[0.5.1]: https://github.com/drakulavich/oura-cli/releases/tag/v0.5.1
[0.5.0]: https://github.com/drakulavich/oura-cli/releases/tag/v0.5.0
[0.4.4]: https://github.com/drakulavich/oura-cli/releases/tag/v0.4.4
[0.4.3]: https://github.com/drakulavich/oura-cli/releases/tag/v0.4.3
[0.4.2]: https://github.com/drakulavich/oura-cli/releases/tag/v0.4.2
[0.4.1]: https://github.com/drakulavich/oura-cli/releases/tag/v0.4.1
[0.4.0]: https://github.com/drakulavich/oura-cli/releases/tag/v0.4.0
[0.3.4]: https://github.com/drakulavich/oura-cli/releases/tag/v0.3.4
[0.3.3]: https://github.com/drakulavich/oura-cli/releases/tag/v0.3.3
[0.3.2]: https://github.com/drakulavich/oura-cli/releases/tag/v0.3.2
[0.3.1]: https://github.com/drakulavich/oura-cli/releases/tag/v0.3.1
[0.3.0]: https://github.com/drakulavich/oura-cli/releases/tag/v0.3.0
[0.2.1]: https://github.com/drakulavich/oura-cli/releases/tag/v0.2.1
[0.2.0]: https://github.com/drakulavich/oura-cli/releases/tag/v0.2.0
[0.1.3]: https://github.com/drakulavich/oura-cli/releases/tag/v0.1.3
[0.1.2]: https://github.com/drakulavich/oura-cli/releases/tag/v0.1.2
[0.1.1]: https://github.com/drakulavich/oura-cli/releases/tag/v0.1.1
[0.1.0]: https://github.com/drakulavich/oura-cli/releases/tag/v0.1.0
