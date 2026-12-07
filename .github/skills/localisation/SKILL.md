---
name: localisation
description: Rules for user-facing copy in laa-inquests-external-ui. Use this when adding or changing page text, headings, labels, hints, error messages, option text, button text, page titles, templates, en.json or locales/constants.ts, and when writing tests that assert on text a user can see.
---

# Localisation

All user-facing copy lives in `src/infrastructure/locales/en.json`: page text, headings, page titles, labels, hints, button text, option/radio/checkbox text, table headings, status tags, visually hidden text, and validation/error messages. Copy is never hardcoded in templates, presenters, validators, formatters, use cases, client-side JS or `src/infrastructure/locales/constants.ts`.

`constants.ts` holds only non-copy values: limits, regexes, HTTP codes, timeouts, enum/code values, ids and allowed file types. Log `message:` strings are not user-facing and stay in code.

## Keys

- Group by journey and page: `pages.claim.<page>.*`, `pages.apply.<page>.*`.
- Form errors: `forms.<form>.errors.<ERROR_CODE>`, reusing the error code as the leaf key.
- Strings shared across pages go in `common.*` (`continue`, `errorSummaryTitle`, `delete`, ...). Reuse them rather than repeating a literal.
- Keys are camelCase; error-code leaves keep their code.
- Option lists keep only codes/ids in `constants.ts`. Option text and hints live at `...options.<CODE>.text|hint` and are resolved with `t()` when building the view model.

## Writing copy

- Whole sentences with `{placeholder}` interpolation (single braces). Never concatenate fragments, because word order differs between languages (Welsh).
- Interpolate limits from the numeric constant (e.g. `{max}`) so the message and the validation cannot drift.
- Never display upstream (API) message text. Map API codes to `en.json` keys, with an `en.json` fallback key for unknown codes.

## Using copy

- Templates: `{{ t("pages.claim.claimType.heading") }}`, including `pageHeading`/`pageTitle`. Templates stay logic-free.
- Presenters, validators and formatters (inbound adapter layer): import `t` from the project's `i18nLoader` and call it when rendering or validating, never at module load (`const MSG = t(...)` at top level), so a request-scoped translator can be swapped in later.
- Use cases and the domain return stable codes (e.g. `NO_OFFICE_SELECTED`), not copy, and do not import `locales/constants` or `en.json`. The presenter or validator maps the code to `t("forms.<form>.errors.<CODE>")` and builds `errorSummaries`.
- Client-side JS holds no copy. Render strings into `data-*` attributes from `t()` in the template.
- For messages the script fills in (e.g. a filename), render the sentence with the placeholder kept: `t("...", { filename: "{filename}" })`. The script only does the substitution. Text supplied by third-party widgets (MoJ multi-file upload, GOV.UK file upload) is passed through their config or macro parameters.
- Known exception: some use cases still return copy from `constants.ts` (`BEFORE_YOU_START_DECLARATION_ERROR`, `CLIENT_DECLARATION_ERROR`, `OFFICE_ACCOUNTS_ERROR`, `TOTAL_CLAIM_ERROR`, `SUBMIT_CLAIM_FALLBACK_ERROR`, `CLAIM_SUBMIT_ERROR`). Do not add to these. A follow-up ticket converts them to codes.
- i18next renders the raw key when a key is missing, so check each new key exists in `en.json` and view the page.

## Testing

- Unit and E2E tests assert on copy read from `en.json` (`import en from "#src/infrastructure/locales/en.json" with { type: "json" }`, or the Playwright `copy()` helper for interpolation), never a retyped literal or a value from `constants.ts`.
- Use case tests assert on codes, not text.
