# Texts that state behaviour: every claim has a source

A code comment, an API description, a spec requirement or scenario, a proposal, a task list, a PR
description, a rule and a commit message all state what the code does. Reviews keep finding these
texts wrong more often than any single class of code defect: in two server branches reviewed in
November 2026, 8 of 20 and 6 of 19 findings were texts that did not match the code, most of them
promising more than it did. The texts were written from the design, and later fix rounds changed the
code under them.

## Checklist

- Every number, absolute word ("never", `SHALL`) and promised outcome has its constant, line or test (§1)
- A number is the value the code really hits, including a dependency's own limit or a fallback copy (§1)
- A claim true only within a window (until a pass, while a dependency answers) names it in the sentence (§1)
- A scenario's value (date, status, count) is the one a test asserts; text and code do not disagree (§2)
- After each fix round, every text it reaches (comments, API texts, specs, tasks, PR, commits) is re-checked (§3)
- A task is ticked only when done; a blocked one stays unticked with its reason or moves to a follow-up (§4)
- A commit message says "updated" only for what it updated, and is checked before it is pushed (§4)
- A citation names a member, not a line range, so it survives edits above it (§4)
- A number or absolute word a fix round writes names its test, or says CODE-ONLY; a library's behaviour, a test that shows it (§6)

## 1. A claim points at the code or the test that makes it true

- A number (a duration, a count, a limit, a date such as "yesterday"), an absolute word ("never",
  "always", "only", "at most", "exactly once", "no longer", `SHALL`) and a promised outcome each have a
  source: the constant, the line that decides it, or the test that asserts it. Look the source up
  before writing the sentence; a number is plain text, so search the code for it.
- The value that applies is the one the code really hits, including a dependency's own limit. Seen in
  review: a comment promised a 10 s timeout around a command that gave up after 5 s on its own; a spec
  said an answer "MAY be up to 15 minutes old" while a fallback copy kept it for an hour.
- A claim that holds only outside a window names the window in the same sentence: until the first
  background pass, while the dependency answers, until a cache entry expires, before a restart.

## 2. A documented value is the value a test asserts

Write the value of a scenario (the end date, the status code, the count) from the test that pins the
code, or write the test first. When the intended text and the code disagree, decide which one moves
before handing the branch over; never leave both.

## 3. Every fix round re-reads the texts it reaches

A fix changes behaviour that texts written in earlier rounds describe. After each round, list the
texts the branch wrote — comments, API descriptions of the endpoints the change reaches, specs,
proposals, task lists, the PR description, the claims of earlier commit messages, UI copy that
describes the behaviour — and re-check the ones the round's behaviour reaches, in the same round.
Seen in review: an endpoint's description kept "the call does not ask the external service" after the
change made the call ask it.

## 4. Status texts say exactly what was done

- A task is ticked only when it is done. A blocked task stays unticked with the reason, or moves to
  a follow-up list.
- A commit message says "updated" only for what it updated.
- A citation of code in a document names a member (`File.cs::Method`, `store.ts::getPayer`), not a
  line range: line citations go stale with every edit above them.
- A commit message is checked before it is pushed: once pushed it cannot change, so a review that
  finds it wrong can only ask for the PR description to say it right.

## 5. What the repository's scan gives

In the repository's own rule, when it has one (the server: `.claude/rules/claims.md` §5). The number
is kept here so that `[claims.md §N]` names the same section in both files.

## 6. A claim the fix writes is pinned in the same batch

- A number or an absolute word that a fix round adds to a comment, a spec or a commit message names,
  in the same batch, the test that pins it, or is marked CODE-ONLY. A statement about how a dependency
  behaves names a test that shows that behaviour; reasoning about the code is not a source.
- A test pins a value only if changing that value by one step makes it red: a threshold of 5 changed
  to 4 and to 6, a duration a unit shorter and longer. A test that stays green under the change pins a
  range; the text then states the range, not the value.
- Seen in review, each written by a fix round to answer a finding and corrected by the next: "up to 4
  requests" where a failed creation sent 6; "an error status is not counted", although the library
  recorded an outcome its predicate did not handle as a success.
