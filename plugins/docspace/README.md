# docspace — Claude Code plugin shared by the DocSpace repositories

Skills, agents and hooks that work the same in every DocSpace repository (client, server,
buildtools, tests). What differs per repository stays in that repository, in
`.claude/profiles/<skill>.md`.

Why a plugin and not `DocSpace/.claude/`: Claude Code looks for skills and agents only up to the root
of the git repository it starts in, and `client/`, `server/` and `buildtools/` are repositories of
their own (submodules of this one), so a `.claude/` folder here is never seen from them. Settings
(`settings.json`, hooks) are not inherited from parent folders at all. A `CLAUDE.md` is — see the
`CLAUDE.md` next to this folder's parent.

## What it ships

| Skill | What it does | Profile it reads |
|---|---|---|
| `/docspace:review` | quick one-reviewer review of a branch against its parent | `review.md` |
| `/docspace:review-deep` | multi-agent review, re-check, self-review, hand-over check, saturation | `review-deep.md` |
| `/docspace:onboard` | onboarding page (Artifact) for a feature area, its release delta, the external short page | `onboard.md` |
| `/docspace:writing` | how commit messages, PRs, behaviour texts, documents and UI strings are written | `writing.md` |
| `/docspace:sync-docs` | rules (and further docs) vs code: which side went stale | `sync-docs.md` |
| `/docspace:bug`, `/docspace:bugs`, `/docspace:bugs-audit` | Bugzilla: read a bug, list bugs, audit the backlog | — |
| `/docspace:openspec-*` | OpenSpec workflows (propose, explore, apply, update, sync, archive, new, continue, verify, onboard) | — |

| Agent | Used by |
|---|---|
| `docspace:onboard-judge` | `onboard` copy review |
| `docspace:text-judge` | `writing` — a second read of any text for people |

| Hook | What it does |
|---|---|
| `attribution-guard` (PreToolUse, Bash/PowerShell) | blocks `git` commit/tag/merge/notes and `gh`/`tea` PR, issue, comment and release commands whose text or message file carries AI attribution |

Scripts: `scripts/review/review-scope.mjs` (base branch and scope of a review, any repo),
`scripts/bugzilla/*.mjs` (Bugzilla REST; setup in `scripts/bugzilla/README.md` — the personal config
lives in `~/.config/docspace-bugzilla/`).

## Profiles: the repo-specific half

Each shared skill reads `.claude/profiles/<skill>.md` of the repository the session runs in, before
anything else. A profile is plain Markdown with the sections the skill's `SKILL.md` lists under
"Repo profile"; it wins wherever it is more specific than the skill. No profile means the skill runs
in its generic mode and says so in its output. Keep a profile to what really differs — the checks,
commands, paths and sources of that repository — and link the repository's rules rather than copying
them.

Personal, untracked overrides for the review base go to `.claude/review.local.json`
(`{ "reviewBase": "release/v4.1.0" }`); a committed `.claude/review.json` holds repo-wide
`basePatterns`. Both are read by the plugin's `review-scope.mjs`, the scan of a repo whose profile
does not name its own; a repo with its own scan (server: `scan.py --base <base>`) takes the base the
way its profile says.

## Installing

Each repository declares the marketplace and enables the plugin in its committed
`.claude/settings.json` — today `client` and `server`; `buildtools` and `tests/*` do not yet:

```json
{
  "extraKnownMarketplaces": {
    "docspace": {
      "source": {
        "source": "git",
        "url": "https://git.onlyoffice.com/ONLYOFFICE/DocSpace.git",
        "ref": "release/v4.1.0",
        "sparsePaths": [".claude-plugin", "plugins"]
      }
    }
  },
  "enabledPlugins": {
    "docspace@docspace": true
  }
}
```

`ref` names the super-repo branch the plugin is taken from: without it Claude Code clones the
default branch (`master`), which carries the plugin only once a release reaches it. Keep it on the
release branch the repositories are on, and move it when they move to the next one.

Once the folder is trusted, Claude Code clones the marketplace, but a plugin enabled only in the
committed `.claude/settings.json` is not downloaded: each developer runs
`claude plugin install docspace@docspace --scope project` once per clone. Auto-update is off for a
marketplace of our own, so a new version arrives with `claude plugin update docspace@docspace` (or
**Update marketplace** on the Marketplaces tab of `/plugin`), then `/reload-plugins`; only a new
`version` in `plugin.json` counts as a new version.

`sparsePaths` keeps the clone to the plugin: without it, Claude Code before v2.1.295 also fetches
every submodule of the super-repo, within a 120-second clone limit.

Claude Code clones the marketplace with plain `git`, without a prompt, so git must reach
git.onlyoffice.com over HTTPS on its own: Git Credential Manager with a saved login
(`git config --global credential.helper manager-core` on Git for Windows 2.35+, `manager` on newer
ones; check with `git ls-remote https://git.onlyoffice.com/ONLYOFFICE/DocSpace.git HEAD`). Where it
cannot, load the plugin from the local super-repo for the session, as in "Working on the plugin"
below: `claude --plugin-dir ../plugins/docspace`.

## Working on the plugin

Run Claude Code against your local checkout instead of the installed copy:

```bash
claude --plugin-dir ../plugins/docspace    # from client/ or server/ of the super-repo
```

Skills reference their files through `${CLAUDE_SKILL_DIR}` and `${CLAUDE_PLUGIN_ROOT}` — never
through a path inside a repository, since the plugin runs from a cache. Bump `version` in
`.claude-plugin/plugin.json` with every change that should reach installed copies.

**OpenSpec skills** are generated by the OpenSpec CLI: the ten workflows client and server use
(propose, explore, apply, update, sync, archive, new, continue, verify, onboard). The text of some
skills depends on which workflows are enabled, so generate the whole set at once, at the version
pinned in client's `lefthook.yml`, with a throwaway global config so yours stays untouched:

```bash
export XDG_CONFIG_HOME=/tmp/openspec-cfg OPENSPEC_TELEMETRY=0
npx -y @fission-ai/openspec@<version> config set profile custom
npx -y @fission-ai/openspec@<version> config set workflows '["propose","explore","apply","update","sync","archive","new","continue","verify","onboard"]'
mkdir /tmp/openspec-gen && cd /tmp/openspec-gen && git init -q
npx -y @fission-ai/openspec@<version> init --tools claude --no-animation --force .
rm -rf <DocSpace>/plugins/docspace/skills/openspec-*
cp -r .claude/skills/openspec-* <DocSpace>/plugins/docspace/skills/
node <DocSpace>/plugins/docspace/scripts/openspec/plugin-names.mjs
```

The plugin ships no `/opsx:*` commands: the last step rewrites every `/opsx:<workflow>` in the generated
skills to the plugin skill that runs it (`/opsx:apply` → `/docspace:openspec-apply-change`).

The server's own `openspec-maintain` is not generated and stays in the server repository.

A repository that keeps its own copy of a generated skill (`.claude/skills/openspec-propose` and the
rest) or `.claude/commands/opsx/` is still "configured for Claude" in the CLI's eyes, and
`openspec update` keeps regenerating its copies there. The CLI looks for the generated skill names
only: the server's `openspec-maintain` does not count (checked with 1.17.0: no tool configured in
client or server).
