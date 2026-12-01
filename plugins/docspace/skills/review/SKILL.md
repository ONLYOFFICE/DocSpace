---
name: review
description: Quick review of the current branch against its parent branch in any DocSpace repo (client, server, buildtools, tests) — resolves the base automatically, reads every changed file whole, traces reachability, runs the repo's own hidden checks from its profile, and reports ranked findings. One reviewer, no fan-out; for a large or risky branch use review-deep instead.
argument-hint: "[<baseBranch>] [--save] [--fetch]"
---

# Review a branch against its parent

Read-only code review of everything the current branch adds on top of its base.
Never edits, never commits, never pushes — the output is findings.

Scope script (run from the repo root):
`node "${CLAUDE_PLUGIN_ROOT}/scripts/review/review-scope.mjs"`

## Step 0 — repo profile

Read `.claude/profiles/review.md` of the current repo, if it exists. It is the
repo-specific half of this skill:

- **Default** — `review-deep` when the repo's default review is the multi-agent one. Then, unless
  the user asked for a quick or one-reviewer review in so many words, invoke the
  `docspace:review-deep` skill with the same arguments and stop here; say in one line that this
  repo reviews with review-deep by default and that a quick review is available on request;
- **Checks** — the checks the diff will not show you (gate rules, headers,
  generated files, i18n, contract files), used in Step 4;
- **Commands** — the cheap targeted commands of Step 5 (linter, type check,
  the unit tests of a changed area);
- **Diff traps** — what in this repo's diff means the real change lives
  elsewhere (the client: a ui-kit version bump);
- **Report** — anything the report must add.

Read the rules the profile points to, and the repo's `CLAUDE.md`. Without a
profile, Step 4 is the repo's `CLAUDE.md` and the `.claude/rules/*.md` whose
`paths:` match the changed files, and the report header says "no review
profile".

## Step 1 — resolve the scope

```bash
node "${CLAUDE_PLUGIN_ROOT}/scripts/review/review-scope.mjs" [<baseBranch>] [--save] [--fetch]
```

Pass only a base branch and the flags from `$ARGUMENTS`; anything else in it is an instruction to
you, not an argument of the script.

The script prints, per repo: base branch + how it was resolved, merge-base,
commits, and the diffstat. Base resolution order:

1. `$ARGUMENTS` — an explicit branch name (`release/v4.0.0`)
2. `git config branch.<current>.reviewBase` — a base pinned for this branch
3. `reviewBase` in the repo's `.claude/review.json` or `.claude/review.local.json`
4. **auto-detect** — of every `release/*`, `hotfix/*`, `develop`, `master`,
   `main` ref (local and remote), the candidate whose fork point is closest to
   HEAD, i.e. leaves the fewest commits on our side. Ties go to the more
   specific pattern.

Useful flags: `--save` (pin the resolved base for this branch), `--fetch`
(refresh refs first — do this when the script warns the local base lags
origin), `--repo <path>`, `--diff`, `--max-diff-lines N`.

Sanity-check the auto-detected base against the runners-up the script prints.
If it picked something implausible, re-run with an explicit base rather than
reviewing the wrong range. **State the resolved base in your report** — the
whole review is relative to it.

## Step 2 — get the actual diff

```bash
git diff <base>...HEAD
```

Three dots — our side only, not the base's own movement. Check the profile's
**Diff traps** before judging a diff that is mostly manifests and lockfiles.

## Step 3 — read the changed files whole, then trace reachability

Never judge a hunk from the diff alone. For each changed file: read it in full,
then find out how it is actually reached.

- Who renders / calls this? Navigate with the language server when the session
  has one; otherwise grep the symbol across the repo.
- What inputs does it really get? Follow the producer — the code that builds the
  URL, the params, the props, the request DTO, the store value. A branch that
  looks unreachable in isolation is often always-taken in practice, and vice
  versa.
- Does a helper's predicate actually mean what its name says?
  (`includes("ai")` is not `=== AI_TOOLS`.)

This step is what separates a real finding from a guess. A condition ordering
bug, a dead branch, or a copy mismatch only becomes visible once you know the
real input shape. If you cannot establish reachability, say the finding is
unverified instead of asserting it.

## Step 4 — repo-specific checks the diff will not show you

Walk the profile's **Checks**. Most of them are enforced by a blocking gate
(pre-push hook, CI) that stays invisible until the push fails.

Also check the texts the branch writes — comments, commit messages, specs, the
PR description — against `/docspace:writing` (`references/claims.md`): a
number or an absolute word ("never", "always") that the code does not back is a
finding, and so is any AI attribution in a commit or PR text.

## Step 5 — verify mechanically

Run what is cheap and targeted — the profile's **Commands** over the changed
files; do not run the whole gate unless the diff warrants it. Report what you
ran and what it said — including "nothing was run" when nothing was.

If the changed code has no test and is unit-testable, say so and name the test
that would guard it. Payment, auth, and permission logic without a regression
test is worth calling out on its own.

## Step 6 — report

Ranked most severe first, in the language the user wrote in. For each finding:

- **Severity** — high (correctness/money/security/data loss), medium (behavior
  or UX wrong, design drift, brittle structure), low, nit.
- **Where** — a clickable `[file.tsx:42](path/file.tsx#L42)` link.
- **What breaks** — a concrete failing input, not a category. "`?amount=abc`
  passes the guard and charges the default $20" beats "input validation is
  weak".
- **The fix** — a short code block when it fits in a few lines.
- **Provenance** — mark a finding as pre-existing when the branch did not
  introduce it, and say why it is still in scope (it usually is when it shares
  the bug class the branch set out to fix).

Open with the scope (base branch per repo, size of the diff, the profile used)
and one honest sentence on whether the change does what it claims. Close with
which findings are merge blockers and which are follow-ups.

Do not pad the list. A finding you could not verify against real call sites is
either labeled as unverified or left out.
