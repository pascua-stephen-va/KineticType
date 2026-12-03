import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildExtendedPassage,
  CODE_SNIPPETS_BY_LANGUAGE,
  DIFFICULTY_META,
  getPassageBankLength,
  PASSAGES_BY_DIFFICULTY,
  pickNextRandomPassageSeed
} from './passages';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz'.split('');
const RARE_LETTERS = ['j', 'k', 'q', 'v', 'w', 'x', 'y', 'z'];

test('Every non-custom difficulty covers all 26 letters A-Z including rare keyboard letters', () => {
  for (const diff of ['easy', 'medium', 'hard', 'extreme'] as const) {
    const bank = PASSAGES_BY_DIFFICULTY[diff];
    assert.ok(bank.length >= 10, `${diff} should have at least 10 passages`);
    const combined = bank.join(' ').toLowerCase();

    for (const letter of ALPHABET) {
      assert.ok(
        combined.includes(letter),
        `Difficulty "${diff}" is missing letter "${letter}"`
      );
    }

    for (const rare of RARE_LETTERS) {
      const count = combined.split(rare).length - 1;
      assert.ok(
        count >= 3,
        `Difficulty "${diff}" should test rare letter "${rare}" at least 3 times (found ${count})`
      );
    }
  }
});

test('Code Mode banks are expanded and collectively cover all 26 letters A-Z', () => {
  const allCode = Object.values(CODE_SNIPPETS_BY_LANGUAGE)
    .flat()
    .join(' ')
    .toLowerCase();

  for (const [lang, snippets] of Object.entries(CODE_SNIPPETS_BY_LANGUAGE)) {
    assert.ok(snippets.length >= 6, `Code language "${lang}" should have at least 6 snippets`);
  }

  for (const letter of ALPHABET) {
    assert.ok(allCode.includes(letter), `Code Mode is missing letter "${letter}"`);
  }
});

test('Extreme difficulty combines both symbols and numbers in every passage and covers all digits 0-9', () => {
  assert.equal(DIFFICULTY_META.extreme.title, 'Extreme Challenge');
  assert.match(DIFFICULTY_META.extreme.badge, /Symbols & Numbers/);
  assert.ok(PASSAGES_BY_DIFFICULTY.extreme.length >= 10);

  for (const snippet of PASSAGES_BY_DIFFICULTY.extreme) {
    assert.match(snippet, /[0-9]/, 'Extreme passage must include numbers');
    assert.match(snippet, /[!@#$%^&*()_\-+=\[\]{}|;:'",.<>?/~`\\]/, 'Extreme passage must include symbols');
  }

  const combined = PASSAGES_BY_DIFFICULTY.extreme.join(' ');
  for (const digit of '0123456789') {
    assert.ok(combined.includes(digit), `Extreme difficulty is missing digit "${digit}"`);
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
