# Bugzilla tooling

Read-only Bugzilla fetch + attachment download, plus the `/docspace:bugs`,
`/docspace:bug` and `/docspace:bugs-audit` skills of this plugin (each repo's
own `/fix-bug` builds on them). The committed code carries **no** host,
credentials, or personal data — everything personal is configured in your home
folder, outside every repository.

- `lib.mjs` — config resolution and REST helpers shared by the scripts.
- `bz.mjs` — list / show bugs, download attachments. Read-only.
- `audit.mjs` — backlog audit. The **only** code that writes to Bugzilla, and
  only through `apply --confirm` after a reviewed dry-run.

`<scripts>` below is this folder. The skills give its path; in a terminal it is
`~/.claude/plugins/cache/docspace/docspace/<version>/scripts/bugzilla` of the
installed plugin, or `plugins/docspace/scripts/bugzilla` of a DocSpace
checkout. The "Not configured" message and the audit's usage print it too.

## One-time setup (per person)

1. Copy the config template and fill in your values:

   ```bash
   mkdir -p ~/.config/docspace-bugzilla
   cp "<scripts>/config.example.json" ~/.config/docspace-bugzilla/config.local.json
   ```

   `BZ_HOME` moves the whole folder (config and audit runs) elsewhere. A
   config left from the client-only tooling
   (`client/.claude/scripts/bugzilla/config.local.json`) is not read any more:
   move it here, and its `runs/` next to it. Fields:
   - `host` — your Bugzilla base URL
   - `assigned` — your Bugzilla account email (default assignee for `/bugs`)
   - `keychainService` — macOS Keychain service name for the API key
   - `attachDir` — optional; where `--dump-attachments` writes (default:
     `~/.cache/docspace-bugzilla/attachments`, kept out of the repo)

2. Store your API key (Bugzilla → *Preferences → API Keys*) in the Keychain —
   it never touches disk in the repo:

   ```bash
   security add-generic-password -s bugzilla -a "$USER" -w '<your-key>'
   ```

   Non-macOS: set `BZ_API_KEY` instead. On Windows, as a user variable:

   ```powershell
   [Environment]::SetEnvironmentVariable("BZ_API_KEY", "<your-key>", "User")
   ```

   then restart the terminal / VS Code. The backlog audit needs an account
   allowed to change status, priority and whiteboard.

## Config resolution order

Env vars override the config file: `BZ_HOST`, `BZ_ASSIGNED`,
`BZ_KEYCHAIN_SERVICE`, `BZ_ATTACH_DIR`, `BZ_API_KEY`.

## Usage

```bash
node "<scripts>/bz.mjs"                        # your open bugs
node "<scripts>/bz.mjs" --component API --limit 10
node "<scripts>/bz.mjs" --show 82726 --dump-attachments
```

Or via the slash commands: `/docspace:bugs`, `/docspace:bug <id>`, and the
repo's own `/fix-bug <id>`.

### Backlog audit

```bash
node "<scripts>/audit.mjs"                              # usage + examples
node "<scripts>/audit.mjs" fields                       # instance values + components
node "<scripts>/audit.mjs" export --components Files,Rooms --sample 20 --name pilot
node "<scripts>/audit.mjs" plan --model "Claude Opus 5.5" # dry-run preview of every change
node "<scripts>/audit.mjs" apply --only <id> --confirm  # writes; re-reads each bug first
node "<scripts>/audit.mjs" suggestions                  # suggestions .md
node "<scripts>/audit.mjs" report                       # stdout + report.md
```

Every `export` creates a run folder `runs/<date-time>[-name]/` in
`~/.config/docspace-bugzilla/` (or `$BZ_HOME`); the other commands work on the
latest run unless `--dir` points at another. Runs hold Bugzilla data (names,
emails), so they stay outside every repository. Code and commit history are
read from the `client` folder of the DocSpace super-repo above the working
directory (`DOCSPACE_CLIENT_ROOT` overrides it). A run keeps `index.json`, `bugs.json`,
`decisions.json`, `actions.json`, `apply-log.json`, `suggestions.md` and
`report.md`.

For a parallel review (`/docspace:bugs-audit … agents=N`), `split --parts N` divides
`bugs.json` into `part-<k>.json` by component (a large one cut into chunks),
each agent writes
`decisions.part-<k>.json`, and `merge` joins them into `decisions.json`,
refusing a bug decided twice and listing bugs no part covered.

A bug is closed as fixed only after its scenario was replayed. Either an e2e
on mocks: the decision carries `e2e: {spec, commit}`, the commit subject says
`E2E: Bug <ID>: …` (never `Fix Bug`), `plan` adds the commit link to the
comment, and `apply` closes only once the commit is on an `origin` main line.
Or, where mocks cannot show it, the test portal: `portal.mjs` (`version`,
`api <METHOD> <path>`, `cookie` for a browser session) talks only to
`testPortal` from `config.local.json`, and the decision carries
`portal: {version, steps, result}`. The portal password is stored like the
API key:

```bash
security add-generic-password -s docspace-test-portal -a <portal user> -w '<password>'
```

(Windows / Linux: `BZ_PORTAL_PASSWORD`.) The session token is cached with mode
600 in `~/.cache/docspace-bugzilla/portal-token.json`.
`frontTeam` and `backendTeam` in `config.local.json` (the teams' Bugzilla
addresses - personal data, so local only; or `BZ_FRONT_TEAM` /
`BZ_BACKEND_TEAM`) feed the `front` / `backend` signals of `export` and limit
`assign_to`, which reassigns an open bug to the person who should fix it: a
`client` bug to someone in `frontTeam`, a `server` bug to someone in
`backendTeam`.

The review between `export` and `plan` (writing `decisions.json`) is done by
`/docspace:bugs-audit` — see its SKILL.md for the decision schema and evidence rules.
`export --sample/--batch` leave out every open bug whose last comment is an
audit comment (looked up in Bugzilla, so runs from another machine count too)
and the bugs of a run marked `files-only` (a run the user chose not to apply);
consecutive batches never review the same bug twice, and a reply after the
audit comment, a conflict, an error or a rejected decision brings the bug back
(`--include-reviewed` to override). `export` also flags `Revert` commits
(`Revert "Revert …"` is not one) and every id of a multi-id subject.
`plan` rejects a bug decided twice. `apply` refuses a plan made for another
host, skips a bug when a watched field (status, resolution, priority,
whiteboard, assignee) changed or someone else commented after the export
(`conflict`; a new CC is not one) or it already carries the change, never
touches a bug already `applied` in the log, and writes
`apply-log.json` after every bug, so it is safe to rerun or to resume after a
failure. Every reviewed bug gets a comment with the
finding, whatever the verdict (only high-confidence closes and quick fixes also
change fields), and every comment ends with
"— Generated with Claude Code (<model>)" — `plan` requires `--model`. Comments
are posted in Russian or English: `plan --lang ru|en`, or, run in a terminal
without the flag, `plan` asks on the console (the `/docspace:bugs-audit` skill asks with a
choice dialog instead). `plan` rejects a comment that is not in the chosen
language. `report.md` and `suggestions.md` stay in Russian and are split by
where the fix belongs (client, server, editors, ai-chat, ui-kit, other) — the
`side` the review set, not the Bugzilla component.

## Instance note

This Bugzilla ignores the `X-BUGZILLA-API-KEY` header — the key must go in the
`api_key` query param (the script handles this). Summaries are returned
HTML-entity-encoded and are decoded for display.
