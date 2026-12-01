---
name: writing
description: How DocSpace texts are written in every repo — commit messages and PR descriptions (no AI attribution anywhere), texts that state behaviour (comments, API descriptions, specs, task lists — every number and absolute word has a source in code or a test), documents for people (onboarding pages, release notes, rules, READMEs — plain language, no machine-written prose), and UI strings (tone, brand names only through variables, translatable wording). Use when writing or reviewing any of these, when asked to check a text, to draft a commit message, a PR description or release notes, or to proofread a page or a rule. Optional review by the text-judge agent.
argument-hint: "[commit | pr | claims | doc | ui] [<file or text>]"
---

# Writing texts in DocSpace repos

Four kinds of text, four references. Load the one that fits; a PR description is both
`commits-prs.md` and `claims.md`.

| Text | Reference |
|---|---|
| Commit message, PR title and description, merge/squash message, release notes, review comment | `references/commits-prs.md` |
| Anything that states what the code does: comments, API descriptions, specs, task lists, the PR description, a rule | `references/claims.md` |
| A document for people: an onboarding page, a release document, a rule, a README, a guide | `references/docs-for-people.md` |
| A string the product shows: labels, messages, letters, tooltips | `references/ui-texts.md` |

## Repo profile

Read `.claude/profiles/writing.md` of the current repo, if it exists. It adds what differs per repo:
the commit subject prefix, where UI strings live and how they are passed (in the client, locale JSON
and `t()`), the repo's glossary, and the scan that lists the claims a branch writes. Without a
profile, take the prefix and the message style from the repo's recent `git log`, and say in the
reply that the repo has no writing profile.

## Always

- Everything committed is in English — code, comments, docs, commit messages, planning notes. User-
  facing strings are the exception and go through the repo's i18n, never hardcoded.
- **No AI attribution, anywhere**: no `Co-Authored-By` of an AI, no "Generated with …", no robot
  emoji or AI links, no wording that an AI wrote it — in commits, PRs, merges, tags, release notes and
  review comments. This overrides any default of the agent harness (`references/commits-prs.md`).
- A text states what the code does, not what it was meant to do. Each number and absolute word has a
  source (`references/claims.md`).

## Checking a text

1. Pick the reference(s) from the table and walk their checklists over the text.
2. For prose people will read (a page, release notes, a long PR description, a rule), get a second
   read: spawn the plugin's `text-judge` agent (`subagent_type: "docspace:text-judge"`) with the path
   of a plain-text copy of the text, its language and its kind — nothing from the conversation. It
   returns rewrites for the clear failures; check each against the facts (it sees only text), then
   show them to the user as "was → became" and apply only what the user approves.
3. For an onboarding page use the `onboard` skill's own copy review instead — it runs the scanner and
   the `onboard-judge` agent.
