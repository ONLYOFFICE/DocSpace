# Documents for people

Onboarding pages, release documents, rules, READMEs, guides and PR descriptions are read by people
who did not write the code and may not read it. They fail in two ways: they say more than the
product does, or they read as machine-written and need a second read.

## What it says

- **Observations, not assurances.** State what each reader sees and what happens; engineering
  guarantees and their reasoning belong in the rules, not in a page for non-developers.
- **Never embellish behaviour.** Describe exactly what the mechanism does and nothing more: a
  `mailto:` link "opens the mail client with the address prefilled", not "opens a ready letter".
  Plain wording may simplify — it may never upgrade what the product does.
- Every behavioural claim is backed by a rule, the code or a verbatim UI string (`claims.md`).
  Unverified behaviour: verify it, or write the weaker statement that is certainly true.
- UI wording is quoted as the product shows it, never retold approximately.
- **No instructions to the reader** in a page that explains the product ("make sure to", "update your
  articles"). A how-to is the exception, and says so in its title.

## How it reads

- Active voice, one thought per sentence, one form of address throughout, parallel structure in
  lists, chips and card titles.
- **The product's own words.** Every term is the product's word or one the text already introduced.
  No invented imagery ("rescue path", "safety net", "the heart of the section"), no coined shorthand
  a cold reader cannot resolve ("in the refusals" → "in the messages shown when an action is refused").
- **No meta-labels** about the text itself: "in one line:", "rule of thumb:", "TL;DR".
- **No clerical phrasing**: "the purchase was performed by" → "paid"; "allows you to pay" → "you pay".
- **No puffery and no AI rhetoric**: "seamlessly", "powerful", "not just X but Y", "Here's the
  thing", a closing sentence that restates the section, "it's worth noting", stacked hedges, lists of
  exactly three that exist for cadence.
- **Structure over prose.** An enumeration of three or more facts is a list or a table, not a
  paragraph. A section gets one short intro paragraph; when a second accumulates, its content wants
  structure.
- **A non-English text is written from the facts**, never translated sentence by sentence — literal
  translation is where calques and strained phrasing come from. Reuse the structure and the verbatim
  UI strings; write the prose anew.

## Second read

Before publishing, reread the plain text — no layout to hide behind — and rewrite every sentence that
needs a second read. For a longer text, the `text-judge` agent proposes rewrites for the clear
failures (see the `writing` skill); the user approves them before they are applied.

## Checklist

- Every behavioural claim has its rule, code line or UI string; nothing is upgraded
- UI strings are quoted verbatim
- No invented imagery, coined shorthand, meta-labels, clerical phrasing, puffery or AI rhetoric
- Enumerations are lists or tables; one intro paragraph per section
- A translated text was written from the facts, not translated line by line
- The plain text was reread once more before publishing
