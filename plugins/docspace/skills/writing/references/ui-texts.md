# Strings the product shows

Labels, buttons, messages, tooltips, empty states, letters and notifications. How strings are stored
and passed differs per repo (client: locale JSON and `t()`; server: `.resx` and letter templates) —
the profile's **UI strings** says how. These rules hold everywhere.

## Never hardcoded

- A user-facing string goes through the repo's i18n, never inline in code.
- **Brand and product names are never written into a string** — not in code, not in the English
  value, not in a translation. They are passed as variables (client: `{{productName}}` through
  `getBrandName()`, `getConstName()`, `getCultureLabel()`), so a rebranded or white-labelled
  installation shows its own names.

## Words

- The product's own terms, the same word for the same thing on every screen, in every letter and in
  every language: a letter that says "Business plan" does not call it differently from the billing
  page. The profile's glossary, when the repo has one, is the reference.
- Plain verbs over capability framing: "Pay" over "Allows you to pay"; the button says what happens.
- A message says what happened and what the user can do next, without blame and without internal
  details (no status codes, stack traces, entity ids, field names).
- No puffery ("seamlessly", "in one click" when it is not one click).
- Sentence case unless the screen around it uses something else.

## Translatable

- One whole sentence per string: never glue a sentence from pieces in code — word order differs
  between languages. A value inside a sentence is a placeholder in the string, not concatenation.
- Placeholders and markup survive translation unchanged and untranslated; a sentence still reads with
  any value put in it (numbers that need plural forms use the i18n plural mechanism).
- Leave room: a German or Russian translation runs 30–40% longer than the English.
- A new string gets a translator comment when its context is not obvious from the key (where it is
  shown, what the placeholders hold).
- New keys go into English first; the other languages follow the repo's translation process.

## Checklist

- No hardcoded user-facing string; no brand or product name inside any string
- The same term for the same thing as elsewhere in the product
- One whole sentence per string; values as placeholders, plurals through the plural mechanism
- Messages say what happened and what to do next, without internal details
- Placeholders and markup intact in every language
