import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EASE_SMOOTH,
  fadeUpItem,
  MODAL_TRANSITION,
  modalBackdropVariants,
  modalPanelVariants,
  SPRING_KEYCAP,
  SPRING_PILL,
  SPRING_SNAPPY,
  staggerContainer,
  tabPanelVariants
} from './motion';

test('motion presets stay within crisp UI responsiveness budgets', () => {
  assert.equal(EASE_SMOOTH.length, 4);
  assert.equal(SPRING_SNAPPY.type, 'spring');
  assert.equal(SPRING_PILL.type, 'spring');
  assert.equal(SPRING_KEYCAP.type, 'spring');
  assert.ok((MODAL_TRANSITION.duration ?? 0) <= 0.3);
});

test('all Framer Motion variants define complete lifecycle states', () => {
  assert.ok('hidden' in staggerContainer && 'visible' in staggerContainer);
  assert.ok('hidden' in fadeUpItem && 'visible' in fadeUpItem);
  assert.ok('hidden' in modalBackdropVariants && 'visible' in modalBackdropVariants && 'exit' in modalBackdropVariants);
  assert.ok('hidden' in modalPanelVariants && 'visible' in modalPanelVariants && 'exit' in modalPanelVariants);
  assert.ok('hidden' in tabPanelVariants && 'visible' in tabPanelVariants && 'exit' in tabPanelVariants);
});
