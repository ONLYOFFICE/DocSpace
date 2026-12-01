# Fixing review findings: the class, the other paths, a test

A review finding names one place. Fixing that place alone leaves the same defect in its siblings, to
be found by the next review, and a fix checked only against the finding can break the paths around
it. This file is the repo-independent part; a repo adds its own tools (how a test is proven red, its
scan's gate) in `.claude/profiles/review-deep.md`.

## 1. Fix the class

Name the pattern the finding is an instance of and find every other instance in the branch — the
references of the member, the same call shape in sibling modules, the same config, DTO, handler or
store family. Fix them all, or say in the commit message which ones were left and why.

## 2. Walk the other paths of the changed code

Create vs update (a field left out on update), the lookup the old behaviour served, rows, settings
and archives written before the change, the success path and the opposite failure. If the fix adds a
retry, requeue, poll or fallback, show where it ends.

## 3. Prove it with a test

Every behavioural finding gets a test that fails without the fix — and it is shown to fail (the
profile's **Proving red**: run it against the parent commit, or revert the fix's hunk and run it
again). Put the result in the commit message. A finding that cannot be tested here (environment,
timing, cost) says so in the commit message — after the decision behind it has been moved where a
unit test reaches it.

## 4. Close the class where it can be enumerated

When the finding's `guard` names a test that walks every instance (every field of the payload is
filled, every out-of-band publisher is listed, every new locale key exists in every language), add
that test instead of — or beside — the one for the cited place. A class closed by a guard does not
come back; a class fixed by hand does, from the next new instance.

## 5. Fix a review in one batch

Take all findings of one review (one sha) in one round and only then ask for the next review. Fixing
between review runs moves the sha under the review, and each run then finds the bugs of the previous
round's fixes mixed with what it missed before.

## 6. Check your own work; a review round ends at its fixes

This is the one schedule of self-reviews, hand-over checks and re-checks.

- **The batch check — every fix batch, run, not offered.** Minutes, no reviewer agents:
  1. the profile's scan over the batch, its gate passing, and each hint line answered — fixed, or
     "not a defect: why" in the commit message or the block;
  2. the texts the batch wrote or reaches, re-read against the code: each number and absolute word
     pinned by a test or marked CODE-ONLY, each statement of a library's behaviour by a test that shows
     it (`/docspace:writing` `references/claims.md`) — comments, API texts, specs, the PR description;
  3. the checklists of the applicable rules, and the class matrices over the batch diff;
  4. a behavioural fix proven red, or its commit says "not proven" and why; the reported case and the
     nearest case that must keep working are both exercised.
- **Before the first hand-over:** offer the hand-over check (`review-deep` §0 "Hand-over"). The light
  one is the default; offer the full one for a branch of more than ~1 500 added product lines or one
  with a multi-step operation, or when the user asks. One pass finds about 55–60% of what is there
  (two passes on one server branch: 22 and 20 findings, 12 in common).
- **A review round ends at its fixes.** Keep the reviewer's report and the reviewed sha. Fix every
  finding in one batch; under each ID record the change and its evidence, or the reason for another
  disposition. Run the batch check, write the Hand-over block for the new tree, and hand the branch
  back. The reviewer's next look is the re-check of that batch. When a review or re-check reports no
  blocker and no rule violation, the review ends: its remarks and questions are fixed with the batch
  check or written under Known limitations, and no further round runs for them.
- **After a batch that fixed a blocker:** offer the re-check with its fresh reviewer. When the code
  the batch affects cannot be bounded (a cross-cutting refactoring, a helper every path calls), offer
  the hand-over check again instead.
- **A new kind of state in a batch** — a cache, a lock, a fallback, a new class or module, a
  refactoring that moves code: the batch check reads that code whole.
- **The base first:** when the base changed rules or review tooling that apply to the branch, bring
  the base in before the check, then check the branch against what changed.
- **Every commit is in a check.** A commit made after the last check needs at least the batch check
  before the branch goes to review.

## 7. Reject a finding only with the evidence a fix needs

Read the code for every caller, entry kind and path the finding names, not for the one you know best.
An argument that covers part of the finding is not a rejection: say which part is right and fix that
part.

## 8. A suggested fix is a hint, not the fix

The review's "how to fix" names one way, written without walking the other paths. Derive the fix from
the class (point 1) and walk its failure paths — every step of a multi-step operation × (it throws,
the answer is unknown, the process stops after it, another instance takes over) — before writing it.
The code is yours whether it follows the suggestion or not.

## 9. Re-read the texts the round reaches and the ones it wrote

After the code and before the branch goes back: each number, absolute word and statement about a
dependency the round wrote, pinned or rewritten; then the texts of earlier rounds the round's
behaviour reaches — comments, API texts, specs, task lists, the PR description.

## 10. A miss of the hand-over check is a gap in the tooling

When a review lists findings under "Missed by the hand-over check", fixing the code closes the
branch, not the gap. Offer the user the tooling change it names (a rule section, a matrix row, a scan
check) as a change of its own.

## 11. What is not fixed is a decision, written down

A remark or question you decide not to fix goes into the PR description's "Known limitations", with
the decision, the reason and who decided; the entry states the effect as it is. A blocker or a rule
violation never goes there: it is fixed. Nor does a disclosure of behaviour that defeats the fix's
purpose.

## Checklist

- The class is fixed, not the cited line; an enumerable class is closed by a guard test (§1, §4)
- The other paths are walked: create and update, the old lookup, old data, the opposite failure (§2)
- Each behavioural fix has a test proven red, or its commit says why it cannot be proven here (§3)
- All findings of one review are fixed in one batch, and the batch check ran on it (§5, §6)
- Each ID of the reviewer's report has its change and evidence, or the reason for another disposition (§6)
- A rejected finding has the evidence a fix needs, for every caller and entry kind it names (§7)
- A suggested fix was derived from its class and walked through its failure paths (§8)
- Each number and absolute word the round wrote has its test or CODE-ONLY (§9)
- A remark or question not fixed is under Known limitations, with the decision, the reason and who decided (§11)
