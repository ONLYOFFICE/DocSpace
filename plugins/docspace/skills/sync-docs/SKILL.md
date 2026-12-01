---
name: sync-docs
description: Compare the written knowledge about an area — the repo's .claude/rules and any further documents its profile names (client — Storybook docs/stories prose) — against the actual code, find which side went stale, and report the findings; fixes are applied only after the user approves them. Invoked without a named area it always starts by asking which rule to check — a menu of the rule files, never a scope picked on its own. Use when documentation and behavior are suspected to disagree, or after a behavior change shipped. Works in any DocSpace repo.
argument-hint: "<area or rule name>"
---

# Docs sync

Several places describe the same behavior and age independently: the
code, the `.claude/rules/*.md` files of the repo the session runs in,
and whatever further documents that repo keeps (the client: Storybook
prose in a separate repository). This skill finds where they disagree,
reports the findings, and — only after the user approves — fixes the
stale side in the right repository. Never edit anything before the
report is shown and answered.

The typical failure mode: a docs page keeps claiming an action is
role-restricted long after the code opened it to everyone.

## 0. Repo profile

Read `.claude/profiles/sync-docs.md` of the current repo, if it exists.
It names:

- **Documents** — the further documents to check beside the rules, where
  they live, and how to locate them (a clone of another repository, a
  locator script, the questions to ask when it is missing or on another
  release line);
- **Sources of truth** — rules that defer to an external source (a
  product spreadsheet) instead of the code;
- **Where fixes go** — which repository and branch each kind of document
  is fixed in.

Without a profile, the rules are the only documents, checked against
the code of this repo, and the report's first line says "no sync-docs
profile". Run the profile's locate step before §1, and name
in the report's first line every external document set with its path
and branch, so the reader knows which version it was checked against.

## 1. Collect the claims

- When neither the argument nor the request names a specific area or
  rule file ("compare the rules with storybook" names none), **the
  scope question is mandatory**: ask it with the interactive option
  dialog before opening a single file. Discovering that only one area
  looks relevant is research, not an answer — the dialog still runs,
  with that area as the first option marked "(Recommended)" and the
  reason stated in its description. A rule without a counterpart in
  the further documents is still checkable against the code, so it
  stays in the menu. Options are real rule files from `.claude/rules/`
  — the dialog holds four, so offer the most recently changed ones and
  let the built-in "Other" cover the rest. Never start a full sweep of
  every rule unless the user explicitly asks for it.
- Resolve the area from the argument: the matching rule file(s) in
  `.claude/rules/`, and the area's files among the profile's documents.
- Extract every checkable claim each document makes: "X is payer-only",
  "route Y redirects to Z", "component hides A when B". Skip pure
  style/convention notes — only behavior claims are checkable.

## 2. Verify each claim against the code

The code is the default source of truth. Exceptions are explicit: a
rule may name an external source that wins (the profile's **Sources of
truth**) — a mismatch there is a finding to report, never to
auto-resolve.

For each claim: find the deciding code (the getter, the guard, the
handler, the controller) and classify:

- **docs stale** — the code moved on, the document did not;
- **rule stale** — same, for the rule file;
- **both stale** — the code changed after both were written;
- **code suspect** — the documents agree with each other and disagree
  with the code; the code may be the bug. Report it, do not "fix" the
  documents to match a possible bug.

## 3. Report first

The report is an itemized list, never paragraphs of prose. Every item
follows the same three-line skeleton, each line opening with a bold
label that names its source — the reader must never have to guess
which side is speaking or which side is wrong:

1. **"<Document kind> claims:"** ("The rule claims:", "Storybook
   claims:") — the stale claim, quoted, then where it is written as
   clickable `[file:line](path#LN)` links. The label names the document
   kind; "claims" + the Fix line below make it unambiguous that this
   side is the wrong one.
   **"The code actually:"** — what really happens, with clickable
   file:line links. The code line states the truth.
   **"Fix in <document kind>:"** — the exact replacement wording,
   quoted, when it fits in a line or two; for a bigger rewrite, a
   one-phrase description of it (the full text is shown at the apply
   step, not in the report). Every item has a Fix line — a finding whose
   fix is only implied cannot be approved.

When the findings share a verdict, state it once above the list;
otherwise the verdict goes into the item. Claims that verified are one
counter line ("N claims checked, M verified"), never listed
individually. When everything verifies, that one line is the whole
report — stop there.

Then ask which fixes to apply — all, or per finding — and edit nothing
until the user answers.

## 4. Fix what was approved, in the place it belongs

- `.claude/rules/*.md` — edit here, in this repo.
- Documents of another repository — edit in that repository's checkout,
  as the profile's **Where fixes go** says, and tell the user the commit
  belongs there, on its own branch, not to this repo.
- Rules that defer to an external source of truth — report the
  mismatch to the user; the source is not ours to edit.
- **code suspect** findings go to the user as potential bugs, with the
  deciding code cited — never silently patched; where to route them (a
  review skill, a bug ticket) is the user's call.
