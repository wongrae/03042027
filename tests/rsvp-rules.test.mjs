import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateResponse, MAX_DIETARY, MAX_CHINESE_NAME } from '../site/js/rsvp-rules.js';

const attending = {
  attending: true,
  partySize: 2,
  chineseName: '陈大文',
  vegetarian: 1,
  halal: 0,
  otherCount: 0,
  otherDietary: '',
  parking: true,
};

const DECLINED = {
  attending: false,
  partySize: null,
  chineseName: '',
  vegetarian: 0,
  halal: 0,
  otherCount: 0,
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
    { attending: false, partySize: 3, chineseName: '陈大文', vegetarian: 2, halal: 1, otherCount: 1, otherDietary: 'nuts', parking: true },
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

test('several dietary head-counts can be set together, up to the party size', () => {
  const r = validateResponse({ ...attending, partySize: 4, vegetarian: 2, halal: 1, otherCount: 1, otherDietary: 'no beef' }, 4);
  assert.equal(r.ok, true);
  assert.equal(r.value.vegetarian, 2);
  assert.equal(r.value.halal, 1);
  assert.equal(r.value.otherCount, 1);
  assert.equal(r.value.otherDietary, 'no beef');
});

test('no dietary counts means no restrictions', () => {
  const r = validateResponse({ attending: true, partySize: 1, parking: false }, 2);
  assert.equal(r.ok, true);
  assert.equal(r.value.vegetarian, 0); // missing counts are 0
  assert.equal(r.value.halal, 0);
  assert.equal(r.value.otherCount, 0);
  assert.equal(r.value.otherDietary, '');
});

test('dietary counts must be whole numbers from 0 to the party size', () => {
  for (const bad of ['yes', 1.5, -1, 5, 'true']) {
    assert.ok(validateResponse({ ...attending, partySize: 4, vegetarian: bad }, 4).fields.vegetarian, `vegetarian ${String(bad)}`);
    assert.ok(validateResponse({ ...attending, partySize: 4, halal: bad }, 4).fields.halal, `halal ${String(bad)}`);
    assert.ok(validateResponse({ ...attending, partySize: 4, otherCount: bad, otherDietary: 'x' }, 4).fields.otherCount, `other ${String(bad)}`);
  }
});

test('the three counts together cannot exceed the party size', () => {
  const r = validateResponse({ ...attending, partySize: 2, vegetarian: 2, halal: 1 }, 4);
  assert.equal(r.ok, false);
  assert.ok(r.fields.dietary);
  assert.equal(validateResponse({ ...attending, partySize: 2, vegetarian: 1, halal: 1 }, 4).ok, true);
  // a count can't be more than the party, even alone
  assert.ok(validateResponse({ ...attending, partySize: 2, halal: 3 }, 4).fields.halal);
});

test('the old tick boxes still count: true is 1, false is 0', () => {
  const r = validateResponse({ ...attending, partySize: 2, vegetarian: true, halal: false }, 4);
  assert.equal(r.value.vegetarian, 1);
  assert.equal(r.value.halal, 0);
});

test('Others above 0 needs its text', () => {
  for (const blank of ['', '   ', undefined]) {
    const r = validateResponse({ ...attending, otherCount: 1, otherDietary: blank }, 4);
    assert.equal(r.ok, false);
    assert.equal(r.fields.otherDietary, 'Please tell us about the other dietary restriction.');
  }
});

test('Others at 0 discards its text', () => {
  const r = validateResponse({ ...attending, otherCount: 0, otherDietary: 'no nuts' }, 4);
  assert.equal(r.ok, true);
  assert.equal(r.value.otherDietary, '');
});

test('with no Others count (an old page), text means 1 and no text means 0, trimmed', () => {
  const { otherCount, ...old } = attending;
  const r = validateResponse({ ...old, otherDietary: '  no pork ' }, 4);
  assert.equal(r.value.otherDietary, 'no pork');
  assert.equal(r.value.otherCount, 1);
  assert.equal(validateResponse({ ...old, otherDietary: '' }, 4).value.otherCount, 0);
});

test('over-long Others text is rejected, not silently cut', () => {
  assert.ok(validateResponse({ ...attending, otherCount: 1, otherDietary: 'x'.repeat(MAX_DIETARY + 1) }, 4).fields.otherDietary);
  assert.equal(validateResponse({ ...attending, otherDietary: 'x'.repeat(MAX_DIETARY) }, 4).ok, true);
});

test('old fields (dietary, wishes) are ignored', () => {
  const r = validateResponse({ ...attending, dietary: 'x'.repeat(5000), wishes: 'x'.repeat(5000) }, 4);
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, attending);
  assert.equal(validateResponse({ attending: false, wishes: 'Sorry!' }, 2).value.wishes, undefined);
});

test('parking must be answered yes or no when attending', () => {
  assert.equal(validateResponse({ ...attending, parking: false }, 4).ok, true);
  assert.equal(validateResponse({ ...attending, parking: true }, 4).ok, true);
  for (const bad of [null, undefined, 'yes', 'maybe']) {
    assert.equal(validateResponse({ ...attending, parking: bad }, 4).fields.parking, 'Please choose yes or no.', String(bad));
  }
  assert.equal(validateResponse({ attending: false }, 4).ok, true); // declining is not asked
});

test('several problems are all reported together', () => {
  const r = validateResponse({ attending: true, partySize: 99, parking: 'maybe', chineseName: 'Tan', otherCount: 1 }, 2);
  assert.deepEqual(Object.keys(r.fields).sort(), ['chineseName', 'otherDietary', 'parking', 'partySize']);
});
