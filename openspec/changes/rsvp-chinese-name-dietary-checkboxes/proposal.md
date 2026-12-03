# Proposal

## Why

Rae & Rayven need each attending invitation's main guest's full Chinese name (in Chinese characters), and dietary needs they can count, not free text to read one by one. The well wishes box is no longer wanted. No guest has RSVP'd yet, so the form and the sheet can change now with nothing to migrate.

## What Changes

- **New field: "Full Chinese name"**, asked only of attending guests. One per invitation, for the main guest. It is optional because not every guest has one, and it accepts Chinese characters only.
- **BREAKING (form and API): dietary becomes checkboxes** for the whole party: **Vegetarian**, **Halal** and **Others**. Any combination can be ticked. Ticking **Others** reveals a text box, which must then be filled in. Leaving every box unticked means no dietary restrictions. This replaces the free-text "Dietary restrictions / meal preference" field.
- **Removed: the "Well wishes" section**, from the form, the confirmation summary, the API and the sheet.
- **Confirmation summary**: adds a "Chinese name" row and shows dietary as, for example, "Vegetarian, Halal, Other: no nuts", or "None".
- **BREAKING (Google Sheet): new response columns.** `Chinese name`, `Vegetarian`, `Halal` and `Other dietary` replace `Dietary` and `Well wishes`. The new headers must be added to the sheet *before* the updated Apps Script is deployed, because the script refuses to run when a header it expects is missing.
- Declining guests are still asked only for attendance, so nothing else is stored for them.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `rsvp-flow`: the "RSVP form fields" requirement changes (adds a Chinese name field, dietary checkboxes and removes well wishes), and the confirmation summary in "Submitting a first response" changes to match.
- `guest-list`: "Responses are recorded on the invitation's row" now names the response columns, including separate Vegetarian, Halal and Other dietary columns and a Chinese name column.

## Impact

- **Page**: `site/rsvp/index.html` (form markup), `site/js/rsvp.js` (form state, pre-fill, summary), `site/js/rsvp-rules.js` (validation), and possibly `site/css/base.css` (checkbox styling).
- **Backend**: `backend/Code.gs` (headers, mirrored validation, reading and writing rows). The script has to be redeployed as a new version of the existing deployment, so the URL stays the same.
- **Google Sheet**: Rae adds 4 headers and can delete the old `Dietary` and `Well wishes` columns. `backend/README.md` setup table updated.
- **Tests and fakes**: `tests/rsvp-rules.test.mjs`, `tests/backend.test.mjs` (front-end and backend parity), `tests/api.test.mjs`, `scripts/fake-google.mjs`.
- **Rollout order**: sheet headers first, then the script deployment, then the site right after. Until the site is updated, a page left open would save without any dietary choices. That is acceptable because no guest has responded yet.
