# Design

## Context

- The page (`site/js/rsvp.js`) builds a response object, `site/js/rsvp-rules.js` validates it, and `backend/Code.gs` validates it again with a hand-kept mirror of the same rules. `tests/backend.test.mjs` checks that the two give the same results.
- The backend finds columns by header name (`HEADERS` / `REQUIRED_HEADERS`). If a required header is missing it throws, and every request fails. Column order doesn't matter, and extra columns are ignored.
- Choice controls on the form are styled `.pill-choice` buttons with ARIA roles (`role="radio"` + `aria-checked`), not native inputs. `.pill-choice[aria-checked="true"]` already has a selected style.
- No responses have been stored yet (see proposal), so no data migration is needed.

## Goals / Non-Goals

**Goals:**
- Keep the front-end and backend validation in step, with parity tests covering the new fields.
- The sheet stays easy to count: one column per dietary option.

**Non-Goals:**
- Dietary choices for each guest in the party, or a Chinese name for each guest. Both are one per invitation.
- Converting between simplified and traditional characters. Rae gets the name exactly as typed.
- Pre-filling the Chinese name from the sheet.

## Decisions

### API response shape
`save` sends, and `verify` / `get` return:
```
{ attending, partySize, chineseName, vegetarian, halal, otherDietary, parking }
```
`chineseName` and `otherDietary` are strings ("" when empty), and `vegetarian` and `halal` are booleans. `dietary` and `wishes` are removed.
*Alternative:* a `dietary: ["vegetarian","halal"]` array plus `otherDietary`. Rejected because flat booleans map one-to-one onto the sheet columns and the mirrored validator, and need no allow-list check.

### "Others" checkbox is a page-only flag
Whether "Others" is ticked lives only on the page. The validator accepts an optional `otherDietaryChecked`:
- `true` with empty text: error `otherDietary`.
- `false`: the text is cleared.
- not given (what the backend receives): non-empty text means Others was ticked.

The stored value never carries the flag. It is rebuilt on edit as `otherDietary !== ""`. This avoids a fourth column whose only job is to repeat what the text already shows.

### Validation rules (front end and backend mirror)
- **When attending:**
  - `chineseName` is trimmed. If non-empty it must match `/^\p{Script=Han}+$/u` and be at most 20 characters. Otherwise the error is `chineseName`: "Please use Chinese characters only."
  - `vegetarian` / `halal` must be booleans, and a missing value counts as `false`. Any other type is an error.
  - `otherDietary` is trimmed and at most 300 characters (reusing `MAX_DIETARY`).
- **When declining:** all of these fields are cleared, as for party size and parking today.
- **Script check:** Han-script matching (rather than a CJK block range) covers both simplified and traditional characters, and rejects Latin letters, digits, spaces between characters and punctuation. Apps Script's V8 runtime supports `\p{…}` regex escapes. A parity test confirms that both sides agree on samples such as "陈大文", "陳大文", "Tan", "陈 大文" and "陈1".

### Sheet columns
`HEADERS` gains:
- `chineseName: 'Chinese name'`
- `vegetarian: 'Vegetarian'`
- `halal: 'Halal'`
- `otherDietary: 'Other dietary'`

and loses `dietary` and `wishes`.

- Vegetarian and Halal are written as `Yes` or blank. A blank cell, rather than "No", keeps a COUNTIF on "Yes" simple and the sheet uncluttered.
- All new columns are text columns. They go through `writeText_`, which applies plain-text format and the formula guard.
- The old `Dietary` / `Well wishes` columns, if left in place, become ignored extra columns, so deleting them is optional.

### Form controls
- **Dietary:** three `.pill-choice` buttons with `role="checkbox"` and `aria-checked`, inside a fieldset with legend "Dietary restrictions (tick any that apply)". This reuses the existing selected style, so no new CSS is needed beyond wrapping the row.
- **"Others":** reveals a text input (`maxlength="300"`) beneath it, focused when it appears.
- **Chinese name:** a text input with `lang="zh"` and `autocomplete="off"`, labelled "Full Chinese name of main guest (optional)" with the hint "e.g. 陈大文". It sits after party size.
- **Removed:** the well wishes block, the `wishes` handling in `resetForm` / `showForm` / `FIELD_INPUTS` / `clearFormErrors`, and its summary row.

### Summary
- Rows: Attending, Party size, Chinese name (`—` if blank), Dietary, Parking.
- The Dietary row joins the ticked labels in a fixed order (Vegetarian, Halal, `Other: <text>`), or shows "None".

## Risks / Trade-offs

- [A page left open from before the deploy sends `dietary`/`wishes` but no `vegetarian`/`halal`, and the backend saves it with no dietary choices] → Deploy the site straight after the script. No guest has responded yet, and the guest can edit their RSVP afterwards.
- [Rae deploys the script before adding the headers, so every request fails] → `backend/README.md` and the tasks put "add headers" before "deploy". Running **Wedding → Check guest list** first surfaces a missing header immediately.
- [A guest's input method inserts a full-width space or a middle dot (·) between characters] → Surrounding whitespace is trimmed, but anything inside the name is rejected with a clear message. A middle dot is uncommon in Chinese names, and the guest can retype.
- [Parity drift between `rsvp-rules.js` and `Code.gs`] → Extend the existing parity test cases in `tests/backend.test.mjs`.

## Migration Plan

1. In the Google Sheet `Guests` tab, add headers `Chinese name`, `Vegetarian`, `Halal`, `Other dietary`. Optionally delete `Dietary` and `Well wishes`.
2. Paste the new `Code.gs` and deploy it with **Manage deployments → Edit → New version**, so the URL is unchanged.
3. Publish the site.
4. Smoke test with the test row: attend with a Chinese name and dietary choices, edit, then decline, checking the sheet cells at each step.

**Rollback:** redeploy the previous script version and site commit. The previous script needs the `Dietary` / `Well wishes` headers back, so keep those columns until the new version has been checked.
