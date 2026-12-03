// RSVP response validation. Pure (no DOM) so it is unit-tested in Node.
// MIRRORED in backend/Code.gs (Apps Script can't import this file) — keep both
// in sync; the backend re-validates everything the form checks.

export const MAX_DIETARY = 300;
export const MAX_CHINESE_NAME = 20;
const HAN_ONLY = /^\p{Script=Han}+$/u;

/**
 * @param {object} response  { attending: boolean, partySize, chineseName, vegetarian: boolean,
 *   halal: boolean, otherDietary, otherDietaryChecked?: boolean, parking: boolean|null }
 *   `otherDietaryChecked` is page-only: true with empty text is an error, false
 *   discards the text, absent (the backend) means "ticked if there is text".
 * @param {number} seats     seats offered on the invitation
 * @returns {{ ok: boolean, fields: Record<string,string>, value: object|null }}
 *   `fields` maps an invalid field name to a message; `value` is the normalised
 *   response to store (declines have every attending-only field cleared).
 */
export function validateResponse(response, seats) {
  const r = response || {};
  const fields = {};
  const maxParty = Number.isInteger(seats) && seats >= 1 ? seats : 1;

  if (typeof r.attending !== 'boolean') {
    fields.attending = 'Please let us know if you can make it.';
  }

  if (r.attending !== true) {
    return finish(fields, {
      attending: false,
      partySize: null,
      chineseName: '',
      vegetarian: false,
      halal: false,
      otherDietary: '',
      parking: null,
    });
  }

  let partySize = null;
  const n = typeof r.partySize === 'string' && r.partySize.trim() !== '' ? Number(r.partySize) : r.partySize;
  if (!Number.isInteger(n) || n < 1 || n > maxParty) {
    fields.partySize = maxParty === 1 ? 'Party size is 1 for this invitation.' : `Please choose between 1 and ${maxParty}.`;
  } else {
    partySize = n;
  }

  const chineseName = typeof r.chineseName === 'string' ? r.chineseName.trim() : '';
  if (chineseName && !HAN_ONLY.test(chineseName)) {
    fields.chineseName = 'Please use Chinese characters only.';
  } else if ([...chineseName].length > MAX_CHINESE_NAME) {
    fields.chineseName = `Please keep this under ${MAX_CHINESE_NAME} characters.`;
  }

  const vegetarian = r.vegetarian === undefined ? false : r.vegetarian;
  if (typeof vegetarian !== 'boolean') fields.vegetarian = 'Please tick or untick Vegetarian.';
  const halal = r.halal === undefined ? false : r.halal;
  if (typeof halal !== 'boolean') fields.halal = 'Please tick or untick Halal.';

  let otherDietary = r.otherDietaryChecked === false ? '' : typeof r.otherDietary === 'string' ? r.otherDietary.trim() : '';
  if (r.otherDietaryChecked === true && !otherDietary) {
    fields.otherDietary = 'Please tell us about the other dietary restriction.';
  } else if (otherDietary.length > MAX_DIETARY) {
    fields.otherDietary = `Please keep this under ${MAX_DIETARY} characters.`;
  }

  let parking = null;
  if (r.parking === true || r.parking === false) parking = r.parking;
  else if (r.parking !== null && r.parking !== undefined) fields.parking = 'Please choose yes or no.';

  return finish(fields, { attending: true, partySize, chineseName, vegetarian, halal, otherDietary, parking });
}

function finish(fields, value) {
  const ok = Object.keys(fields).length === 0;
  return { ok, fields, value: ok ? value : null };
}
