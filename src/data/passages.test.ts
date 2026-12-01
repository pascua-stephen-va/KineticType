import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExtendedPassage,
  DIFFICULTY_META,
  getPassageBankLength,
  PASSAGES_BY_DIFFICULTY,
  pickNextRandomPassageSeed
} from './passages';

test('Extreme difficulty combines both symbols and numbers in every passage', () => {
  assert.equal(DIFFICULTY_META.extreme.title, 'Extreme Challenge');
  assert.match(DIFFICULTY_META.extreme.badge, /Symbols & Numbers/);
  assert.ok(PASSAGES_BY_DIFFICULTY.extreme.length >= 4);

  for (const snippet of PASSAGES_BY_DIFFICULTY.extreme) {
    assert.match(snippet, /[0-9]/, 'Extreme passage must include numbers');
    assert.match(snippet, /[!@#$%^&*()_\-+=\[\]{}|;:'",.<>?/~`\\]/, 'Extreme passage must include symbols');
  }
});

test('pickNextRandomPassageSeed always selects a different starting passage slot when multiple exist', () => {
  const bankLen = getPassageBankLength('medium');
  assert.ok(bankLen > 1);

  let prev = 0;
  for (let i = 0; i < 20; i++) {
    const next = pickNextRandomPassageSeed(prev, bankLen);
    assert.notEqual(next % bankLen, prev % bankLen);
    prev = next;
  }
});

test('buildExtendedPassage generates distinct opening words across consecutive randomized resets', () => {
  const bankLen = getPassageBankLength('extreme');
  const seedA = 0;
  const seedB = pickNextRandomPassageSeed(seedA, bankLen);

  const passageA = buildExtendedPassage('extreme', seedA, 60);
  const passageB = buildExtendedPassage('extreme', seedB, 60);

  const openingA = passageA.split(' ').slice(0, 6).join(' ');
  const openingB = passageB.split(' ').slice(0, 6).join(' ');

  assert.notEqual(openingA, openingB);
});
