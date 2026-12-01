# Report, saved review, self-review and the Hand-over block

## Header and coverage

Header line: repo, branch, base, number of commits and files, the sha (or tree) reviewed, the
profile used ("no review-deep profile" when there is none), the `docspace` plugin version the review
ran with (`version` of the plugin's `.claude-plugin/plugin.json`), what was run (build / style / tests) and
what was **not** — "verified by reading the code, tests not run" when that is the case — the rules
copy the review ran with (the base's when you read the base's), and, with earlier checks of the
branch, the newest sha they covered.

Coverage line: how many chunks, the files no reviewer read in full (they also go to "Not verified"),
the class matrices built with their row counts, which findings you opened yourself versus took from a
reviewer's citation, in a re-check whether its fresh reviewer ran, and every degradation (a missing
tool, a lens run in the main context). Origin line: how many findings are in new code, how many were
missed earlier. A review that says nothing about coverage reads as complete when it was not.

## Sections

Omit empty sections:

```
## 🔴 Blockers         — data loss, security hole, regression, broken contract
## 🟠 Rule violations  — each with the rule file and §: [caching.md §2] …
## 🟡 Remarks          — real but not blocking
## ❓ Questions        — behaviour changes and debatable semantics that need the author's decision
## Missed by the hand-over check — only with a Hand-over block: per finding, why, and the tooling change
## Missed by earlier checks — no block, but earlier reviews of the branch: counts per cause, the tooling change
## Base debt          — first review only: defects of the base in the branch's files, to be fixed or noted once
## Not verified       — what stays unverified and what would verify it (a suite, a platform, a profile)
```

Per finding: a `[security]` / `[performance]` / `[translation]` / `[spec]` tag when that is its
category, a clickable `[path:line](path#Lline)` link, what is wrong, the concrete scenario, and the
fix — a direction for the class, not a patch. A fix that adds or keeps state (a claim, a cache entry,
a fallback) is written as what must hold ("the mark is released on every failure path"), not as code
to copy. Code snippets only when the line itself is the point. No scan tables, no "what was done
well" section — at most one line if something deserves it.

For a shared review, assign each finding a stable ID (R1, R2, ...). Keep existing IDs across rounds
and give new findings the next unused number. For a behavioural finding, state the observable result
that would close it, and record each new finding's origin.

Re-check report: **Fixed / Partially fixed / Not fixed / Withdrawn / New**, same per-item format, and
the round's verdict. The author records a response and evidence under each original item; the
receiving reviewer verifies them and records the verdict per item.

## Do not report

- formatting of generated files (lockfiles, generated API clients, migrations' designer files);
- anything already present in the merge-base, unless the branch makes it worse; the first review
  lists it under "Base debt" when it is in a file the branch touches, the other runs leave it out;
- an entry of the PR's "Known limitations", unless with an argument it does not answer;
- a previous item that is not fixed as New: it is Not fixed, under its old number;
- the same defect twice: one item per class, its other places listed in it;
- wording: a text is a finding when it states what the code does not do, not when it could read
  better;
- each claim of a commit message already pushed: one remark asks for the PR description to state it
  right, and the pushed message stays as it is;
- plus the profile's **Do not report**.

## The ending

End with the verdict and one line offering the next step. A review or re-check with no blocker and no
rule violation ends the review (a re-check once its fresh reviewer has run): say so; its remarks and
questions are the author's to fix with the batch check or to put under Known limitations, and no
further round is offered for them. Otherwise name each fix, check or decision that prevents closure,
by its ID, and offer to fix the blockers, run the named suites, or save the findings to a file. When
"Missed by the hand-over check" names tooling changes, offer them to the user too, as a change of
their own to the rules, the profile or the scan.

## Saving to a file

Save an external review to `<branch-name-with-dashes>-review.md` at the repo root (or the requested
path) and keep it untracked. Later rounds append to it: preserve the original findings, IDs, reviewed
sha and prior decisions; record the returned sha (or checked tree) once per batch. For example:

    R1. A reader with access to A sees both A and B. Expected list: [A].
    Author: changed the list filter. ReaderSeesOnlyAllowedFiles failed before and passed after.
    Reviewer: Fixed on <returned sha>.

End the file with a `Coverage` section the next run reads: the reviewed sha and date, the rules copy,
the matrices built with their row counts, the files no reviewer read in full, and the `Base debt` list
as decided, which the next runs take as exclusions.

## Self-review

The findings go back to the author, who fixes them before anyone else reads the branch. This mode and
the hand-over check are the ones followed by fixing without a separate request.

1. Fix every finding in one batch (`fixing-findings.md`), then run the batch check on it. When the
   batch fixed a blocker, offer the §7 re-check with its fresh reviewer. Uncommitted work has no fix
   commits: before fixing, save `git diff HEAD` to the scratchpad, so the batch check and a re-check
   can read the batch against it.
2. A finding whose fix would change behaviour or scope the user did not ask for goes to the user as a
   question, not into a silent fix.
3. Write what the self-review could not verify under "Not verified" in the commit message or the PR
   description (or in the commit message proposed to the one who commits).
4. Keep the author's internal findings separate from a colleague's shared review report; save
   private notes, when requested, as `<branch-name-with-dashes>-self-review.md`.
5. A remark or question the author decides not to fix goes into the PR description's "Known
   limitations", with the decision, the reason and who decided. A blocker or a rule violation is fixed,
   never listed there.

## Hand-over block

The hand-over check, and every later hand-over after a review round, ends with this block, written
into the PR description (or the message that hands the branch over) and into the body of the
branch's last commit, so the reviewer can check it before reading anything. When the author does not
commit, it goes into the commit message proposed to the one who does. It holds counts and coverage;
the only findings in it are the accepted ones under Known limitations.

```
Hand-over check
- checked tree: <tree id>; final tree: <tree id after the fixes>; date; base <base> at merge-base <sha>, rules of the base: yes; plugin docspace <version>
- passes: <light: one pass, n = .. | full: two independent passes n1 = .., n2 = .., in common m = ..,
  estimated unfound .. | review round <date>: n = ..>; all fixed in one batch
- batch check: scan hints answered; texts re-read; claims written: <n pinned by a test | n CODE-ONLY>;
  proven red: <n | not proven: why>; §7 re-check with its fresh reviewer: <.. new | not run: no blocker fixed>
- review without memory: <isolation method of each pass | pending: reason>
- lenses run: <light: all | full: A (rules: ..), A0, extra lenses, and B, D, E, G in both passes>;
  matrices with rows: <name = .., ...>
- open: 0 blockers, 0 rule violations; remarks and questions not fixed: under Known limitations
- gate: <the profile's gate command and result on the final tree>
- coverage: files no pass read in full: <list | none>
- not verified: <suites, platforms, profiles>

Known limitations
- <what>: <decision, reason, decided by>

Base debt
- <defect of the base in a file of the branch>: <fixed in <sha> | noted, decided by>
```

Add the profile's **Hand-over extras**. After a review round or a later batch the block is renewed,
not shortened: the whole template again, with `passes:` naming the round and the earlier block's
final tree kept as `previous final tree: <id>`. When the user declines the check, the block says so
in one line ("Hand-over check: declined by <who>"); the reviewer then treats the branch as having no
block.

The final tree is what was checked; the fixes of the check's own batch are part of it. A commit whose
tree equals the final tree is the checked state. Any other change after the block needs the block
again: the batch check of the change since the final tree, the gate included.

No AI attribution anywhere in the block, the PR description or the commits
(`/docspace:writing`, `references/commits-prs.md`).
