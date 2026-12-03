export type ArenaFontSize = 'compact' | 'standard' | 'large';
export type ArenaCaretStyle = 'line' | 'block' | 'underline';

export interface ArenaPreferences {
  fontSize: ArenaFontSize;
  caretStyle: ArenaCaretStyle;
  focusDimming: boolean;
  keyGuide: boolean;
  keyboardCollapsed: boolean;
}

export const ARENA_PREFS_STORAGE_KEY = 'kinetictype_arena_prefs_v1';

export const DEFAULT_ARENA_PREFS: ArenaPreferences = {
  fontSize: 'standard',
  caretStyle: 'line',
  focusDimming: true,
  keyGuide: false,
  keyboardCollapsed: false
};

export function loadStoredArenaPrefs(): ArenaPreferences {
  if (typeof window === 'undefined') return DEFAULT_ARENA_PREFS;
  try {
    const raw = window.localStorage.getItem(ARENA_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_ARENA_PREFS;
    const parsed = JSON.parse(raw) as Partial<ArenaPreferences>;
    return {
      fontSize:
        parsed.fontSize === 'compact' || parsed.fontSize === 'standard' || parsed.fontSize === 'large'
          ? parsed.fontSize
          : DEFAULT_ARENA_PREFS.fontSize,
      caretStyle:
        parsed.caretStyle === 'line' || parsed.caretStyle === 'block' || parsed.caretStyle === 'underline'
          ? parsed.caretStyle
          : DEFAULT_ARENA_PREFS.caretStyle,
      focusDimming:
        typeof parsed.focusDimming === 'boolean'
          ? parsed.focusDimming
          : DEFAULT_ARENA_PREFS.focusDimming,
      keyGuide:
        typeof parsed.keyGuide === 'boolean' ? parsed.keyGuide : DEFAULT_ARENA_PREFS.keyGuide,
      keyboardCollapsed:
        typeof parsed.keyboardCollapsed === 'boolean'
          ? parsed.keyboardCollapsed
          : DEFAULT_ARENA_PREFS.keyboardCollapsed
    };
  } catch {
    return DEFAULT_ARENA_PREFS;
  }
}

export function saveStoredArenaPrefs(prefs: ArenaPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ARENA_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

export function getArenaTypographySpec(
  fontSize: ArenaFontSize,
  isCode: boolean
): {
  textClass: string;
  lineHeightPx: number;
  viewportHeightPx: number;
  caretHeightPx: number;
  caretOffsetY: number;
} {
  if (fontSize === 'compact') {
    return {
      textClass: isCode ? 'text-[16px] sm:text-[18px]' : 'text-[18px] sm:text-[22px]',
      lineHeightPx: 40,
      viewportHeightPx: 124,
      caretHeightPx: 26,
      caretOffsetY: 7
    };
  }
  if (fontSize === 'large') {
    return {
      textClass: isCode ? 'text-[22px] sm:text-[26px]' : 'text-[26px] sm:text-[34px]',
      lineHeightPx: 56,
      viewportHeightPx: 172,
      caretHeightPx: 40,
      caretOffsetY: 8
    };
  }
  return {
    textClass: isCode ? 'text-[18px] sm:text-[22px]' : 'text-[22px] sm:text-[28px]',
    lineHeightPx: 48,
    viewportHeightPx: 148,
    caretHeightPx: 34,
    caretOffsetY: 6
  };
}
