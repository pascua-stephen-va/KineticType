import assert from 'node:assert/strict';
import test from 'node:test';
import {
  awardProfileXp,
  calculateRunXp,
  createFreshLevelOneProfile,
  getInitials,
  getRankTitleForLevel,
  getXpForNextLevel
} from './profile';

test('createFreshLevelOneProfile initializes signed-in user at Level 1 with 0 XP', () => {
  const user = createFreshLevelOneProfile('  Jordan Lee  ', 'jordan@example.com', 'emerald');
  assert.equal(user.isLoggedIn, true);
  assert.equal(user.name, 'Jordan Lee');
  assert.equal(user.email, 'jordan@example.com');
  assert.equal(user.level, 1);
  assert.equal(user.xp, 0);
  assert.equal(user.useDefaultPhoto, false);
  assert.equal(getRankTitleForLevel(user.level), 'Rookie');
  assert.equal(getInitials(user.name), 'JL');
});

test('awardProfileXp levels up cleanly across multiple thresholds', () => {
  const user = createFreshLevelOneProfile('Jordan Lee', 'jordan@example.com');
  const lvl1Threshold = getXpForNextLevel(1); // 120
  const lvl2Threshold = getXpForNextLevel(2); // 240

  const leveled = awardProfileXp(user, lvl1Threshold + lvl2Threshold + 35);
  assert.equal(leveled.level, 3);
  assert.equal(leveled.xp, 35);
  assert.equal(getRankTitleForLevel(leveled.level), 'Apprentice');
});

test('calculateRunXp returns positive XP proportional to typing volume and speed', () => {
  const lowRun = calculateRunXp(30, 85, 40);
  const highRun = calculateRunXp(100, 98, 250);
  assert.ok(lowRun >= 15);
  assert.ok(highRun > lowRun);
  assert.equal(calculateRunXp(0, 100, 0), 0);
});
