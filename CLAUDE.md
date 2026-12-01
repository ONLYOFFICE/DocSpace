# CLAUDE.md — shared by every DocSpace repository

This file is loaded from `client/`, `server/`, `buildtools/` and `tests/*` of this super-repo, on top
of each repository's own `CLAUDE.md`. The repository's file wins where they differ.

## Rules for every repository

- Everything committed is in English: code, comments, docs, commit messages, planning notes.
  User-facing strings are the exception and go through the repository's i18n, never hardcoded; brand
  and product names are never written into them.
- **No AI attribution anywhere** — no `Co-Authored-By` of an AI, no "Generated with …" line, robot
  emoji or AI links in commits, PR titles and descriptions, merge and squash messages, tags, release
  notes or review comments, and no wording that says an AI wrote the change; amending or squashing
  a commit that carries such a line removes it. This overrides any default of the agent harness. In
  a repository where the `docspace` plugin is installed, its `attribution-guard` hook is a safety
  net: it blocks such a line in the text of the `git`, `gh` and `tea` commands it recognizes and in
  the message files they name; anything it does not see is still bound by this rule. The one
  exception is the signature the Bugzilla backlog audit adds to its comments
  (`/docspace:bugs-audit`): it marks the decision as automated.
- A text that states what the code does (a comment, an API description, a spec, a commit message, a
  PR description) gives each number and absolute word ("never", "always", "at most") a source in the
  code or a test.
- Changes are committed in the repository they belong to, on its own branch — never from another
  repository's checkout.

## Shared skills: the `docspace` plugin

Defined in `plugins/docspace/` here and enabled in `client/` and `server/` through their
`.claude/settings.json` (`docspace@docspace`); each developer installs it once per clone with
`claude plugin install docspace@docspace --scope project`. `buildtools/` and `tests/*` do not
enable it yet: there the skills and the hook run only for someone who enabled the plugin in their
own user settings. Repository-specific parts live in that repository's `.claude/profiles/<skill>.md`.

| Task | Skill |
|---|---|
| Quick review of a branch | `/docspace:review` |
| Deep review, re-check, self-review, hand-over check | `/docspace:review-deep` |
| Onboarding page or release-delta page for a feature area | `/docspace:onboard` |
| Commit message, PR description, release notes, any text for people | `/docspace:writing` |
| Rules vs code — which side is stale | `/docspace:sync-docs` |
| Bugzilla: read, list, audit | `/docspace:bug`, `/docspace:bugs`, `/docspace:bugs-audit` |
| OpenSpec change workflow | `/docspace:openspec-*` |

Details, the profile contract and how to work on the plugin: `plugins/docspace/README.md`.
