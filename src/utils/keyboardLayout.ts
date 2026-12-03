import { KeyboardLayoutPreset } from '../types';
import { mapCharToKeyCode } from './heatmap';

export interface KeyboardPresetMeta {
  id: KeyboardLayoutPreset;
  label: string;
  shortLabel: string;
  keyCount: number;
  showFunctionRow: boolean;
  showNavCluster: boolean;
  showNumpad: boolean;
}

export const KEYBOARD_PRESETS: Record<KeyboardLayoutPreset, KeyboardPresetMeta> = {
  '60': {
    id: '60',
    label: '60% Compact (61 Keys)',
    shortLabel: '60%',
    keyCount: 61,
    showFunctionRow: false,
    showNavCluster: false,
    showNumpad: false
  },
  '75': {
    id: '75',
    label: '75% Laptop (74 Keys)',
    shortLabel: '75%',
    keyCount: 74,
    showFunctionRow: true,
    showNavCluster: false,
    showNumpad: false
  },
  tkl: {
    id: 'tkl',
    label: 'TKL Tenkeyless (87 Keys)',
    shortLabel: 'TKL',
    keyCount: 87,
    showFunctionRow: true,
    showNavCluster: true,
    showNumpad: false
  },
  full: {
    id: 'full',
    label: 'Full 109-Key Deck',
    shortLabel: '109',
    keyCount: 109,
    showFunctionRow: true,
    showNavCluster: true,
    showNumpad: true
  }
};

export const KEYBOARD_PRESET_ORDER: KeyboardLayoutPreset[] = ['60', '75', 'tkl', 'full'];

const FUNCTION_ROW_CODES = new Set([
  'Escape',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12'
]);

const NAV_CLUSTER_CODES = new Set([
  'PrintScreen',
  'ScrollLock',
  'Pause',
  'Insert',
  'Home',
  'PageUp',
  'Delete',
  'End',
  'PageDown',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowRight'
]);

const NUMPAD_CODES = new Set([
  'AudioVolumeMute',
  'AudioVolumeDown',
  'AudioVolumeUp',
  'LaunchCalculator',
  'NumLock',
  'NumpadDivide',
  'NumpadMultiply',
  'NumpadSubtract',
  'Numpad7',
  'Numpad8',
  'Numpad9',
  'NumpadAdd',
  'Numpad4',
  'Numpad5',
  'Numpad6',
  'Numpad1',
  'Numpad2',
  'Numpad3',
  'NumpadEnter',
  'Numpad0',
  'NumpadDecimal',
  'NumpadEqual'
]);

export function isCodeInLayoutPreset(code: string, preset: KeyboardLayoutPreset): boolean {
  const meta = KEYBOARD_PRESETS[preset];
  if (!meta.showFunctionRow && FUNCTION_ROW_CODES.has(code)) return false;
  if (!meta.showNavCluster && NAV_CLUSTER_CODES.has(code)) return false;
  if (!meta.showNumpad && NUMPAD_CODES.has(code)) return false;
  return true;
}

export function countTestedCodesForPreset(
  testedCodes: Set<string>,
  preset: KeyboardLayoutPreset
): number {
  let count = 0;
  testedCodes.forEach((code) => {
    if (isCodeInLayoutPreset(code, preset)) count += 1;
  });
  return Math.min(KEYBOARD_PRESETS[preset].keyCount, count);
}

const SHIFTED_CHARS = new Set([
  '~',
  '!',
  '@',
  '#',
  '$',
  '%',
  '^',
  '&',
  '*',
  '(',
  ')',
  '_',
  '+',
  '{',
  '}',
  '|',
  ':',
  '"',
  '<',
  '>',
  '?'
]);

const LEFT_HAND_CODES = new Set([
  'Backquote',
  'Digit1',
  'Digit2',
  'Digit3',
  'Digit4',
  'Digit5',
  'KeyQ',
  'KeyW',
  'KeyE',
  'KeyR',
  'KeyT',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyF',
  'KeyG',
  'KeyZ',
  'KeyX',
  'KeyC',
  'KeyV',
  'KeyB'
]);

/**
 * Resolves the physical key code(s) needed to type the next expected character,
 * including the ergonomic opposite-hand Shift key when an uppercase or shifted
 * symbol is required.
 */
export function resolveNextGuideCodes(expectedChar: string | null): string[] {
  if (!expectedChar) return [];
  const primary = mapCharToKeyCode(expectedChar);
  if (!primary) return [];

  const needsShift =
    (expectedChar.length === 1 && expectedChar >= 'A' && expectedChar <= 'Z') ||
    SHIFTED_CHARS.has(expectedChar);

  if (!needsShift) return [primary];
  const shiftCode = LEFT_HAND_CODES.has(primary) ? 'ShiftRight' : 'ShiftLeft';
  return [primary, shiftCode];
}
