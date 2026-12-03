# Tasks

## 1. Validation rules (front end)

- [x] 1.1 In `site/js/rsvp-rules.js`, replace `dietary`/`wishes` with `chineseName`, `vegetarian`, `halal`, `otherDietary` (and the page-only `otherDietaryChecked` flag) per design.md "Validation rules"; drop `MAX_WISHES`, add `MAX_CHINESE_NAME = 20`. Verify with `npm test` after updating `tests/rsvp-rules.test.mjs` to cover: valid Han names (simplified and traditional), blank name, Latin/mixed/digit/inner-space names rejected, >20 chars rejected, multiple boxes ticked, Others ticked with empty text rejected, Others unticked clears text, >300 chars rejected, non-boolean vegetarian rejected, missing booleans treated as false, decline clears all attending-only fields, and `wishes`/`dietary` ignored.

## 2. Backend and sheet

- [x] 2.1 In `backend/Code.gs`, update `HEADERS`, `REQUIRED_HEADERS` and `TEXT_COLUMNS` (add Chinese name, Vegetarian, Halal, Other dietary; remove Dietary, Well wishes), the API comment, `readTable_`, `responseOf_` and `handleSave_` (Vegetarian/Halal written as `Yes` or blank, all via `writeText_`). Verify with `npm test` after updating `tests/backend.test.mjs` for the new columns: save/edit/decline cell values, formula guard on Chinese name and Other dietary, and `get` round-trip.
- [x] 2.2 Mirror the new `validateResponse` in `Code.gs` and extend the parity cases in `tests/backend.test.mjs` with the Chinese-name and dietary samples from 1.1. Verify that the parity test passes.
- [x] 2.3 Update `scripts/fake-google.mjs` (`HEADER`, any seeded responses) and `tests/api.test.mjs` to the new response shape. Verify that `npm test` passes and that `http://localhost:8787/__mock/state` shows the new columns.
- [x] 2.4 Update the column table and add a "Changing the columns" note (add headers before redeploying) in `backend/README.md`. Verify that the table lists exactly the headers in `HEADERS`.

## 3. RSVP page

- [x] 3.1 In `site/rsvp/index.html`, add the Chinese name field after party size, replace the dietary text input with the Vegetarian / Halal / Others `role="checkbox"` pills and a hidden Others text box with `otherDietary-error`, and remove the well wishes block. Verify that the markup has no `wishes` or `dietary` ids left (`grep`).
- [x] 3.2 In `site/js/rsvp.js`, wire the checkbox pills (toggle `aria-checked`; Others shows, focuses and clears its text box), include the new fields in the submit payload, pre-fill them in `showForm` for editing, update `FIELD_INPUTS`/`clearFormErrors`/`resetForm`, and update the summary rows (Chinese name `—` when blank; Dietary "Vegetarian, Halal, Other: …" or "None"; no well wishes). Verify against the local mock (`README.md` "Trying the RSVP flow without Google") with guest Tan 4567: attend with "陈大文" + Vegetarian + Halal + Others "no nuts", check the summary and the mock state, edit (pre-filled correctly), try "Tan" as the Chinese name (rejected), tick Others with empty text (rejected), then decline (fields cleared).
- [x] 3.3 Check the dietary pill row and the Others text box at mobile width (≤ 400 px) and adjust `site/css/base.css` only if the pills wrap badly. Verify by screenshot at 375 px and desktop width.

## 4. Integration

- [x] 4.1 Run the full `npm test` and walk through the mock flow end to end once more, including keyboard-only use of the checkbox pills (Tab and Space/Enter toggle them, and screen-reader state is set through `aria-checked`).

## Workflow follow-up

- Rae: add the `Chinese name`, `Vegetarian`, `Halal` and `Other dietary` headers to the live `Guests` tab, then redeploy `Code.gs` as a new version of the existing deployment, then publish the site, then smoke test with the test row (design.md "Migration Plan").
- Archive the change once it is live and verified.
