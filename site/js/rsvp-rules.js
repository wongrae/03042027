// RSVP response validation. Pure (no DOM) so it is unit-tested in Node.
// MIRRORED in backend/Code.gs (Apps Script can't import this file) — keep both
// in sync; the backend re-validates everything the form checks.

export const MAX_DIETARY = 300;
export const MAX_CHINESE_NAME = 20;
const HAN_ONLY = /^\p{Script=Han}+$/u;

/**
 * @param {object} response  { attending: boolean, partySize, chineseName, vegetarian: number,
 *   halal: number, otherCount: number, otherDietary, parking: boolean|null }
 *   The three dietary numbers say how many people in the party have that restriction; together they
 *   can't exceed the party size. `otherCount` above 0 needs the `otherDietary` text; 0 discards it.
 *   A true/false for vegetarian/halal (the old tick boxes) counts as 1/0; an absent `otherCount`
 *   is 1 if there is text, else 0.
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
      vegetarian: 0,
      halal: 0,
      otherCount: 0,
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

  const vegetarian = count(r.vegetarian, partySize, maxParty);
  if (vegetarian === null) fields.vegetarian = `Please choose between 0 and ${maxParty}.`;
  const halal = count(r.halal, partySize, maxParty);
  if (halal === null) fields.halal = `Please choose between 0 and ${maxParty}.`;

  const text = typeof r.otherDietary === 'string' ? r.otherDietary.trim() : '';
  const otherCount = count(r.otherCount === undefined ? (text ? 1 : 0) : r.otherCount, partySize, maxParty);
  if (otherCount === null) fields.otherCount = `Please choose between 0 and ${maxParty}.`;
  const otherDietary = otherCount === 0 ? '' : text;
  if (otherCount > 0 && !otherDietary) {
    fields.otherDietary = 'Please tell us about the other dietary restriction.';
  } else if (otherDietary.length > MAX_DIETARY) {
    fields.otherDietary = `Please keep this under ${MAX_DIETARY} characters.`;
  }

  if (partySize !== null && !fields.vegetarian && !fields.halal && !fields.otherCount && vegetarian + halal + otherCount > partySize) {
    fields.dietary = `Dietary choices can't cover more than the ${partySize} in your party.`;
  }

  let parking = null;
  if (r.parking === true || r.parking === false) parking = r.parking;
  else fields.parking = 'Please choose yes or no.';

  return finish(fields, { attending: true, partySize, chineseName, vegetarian, halal, otherCount, otherDietary, parking });
}

/** A head-count of 0 to the party size (or the invitation's seats while the party size is unset); null if it isn't one. */
function count(value, partySize, maxParty) {
  const n = value === undefined || value === null ? 0 : value === true ? 1 : value === false ? 0 : value;
  const top = partySize === null ? maxParty : partySize;
  return Number.isInteger(n) && n >= 0 && n <= top ? n : null;
}

function finish(fields, value) {
  const ok = Object.keys(fields).length === 0;
  return { ok, fields, value: ok ? value : null };
}
