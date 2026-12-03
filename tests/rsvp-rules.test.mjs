import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateResponse, MAX_DIETARY, MAX_CHINESE_NAME } from '../site/js/rsvp-rules.js';

const attending = {
  attending: true,
  partySize: 2,
  chineseName: '陈大文',
  vegetarian: true,
  halal: false,
  otherDietary: 'no nuts',
  parking: true,
};

const DECLINED = {
  attending: false,
  partySize: null,
  chineseName: '',
  vegetarian: false,
  halal: false,
  otherDietary: '',
  parking: null,
};

test('a complete attending response is valid and normalised', () => {
  const r = validateResponse(attending, 4);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, attending);
});

test('attendance must be chosen', () => {
  for (const bad of [undefined, null, 'yes', 1]) {
    const r = validateResponse({ ...attending, attending: bad }, 4);
    assert.equal(r.ok, false);
    assert.ok(r.fields.attending);
    assert.equal(r.value, null);
  }
  assert.ok(validateResponse({}, 4).fields.attending);
  assert.ok(validateResponse(undefined, 4).fields.attending);
});

test('party size must be a whole number from 1 up to the seat count when attending', () => {
  for (const bad of [0, 5, -1, 2.5, 'abc', '', null, undefined, NaN]) {
    const r = validateResponse({ ...attending, partySize: bad }, 4);
    assert.equal(r.ok, false, `partySize ${String(bad)} should be invalid`);
    assert.ok(r.fields.partySize);
  }
  for (const good of [1, 2, 4, '3']) {
    assert.equal(validateResponse({ ...attending, partySize: good }, 4).ok, true, `partySize ${good}`);
  }
});

test('party size is capped by the invitation seats', () => {
  assert.equal(validateResponse({ ...attending, partySize: 2 }, 1).ok, false);
  assert.equal(validateResponse({ ...attending, partySize: 1 }, 1).ok, true);
  assert.equal(validateResponse({ ...attending, partySize: 1 }, undefined).ok, true); // unknown seats → 1
});

test('declining clears every attending-only field', () => {
  const r = validateResponse(
    { attending: false, partySize: 3, chineseName: '陈大文', vegetarian: true, halal: true, otherDietary: 'nuts', otherDietaryChecked: true, parking: true },
    4,
  );
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, DECLINED);
});

test('declining needs nothing else, and ignores invalid attending-only fields', () => {
  assert.deepEqual(validateResponse({ attending: false }, 2).value, DECLINED);
  assert.equal(validateResponse({ attending: false, chineseName: 'Tan', vegetarian: 'yes' }, 2).ok, true);
});

test('Chinese name accepts simplified and traditional characters, trimmed', () => {
  for (const name of ['陈大文', '陳大文', '欧阳娜娜', '林', '  李小龙  ']) {
    const r = validateResponse({ ...attending, chineseName: name }, 4);
    assert.equal(r.ok, true, `${name} should be valid`);
    assert.equal(r.value.chineseName, name.trim());
  }
});

test('Chinese name is optional', () => {
  for (const blank of ['', '   ', undefined, null]) {
    const r = validateResponse({ ...attending, chineseName: blank }, 4);
    assert.equal(r.ok, true);
    assert.equal(r.value.chineseName, '');
  }
});

test('Chinese name rejects anything but Chinese characters', () => {
  for (const bad of ['Tan', 'Tan Da Wen', '陈 Da Wen', '陈1', '陈 大文', '陈·大文', '陈大文!', 'ちん', '김']) {
    const r = validateResponse({ ...attending, chineseName: bad }, 4);
    assert.equal(r.ok, false, `${bad} should be invalid`);
    assert.equal(r.fields.chineseName, 'Please use Chinese characters only.');
  }
});

test('Chinese name is limited in length', () => {
  assert.equal(validateResponse({ ...attending, chineseName: '陈'.repeat(MAX_CHINESE_NAME) }, 4).ok, true);
  assert.ok(validateResponse({ ...attending, chineseName: '陈'.repeat(MAX_CHINESE_NAME + 1) }, 4).fields.chineseName);
});

test('several dietary boxes can be ticked together', () => {
  const r = validateResponse({ ...attending, vegetarian: true, halal: true, otherDietary: 'no beef', otherDietaryChecked: true }, 4);
  assert.equal(r.ok, true);
  assert.equal(r.value.vegetarian, true);
  assert.equal(r.value.halal, true);
  assert.equal(r.value.otherDietary, 'no beef');
});

test('no dietary boxes ticked means no restrictions', () => {
  const r = validateResponse({ attending: true, partySize: 1 }, 2);
  assert.equal(r.ok, true);
  assert.equal(r.value.vegetarian, false); // missing booleans count as unticked
  assert.equal(r.value.halal, false);
  assert.equal(r.value.otherDietary, '');
});

test('vegetarian and halal must be booleans when given', () => {
  for (const bad of ['yes', 1, null, 'true']) {
    assert.ok(validateResponse({ ...attending, vegetarian: bad }, 4).fields.vegetarian, `vegetarian ${String(bad)}`);
    assert.ok(validateResponse({ ...attending, halal: bad }, 4).fields.halal, `halal ${String(bad)}`);
  }
});

test('Others ticked needs its text', () => {
  for (const blank of ['', '   ', undefined]) {
    const r = validateResponse({ ...attending, otherDietary: blank, otherDietaryChecked: true }, 4);
    assert.equal(r.ok, false);
    assert.equal(r.fields.otherDietary, 'Please tell us about the other dietary restriction.');
  }
});

test('Others unticked discards its text', () => {
  const r = validateResponse({ ...attending, otherDietary: 'no nuts', otherDietaryChecked: false }, 4);
  assert.equal(r.ok, true);
  assert.equal(r.value.otherDietary, '');
});

test('without the page flag (backend), Others text is kept as given, trimmed', () => {
  assert.equal(validateResponse({ ...attending, otherDietary: '  no pork ' }, 4).value.otherDietary, 'no pork');
  assert.equal(validateResponse({ ...attending, otherDietary: '' }, 4).ok, true);
});

test('over-long Others text is rejected, not silently cut', () => {
  assert.ok(validateResponse({ ...attending, otherDietary: 'x'.repeat(MAX_DIETARY + 1) }, 4).fields.otherDietary);
  assert.equal(validateResponse({ ...attending, otherDietary: 'x'.repeat(MAX_DIETARY) }, 4).ok, true);
});

test('old fields (dietary, wishes) are ignored', () => {
  const r = validateResponse({ ...attending, dietary: 'x'.repeat(5000), wishes: 'x'.repeat(5000) }, 4);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, attending);
  assert.equal(validateResponse({ attending: false, wishes: 'Sorry!' }, 2).value.wishes, undefined);
});

test('parking is yes/no/unanswered, nothing else', () => {
  assert.equal(validateResponse({ ...attending, parking: false }, 4).ok, true);
  assert.equal(validateResponse({ ...attending, parking: null }, 4).ok, true);
  assert.equal(validateResponse({ ...attending, parking: undefined }, 4).ok, true);
  assert.ok(validateResponse({ ...attending, parking: 'yes' }, 4).fields.parking);
});

test('several problems are all reported together', () => {
  const r = validateResponse({ attending: true, partySize: 99, parking: 'maybe', chineseName: 'Tan', otherDietaryChecked: true }, 2);
  assert.deepEqual(Object.keys(r.fields).sort(), ['chineseName', 'otherDietary', 'parking', 'partySize']);
});
