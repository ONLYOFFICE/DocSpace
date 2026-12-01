---
name: review-deep
description: "Deep multi-agent review of a DocSpace branch in any repo (client, server, buildtools, tests) against the repo's own rules (`.claude/rules/*.md`, CLAUDE.md) and its specs, for correctness, performance and security: scope the diff against the right base, take the repo's scan hints, fan out isolated reviewers per lens and chunk, build the class matrices, verify every finding in the code, and report in a fixed format. Also the re-check after fixes, the author's self-review, the hand-over check of a finished branch, and saturation (two independent passes and an estimate of what is still unfound). The repo-specific half (scan, rule bundles, extra lenses, matrices, build, gate) comes from the repo's `.claude/profiles/review-deep.md`. USE FOR: deep review, review with agents, check my branch before I hand it over, hand-over check, re-check the fixes, find all the findings — in any language the user writes in. DO NOT USE FOR: a quick one-reviewer pass (docspace:review), fixing the findings (a separate request, except after a self-review or a hand-over check), a single-file question, a security-only or performance-only audit, running a test suite without a review (the repo's own skills for those, named in its profile)."
argument-hint: "[<baseBranch>] [re-check <review.md>] [self-review | hand-over [full] | saturation] [--worktree] [run tests]"
---

# Deep review of a branch

The review answers two questions: **does the branch follow the rules written in its repo**, and
**does it do what it claims without breaking something else**. Everything else — style taste,
alternative designs, "I would have written it differently" — stays out unless a rule backs it.

The review is read-only. Never edit product code, never commit, never switch branches, never touch
submodule checkouts or the user's running DocSpace. Fixing is a separate request; the exceptions are
the author's self-review and hand-over check of their own branch (§0, §8 "Self-review").

Report in the user's language. Section headings below are in English; translate them with the rest
of the report.

How to fix what a review finds, and when each check runs, is `references/fixing-findings.md` — read
it before a re-check, a self-review or a hand-over check. The report and the saved file are
`references/report-format.md`.

## Repo profile

Read `.claude/profiles/review-deep.md` of the current repo first. It is the repo-specific half of
this skill, and wherever it is more specific than this file, it wins. Its sections:

| Section | What it gives this skill |
|---|---|
| **Scan** | the command that scopes the diff and prints hints (base, merge-base, commits, files, rule signals, gate), its flags (`--worktree`, `--head`, `--since-review`, `--gate`), and per hint section when it turns into a finding (§1, §2) |
| **Rule bundles** | how the applicable rules are grouped into lens-A reviewers (§3 A) |
| **Extra lenses** | the repo's own lenses beyond B, D, E, G (contract, translations, specs, a sub-project's style) with when each applies and its checklist |
| **Lens additions** | repo-specific items for B, D, E, G (the hot paths of this stack, the security helpers that must be used) |
| **Cross-cutting matrix** | the columns of A0 (§3 A0) |
| **Class matrices** | the M table (§3 M) |
| **Build and tests** | the narrow build and style commands, the test commands, the environmental traps (§5, §6) |
| **Proving red** | how a fix's test is shown to fail without the fix |
| **Gate** | what stops a hand-over whatever the branch is, and the command that checks it |
| **Dependencies** | optional tools and what each one's absence degrades |
| **Do not report** | the repo's known noise |
| **Hand-over extras** | lines the repo adds to the Hand-over block, and where it keeps the block when its commit messages carry no body |

Where this skill and its references put something into a commit message (the Hand-over block, proving
red, "Not verified", findings left unfixed), a repo whose commit messages are a single subject line
(its `writing.md` profile) puts it into the PR description instead, and its reviewer reads it there.

The plugin's scope script is `node "${CLAUDE_PLUGIN_ROOT}/scripts/review/review-scope.mjs"` — a
profile is read as a plain file, so it calls it "the plugin's scope script" and this line gives the
path.

The plugin's version is `version` in `${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json`. The report
header and the Hand-over block carry it, since a repo's own scan does not see a change of the
plugin's half of the rules; a reviewer or a re-check that runs with another version than the block
names says so in its header. In the super-repo, `git log -G'"version"' --
plugins/docspace/.claude-plugin/plugin.json` gives the commit of each version, and `git log` of
`plugins/docspace` between two of them what moved.

**No profile:** the scan is the plugin's scope script with `--diff`, plus
`git diff --check <merge-base>`; lens A takes every `.claude/rules/*.md` whose `paths:` match a
changed file (and those without `paths:`), one reviewer per rule or per small group; there are no
extra lenses, no matrices beyond the ones B finds, and no gate. Say "no review-deep profile" in the
report header — a thinner review is never mistaken for a full one.

## 0. Which mode

- **First review** — nothing reviewed on this branch yet in this conversation, and the user gave no
  review file.
- **Re-check** — "the fixes are merged, check", "re-check", a path to a previous review `.md`, or an
  earlier review in this conversation. Go to §7 after §1.
- **Saturation** — "find all the findings", "why does every run find something new", "review until
  nothing is left". Go to §9.
- **Self-review** — the author's one-pass check of their own branch while it is being written. It runs
  when the user asks for it: a run of this skill with its reviewer agents is the user's call. Run it
  as a first review, against the base the reviewer will use, with the scan's worktree mode while the
  work is uncommitted. Only the end differs: §8 "Self-review". A finished branch gets the hand-over
  check below instead.
- **Hand-over** — the author's check of a finished branch before it goes to the reviewer. Two depths,
  both ending with the self-review's end, the gate, and the Hand-over block:
  - **light**, the default: the whole first review once (§1–§6: every lens, the matrices, the build).
    It costs about one review.
  - **full**, for a branch of more than ~1 500 added product lines or one with a multi-step operation
    (money, an external call, a claim held across steps), or when the user asks: the rules, A0, the
    matrices, the extra lenses and the build once, and the lenses B, D, E and G as §9's two independent
    passes on one frozen state, with the estimate of what is still unfound. It costs two to three
    times a review: say so when offering it.

  One pass finds about 55–60% of what is there (two passes on one server branch: 22 and 20
  findings, 12 in common), so the reviewer's own pass keeps finding what the
  author's skipped; on a large branch two passes and the estimate are what make a clean hand-over
  likely. Uncommitted work is checked as a tree; a commit of exactly that tree is the checked state,
  and until it is committed the tree exists only in the clone that ran the check.

One review covers **one sha** (or one tree, for uncommitted work). While fix rounds keep landing, a
fresh first review of the whole branch finds new things every time for two reasons that look the
same: bugs in the code the fix commits just added, and old code the earlier runs did not reach. §4
tells them apart (origin); the remedy is the process, not more reviewers: a full pass on a frozen
sha, all its findings fixed in one batch, the author's batch check on it, then §7 on the diff of that
batch only. A review or re-check with no blocker and no rule violation ends the review.

Arguments the user may pass in words: a branch other than the checked-out one, a base, "including
uncommitted changes" (→ the scan's worktree mode), "run the tests" (→ §6 runs, not just proposes).

### Review without memory

On the receiving developer's first review, run the §3 correctness pass in an isolated session. For
the author's light hand-over, isolate its one pass; for the full one, both §9 passes, each from the
other too. For a §7 re-check on either side, isolate its fresh reviewer.

- The coordinator checks the Hand-over block when there is one, fixes the base and sha/tree, and
  gives the reviewer the scope, applicable rules, requirements, code, diff and access to tests.
- Start a fresh worker with no inherited conversation or summaries: a subagent of the Agent tool,
  given only its brief. Keep prior review files, PR discussion, author responses, the Hand-over
  block, previous coverage and other reviewers' output out of its inputs and searches, and tell it
  not to read memory files. A subagent still receives the user's memory index and `CLAUDE.md`;
  Coverage says "subagent, memory index injected".
- Have the reviewer return findings, evidence and coverage before reconciliation. The coordinator
  then checks earlier IDs, base debt and accepted limitations, merges duplicates and follows up on
  uncovered paths.
- When no fresh worker can be started (no Agent tool), the pass is pending under "Not verified", and
  the Hand-over block names it.

## Dependencies — none of them is allowed to stop the review

A missing optional tool degrades one step; it never aborts the review. Every degradation is named in
the report header. The profile's **Dependencies** lists the repo's; always: no language server →
navigate by reading and grep, and mark blast-radius claims ("all call sites") unverified; no Agent
tool → the lenses run in the main context, which the header names as a degradation. A skill is
available only if it is in the session's skill list; an `Unknown skill` answer means "missing", not
an error to retry.

## 1. Scope the diff

Run the profile's **Scan**. Read its header and check:

- **The Hand-over block, first.** Reviewing someone else's branch, read the Hand-over block
  (`references/report-format.md`) of the PR description, or of the body of the branch's last commit
  (`git log -1 --format=%B <branch>`), before anything else.
  - **No block**: review as usual; the header says "no hand-over check", and the report has no
    "Missed by the hand-over check" section.
  - **A block**: check it yourself on the reviewed branch: `git rev-parse "<branch>^{tree}"` (quoted:
    PowerShell reads an unquoted `{tree}` as a script block) equals the block's final tree; the
    profile's gate passes on that branch; the block reports no open blocker or rule violation. When
    one of these fails, say so in one line and stop — the branch goes back to the author, unless the
    user asks to review it anyway, and then the header names the gap.
- **The base is right.** A `feature/*` cut from `develop` but scanned against `release/*` drags in
  half of develop. If the commit list holds commits that are obviously not this branch's work, re-run
  with an explicit base. **0 commits** — wrong branch or already merged: stop and say so.
- **The tree is clean**, or the user asked for the worktree mode. Say which one you reviewed.
- **No new file is left out.** A worktree diff sees tracked files only: offer the untracked files that
  belong to the branch for `git add` and re-scan once they are added.
- **The rules are the base's.** When the base changed, since the merge-base, a rule that applies to
  the branch or this repo's review tooling, the check runs on the base's copy: read the base's rule as
  `git show "<base>:./<path>"`. An author brings the base in first. Name the gap in the header — for
  someone else's branch it is a note, not a finding.
- **Earlier checks of the branch.** Earlier reviews, self-reviews or re-checks (saved files, a list in
  the PR description) are not a check of what you review: take from them their Coverage sections and
  the newest sha they covered — the branch's own commits after it were checked by no one.
- **Remember the reviewed sha.** Check it again before the report; if it moved, re-scan and say what
  the new commits changed.

Then read the commit messages: they are the branch's **declared intent**, the yardstick for scope
creep in §3, and claims to verify like code. Read the PR description too when it can be reached: the
next reviewer starts from it, so one that no longer describes the branch is a finding.

## 2. Scan output is hints, not findings

Every section of the scan is a cheap textual signal. Nothing from it goes into the report until it is
read in context; the profile's **Scan** says when each section becomes a finding. Always reported once
read: a whole-file line-ending flip, a conflict marker, an accidentally committed file (a review
`.md`, a log, an `.env`), AI attribution in a commit message.

## 3. Fan out reviewers

Load the language server first if the session has one. Then launch the reviewers that apply **in one
message** with the Agent tool (`general-purpose`), so they run in parallel. Skip a reviewer whose
area the branch does not touch. Each prompt is self-contained: base, merge-base, branch sha, the file
list for its area, the relevant scan hints, the rule files to read, and the return format below.

### Coverage — enumerate, do not sample

- **Chunk the deep lenses.** B, D, E and G each get at most ~1 500 added product lines per agent.
  Split by subsystem, not alphabetically — a sender with its worker, payload types with their
  helpers — so a chunk holds the code that interacts. One agent per chunk carries all four lenses for
  it; a small branch is one chunk, and still gets that agent and its matrices.
- **Every reviewer returns its coverage**: the files it read in full, and the ones it only skimmed or
  did not open. A skimmed file goes to a follow-up agent, or to "Not verified" — never silently
  counted as reviewed.
- **Every finding is a class, not an instance.** The reviewer names the pattern and sweeps the whole
  diff for it: `siblings` lists every other place with the pattern, each marked affected or fine.
- **Start where the last run did not look.** Files an earlier Coverage section names as skimmed or not
  opened go to the chunk reviewers as read-first, once the isolated pass has returned its own coverage.

**A0. Cross-cutting matrix** — when the branch adds or changes an endpoint, a route, or a write path
(a service method, a background job, an event handler, a store action that changes data). One row
per endpoint or write path, one column per cross-cutting check of the profile's **Cross-cutting
matrix**. Every cell is filled: `yes (path:line)`, `n/a (why)` or `missing` — a `missing` is a
finding. The report shows only the `missing` cells.

**M. Class matrices** — for the classes of defect that free reading misses on one run and finds on
the next. A matrix enumerates **every** instance in the diff and answers one question per row, so
within its class the result is complete. The profile's **Class matrices** gives the table; rows are
listed by a mechanical search (language-server references, or grep for non-symbol text), and the
agent returns the row count with the search it used, so a short matrix is visible as short. Always,
in every repo:

| Matrix | One row per | The cell answers |
|---|---|---|
| claims | each number, absolute word and statement of a dependency's behaviour the branch writes (comments, commit messages, specs, the PR description) | the constant or the test that makes it true; none → a finding (`/docspace:writing` `references/claims.md`) |
| after-action effects | each notification, socket, event, analytics or index call after the action took effect | is a failure caught so the action neither fails nor rolls back; is it built from the entry in the state it describes |
| catch blocks | each `catch` or error handler added or changed | is the error logged, rethrown, shown, or deliberately dropped with a comment; can a second fault replace the first |

When a finding turns out to be a class that has no matrix yet and can be enumerated, say so in the
report as a candidate row for the profile (the review itself edits nothing).

**A. Rules compliance.** The set of rules is **not** fixed here — it is every `.claude/rules/*.md`
whose `paths:` frontmatter matches a changed file, plus those without `paths:` that constrain the
code itself. The profile's **Rule bundles** groups them; a rule in no bundle gets its own reviewer, or
joins the bundle whose files it covers when it is short — never drop it. The reviewer reads the rule
file in full and checks against it, including its Definition of done or Checklist.

**B. Correctness and behaviour** — always:

- bugs on the changed lines: null paths, lost values, off-by-one, wrong cancellation, races, stale
  state, transactions, resources held across awaits;
- **scope creep**: every behaviour change the commit messages do not declare (a condition widened in
  a security check, a default changed) — not necessarily wrong, but it must be named;
- **blast radius**: for every changed member whose meaning changed, find its references and walk the
  call sites — access checks, sharing, mapping, sockets, stores, renderers. This is where the
  expensive findings are;
- **texts made untrue by the change**: the code changed and the text that describes it did not — API
  descriptions of every endpoint that reaches the changed member, comments elsewhere that state the
  old invariant, UI copy that describes the old behaviour, rules and specs;
- **claims the branch writes**: every guarantee in a new or changed comment, commit message, spec or
  PR description ("never", "always", "only", "at most", a duration, a count) checked against the code:
  true, true except for a window (name it), or false;
- **the other path of each change**: create vs update, the caller that relied on the old result, rows
  or settings written before the change, the success path and the opposite failure;
- **side effects after the primary action** must not fail it or roll it back; one built *from* the
  entry is built while the entry is in the state it describes;
- **values that cross a boundary**: a string against its column or field limit, characters vs bytes,
  a date converted to UTC twice or not at all, a configuration value at 0, negative, or above a
  framework limit;
- before calling a semantic flag a defect, read its documented meaning: when the code matches the
  documented intent and only the intent is debatable, it is a question, not a bug.

**D. Performance** — always, over the changed product files (not tests, not migrations, not
generated code):

1. Sort the files into **hot path** (runs per request, per listed item or per render of a list:
   access filters, list queries, mapping of lists, serialization, per-row loops, socket handlers,
   list rows and their selectors) and **the rest**.
2. The cheap list for all changed files: a remote call, a query or a cache lookup inside a loop over
   entries (N+1); a query without a page bound or an unbounded `IN (...)`; materializing before
   filtering; a new query shape with no supporting index; per-item allocations that could be hoisted;
   repeated work per render that a memo or a selector would keep; a new call on a hot path that adds a
   round-trip to every request. Add the profile's **Lens additions** for D.
3. Severity: a cost that grows with data on a hot path is a remark (a blocker only for clear O(n)
   round-trips per request on a list); off the hot path — omit unless gross. Every performance finding
   states the scale it matters at and that it is static analysis, not a measurement.

**E. Security** — always, over the changed product files and configs:

- **authorization**: every new or changed endpoint, action and service method checks access on the
  entry it actually acts on **before** acting; an id taken from the request is never used without that
  check (IDOR); a widened condition in access code is a security change even when the commit calls it
  a fix; a control hidden in the UI is not access control;
- **tenant isolation**: every new query filters by tenant; cache keys carry the tenant; background
  work restores the tenant and user it runs for;
- **anonymous, guest and public-link paths**: what a link-holder or guest can read or enumerate
  through the new code; tokens and passwords validated on every path, including the new one;
- **input**: length and count limits, enum checks, paging bounds; raw SQL; file names and paths from
  user input (traversal, zip slip); upload type and size checks;
- **outbound requests**: a user-supplied URL only through the repo's guarded client;
- **injection into output**: user values reaching HTML (`dangerouslySetInnerHTML`, template
  strings), letters, editor config, CSV/XLSX exports (formula injection), log lines;
- **secrets and crypto**: no tokens, passwords, keys or personal data in logs, responses, client
  bundles or local storage; nothing hardcoded; a CSPRNG for tokens;
- **audit**: a security-relevant action writes an audit event the way its neighbours do.

A security finding states the attacker (anonymous, link-holder, guest, user of another tenant, room
member with a lower role) and what they gain. Without a concrete attacker and gain it is a remark or
a question, not a blocker.

**G. Stateful and background processing** — when the branch touches queues, workers, retries,
leases, locks, timers, polling, event handlers or long-lived client state (the profile's **Scan** says
how they are found). For each loop, job and state transition:

- **termination**: every retry, requeue, poll and re-schedule path ends — by count, by an age window
  or by a terminal state;
- **more than one instance**: two hosts (or two tabs) run it at the same moment — is the item claimed
  atomically, can a lease expire while the work still runs;
- **shutdown and cancellation mid-step**: claimed work not started is handed back; in-flight work is
  awaited or abandoned cleanly (an unmounted component, a stopped host);
- **partial failure**: for each pair of writes, what a crash between them leaves behind;
- **fairness**: one slow or failing item cannot hold the others;
- **mixed versions**: data produced by the previous version during a rolling update is read, ignored
  or refused, never mis-handled.

**Extra lenses** — every lens of the profile whose condition the branch meets, with its checklist.

**Return format for every reviewer** (ask for exactly this):

```
- severity: blocker | rule | remark | question
  category: correctness | rule | performance | security | contract | translation | spec
  where: path:line
  rule: <rule file §section>, or [spec <capability> "<requirement>"] (or "—" for a correctness finding)
  what: one sentence
  pattern: the class this instance belongs to, in one line
  siblings: every other place in the diff with the same pattern — path:line affected | fine (why)
  scenario: concrete input/state → wrong result (for bugs), or the rule text it breaks
  fix: one sentence, for the class
  guard: a test or check that would fail for every instance of the class, or "none" (why)
  introduced_by_branch: yes | no (exists in the merge-base already)

coverage:
  read in full: path, path, ...
  skimmed or not opened: path (why), ...
```

Tell them: read the rule file in full before judging; navigate with the language server where there
is one; cite only code they have actually opened; do not edit anything; no praise section.

## 4. Verify before reporting

Reviewers over-report. For every finding, open the code at `where` yourself and confirm it:

- the line exists on the reviewed sha and says what the finding claims;
- the **scenario's input can reach that line**: trace the value back to where it is produced, not
  only forward to the sink. A blocker not traced from its input is a remark;
- `introduced_by_branch: no` → check it with git (`git log -S'<line>' <merge-base>..HEAD`, or the code
  in `git show <merge-base>:<path>`). Confirmed → no finding: in the first review it goes to "Base
  debt" when it is in a file the branch touches, and it stays a finding only when the branch makes it
  worse;
- `siblings` checked: open the places listed as `fine` too, and look for the pattern in the other
  reviewers' chunks. All affected places go into **one** finding;
- a rule finding cites a rule that really says that (open it, check the section); a spec finding
  quotes the sentence it breaks;
- a doubt whether the code keeps a rule the branch itself states is checked like a finding; it goes
  to "Questions" only when the branch states no rule for that case;
- duplicates merged; a finding that needs a product decision moved to "Questions";
- **Known limitations**: an item the PR description lists there, with its decision and reason, is
  not reported again without an argument the entry does not answer. A blocker or a rule violation is
  never accepted as a limitation;
- **Disclosed is not decided**: a finding is not dropped because a text of the branch discloses it,
  when the disclosed behaviour defeats the purpose of the fix;
- **Base debt, once**: in the first review, list the confirmed defects of the base in the files the
  branch touches. The author decides each once — fixed in the branch, or noted under "Base debt" of
  the saved review and the PR description. It comes back only when the branch makes it worse;
- **origin**: `git blame` the line and record the commit that introduced it. With an earlier review
  of this branch, each finding is **new code** (the commit is later) or **missed earlier**. The report
  gives both counts;
- **missed by the hand-over check / by earlier checks**: per finding on code that existed in the
  checked tree, why the check could not see it — no rule says so; a rule says so but no matrix or scan
  check enumerates it; the matrix was not built or short; every pass only skimmed the file; the check
  ran without a lens or on an older copy of the rules; the code was outside its scope — and the
  tooling change that would catch the class (a rule section, a matrix row, a scan check, or "none: one
  pass").

Drop what you cannot confirm. A short report of true findings beats a long one the user has to
re-check.

## 5. Build and style

The profile's **Build and tests**: build and style-check only what the branch touches, narrowly. A
running local DocSpace may lock shared outputs — report "not built" with the reason, do not stop the
user's processes. New warnings in the changed files are findings under the repo's style rule.

## 6. Tests

Name the suites that cover the changed area and give the exact command. Run them only if the user
asked; otherwise end the report with the command. Tell a flake from a regression by re-running the
single test and checking whether the changed code is on its path. A red test that encodes the **old**
behaviour the branch deliberately changed is a question for the user, not a regression.

## 7. Re-check mode

Input: the previous findings (a `.md` path, or the last review in this conversation). Take the
reviewed sha from the previous report's Coverage section and scope the batch since it (the scan's
`--since-review`, or `git diff <reviewed sha>..HEAD` restricted to the branch's own files).

1. For **each** previous item, read the current code at its place and classify: **Fixed** (how, with
   `path:line`), **Partially fixed**, **Not fixed**, or **Withdrawn** with evidence. Do not trust the
   commit message ("review fixes").
2. Review the batch diff with §3–§4 for **New** — a fix commit is where new bugs come from. For each
   fix ask: which paths share the changed code and were not the finding's subject; does it add a loop,
   a requeue or a fallback (§3 G "termination"); does it change what old data means; did it fix the
   **class** or only the cited line — run the finding's `siblings` again; does it come with a test
   proven to fail without it (the profile's **Proving red**); and run the matrices over the fix diff.
   Code that was there at the previous review and that it missed is reported only as a blocker or a
   rule violation; a remark there is one unnumbered line or nothing.
   A commit that moves or rewrites code is not read as a diff: the moved code is reviewed whole.
3. Give the fix batch to an isolated reviewer (§0 "Review without memory") with §3 B and G and the
   claims matrix over the texts the round wrote. This step is not skipped for a small round; when it
   could not run, the round has no verdict yet.
4. Re-evaluate findings dropped or accepted earlier when a fix changed the code around them.
5. An earlier finding that turns out wrong is withdrawn plainly, with the evidence a fix would need.
6. Re-read the texts the fixes may have made stale: earlier commit claims, comments, API texts, specs,
   the PR description.
7. When the previous review ran on an older copy of the rules or this skill, each lens, matrix or
   rule the newer copy added runs over the whole branch, not just the diff.
8. **The round's verdict.** Once the fresh reviewer of point 3 has run, with no blocker and no rule
   violation left open or new, the review ends: say so.

## 8. Report

Format, sections, IDs, what not to report, saving, the self-review's end and the Hand-over block:
`references/report-format.md`. Add the profile's **Do not report** and **Hand-over extras**.

## 9. Saturation mode

Asked to find **all** findings, say first that reading cannot guarantee that; what it can give is
completeness inside the enumerated classes (§3 M) and a measured estimate of the rest. Then:

1. **Freeze the sha** (or the tree, for uncommitted work). Every pass reviews it; nothing landing
   during the run is included. If the branch moves, finish on the frozen sha and leave the new
   commits to §7.
2. **Build every class matrix once.** Their rows are exhaustive, so they are not repeated per pass.
3. **Two independent full passes** of §3 B, D, E, G: two sets of chunk agents with different chunk
   cuts (by subsystem in one, by call path in the other), each isolated. Collect both before
   verifying each through §4.
4. **Match** the verified findings of the two passes by class and place. With `n1` and `n2` findings
   and `m` in common, the estimated total is `n1 × n2 / m` (capture–recapture); minus the union, it is
   roughly what is still unfound. With zero or very small overlap the estimate is unavailable. Use
   both coverage reports to target any unexamined paths; two empty findings lists alone give no
   estimate of missed defects.
5. **Stop** once the required paths and matrices are checked and the disagreements resolved. Report
   the union once, with the two counts, `m` and the estimate in the header.

Saturation costs two to three times a normal review; say so before starting. As the first pass of a
full hand-over check it also runs, once, the rules (A), A0 and the extra lenses. The author does not
stop at the report: the union is fixed in one batch, the batch check runs on it
(`references/fixing-findings.md` §6), and the Hand-over block records the two counts, `m`, the
estimate, the lenses and the matrices with their row counts.
