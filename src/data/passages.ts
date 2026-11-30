import { CodeLanguage, Difficulty } from '../types';

export const CUSTOM_PASSAGE_STORAGE_KEY = 'kinetictype_custom_passage_v1';

export const DEFAULT_CUSTOM_PASSAGE =
  'Practice your own targeted prose, documentation, or tricky symbol sequences here. Paste any paragraph or code block into Custom Text to drill your cadence with zero friction.';

export const CUSTOM_PASSAGE_PRESETS: { id: string; label: string; text: string }[] = [
  {
    id: 'brackets',
    label: 'Brackets & Braces',
    text: 'const map = (arr: number[]) => arr.reduce((acc, n) => ({ ...acc, [n]: [n * 2, (n + 1)] }), {});'
  },
  {
    id: 'terminal',
    label: 'Terminal & Pipes',
    text: 'cat access.log | grep -E "50[0-4]|429" | awk \'{print $1, $7}\' | sort | uniq -c | sort -nr | head -n 20'
  },
  {
    id: 'punctuation',
    label: 'Punctuation & Numbers',
    text: 'In Q4 2026, latency dropped 42.8% (from 19.4ms to 11.1ms) across 1,024 edge nodes—meeting our 99.95% SLA!'
  }
];

export const CODE_SNIPPETS_BY_LANGUAGE: Record<CodeLanguage, string[]> = {
  typescript: [
    'export async function fetchMetrics<T>(url: string, signal?: AbortSignal): Promise<T> { const res = await fetch(url, { signal }); if (!res.ok) throw new Error(`HTTP ${res.status}`); return (await res.json()) as T; }',
    'type KeyStats = Record<string, { hits: number; errors: number; avgMs: number }>; const mergeStats = (a: KeyStats, b: KeyStats): KeyStats => ({ ...a, ...b });',
    'interface RateLimiter { readonly capacity: number; tryAcquire(tokens?: number): boolean; } const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));'
  ],
  python: [
    'def compute_wpm(correct_chars: int, elapsed_sec: float) -> int: return max(0, round((correct_chars / 5.0) / max(0.02, elapsed_sec / 60.0)))',
    'records = [r for r in sessions if r["accuracy"] >= 95 and r.get("difficulty") == "code"]; top = sorted(records, key=lambda x: (-x["wpm"], x["errors"]))[:10]',
    'async def sync_profile(uid: str, payload: dict[str, object]) -> bool: return await db.collection("users").document(uid).set(payload, merge=True)'
  ],
  json: [
    '{"keyboard": {"layout": "ANSI-109", "pollingHz": 1000, "nkro": true, "switches": ["blue", "brown", "red"], "debounceMs": 5}}',
    '{"schemaVersion": 1, "profile": {"name": "Alex", "level": 14, "xp": 420, "compete": true}, "bestWpm": {"easy": 112, "medium": 98, "hard": 84, "code": 79}}',
    '{"pipeline": {"steps": ["lint", "typecheck", "test", "build"], "env": {"NODE_ENV": "production", "CI": true}, "retries": 2}}'
  ],
  bash: [
    'git log --since="7 days ago" --pretty=format:"%h %an %s" | grep -iE "feat|fix" | head -n 15',
    'find src -type f -name "*.ts" ! -name "*.test.ts" -print0 | xargs -0 wc -l | sort -nr | head -n 10',
    'curl -fsSL -H "Accept: application/json" "https://api.example.dev/v1/health" | jq -r ".status // \\"unknown\\""'
  ]
};

export const CODE_LANGUAGE_META: Record<CodeLanguage, { label: string; short: string }> = {
  typescript: { label: 'TypeScript', short: 'TS' },
  python: { label: 'Python', short: 'PY' },
  json: { label: 'JSON', short: 'JSON' },
  bash: { label: 'Bash', short: 'SH' }
};

export const PASSAGES_BY_DIFFICULTY: Record<Exclude<Difficulty, 'code' | 'custom'>, string[]> = {
  easy: [
    'the quick brown fox jumps over the lazy dog while rhythm and cadence guide each intentional keystroke in high velocity focus and seamless fluidity',
    'every morning brings another chance to practice steady finger placement across the home row and build quiet speed without rushing your hands',
    'clear thinking and calm breathing help every writer turn simple words into clean lines of prose while keeping mistakes low and flow high',
    'light travels fast across open water when early winds sweep over the harbor and guide small wooden boats back toward the stone pier'
  ],
  medium: [
    'programmers and digital authors compose modern software through clear logical thinking concise declarations and deep cognitive motor memory',
    'speed and precision converge when every movement of your hands balances tactile feedback with rapid visual verification across the terminal screen',
    'typing with disciplined consistency reduces cognitive friction allowing ideas to flow smoothly from consciousness directly into clean architectural design',
    'mechanical switches register actuation halfway down the stem giving experienced typists immediate physical confirmation before bottoming out on the plate'
  ],
  hard: [
    'const metrics = { wpm: 112, accuracy: 98.4, nkro: true }; // verify 109-key scan-codes @ 1000Hz polling rate!',
    'In 2026, low-latency USB-C controllers (1ms polling) eliminated 99.7% of matrix ghosting across multi-key chords: Ctrl+Shift+Enter & Alt+Tab.',
    'SELECT session_id, net_wpm, error_rate FROM benchmarks WHERE elapsed_sec >= 60 AND consistency > 92.5 ORDER BY net_wpm DESC;',
    'Keycap tolerances (+/- 0.05mm) & PBT double-shot legends endure 50M+ actuations—delivering crisp acoustic resonance at 62g spring force!'
  ]
};

export const DIFFICULTY_META: Record<
  Difficulty,
  { title: string; badge: string; description: string }
> = {
  easy: {
    title: 'Standard English',
    badge: 'Top 200 Words',
    description: 'Natural cadence test comprising common high-frequency English vocabulary.'
  },
  medium: {
    title: 'Technical Prose',
    badge: 'Standard Lexicon',
    description: 'Balanced cadence test comprising engineering terminology and fluid syntax.'
  },
  hard: {
    title: 'Symbols & Numerals',
    badge: 'Punctuation & Numbers',
    description: 'High-precision gauntlet testing shifted symbols, numerals, and brackets.'
  },
  code: {
    title: 'Code Mode',
    badge: 'TS / Python / JSON / Bash',
    description: 'Real developer syntax testing braces, brackets, pipes, quotes, and operators.'
  },
  custom: {
    title: 'Custom Passage',
    badge: 'User-Supplied Text',
    description: 'Targeted practice mode running your own pasted prose, notes, or code snippets.'
  }
};

/**
 * Normalizes pasted custom text so smart quotes, dashes, tabs, and newlines map cleanly to standard typeable ASCII characters.
 */
export function normalizeCustomPassage(raw: string): string {
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\s+/g, ' ')
    .trim();
}

export function loadStoredCustomPassage(): string {
  if (typeof window === 'undefined') return DEFAULT_CUSTOM_PASSAGE;
  try {
    const raw = window.localStorage.getItem(CUSTOM_PASSAGE_STORAGE_KEY);
    if (raw && raw.trim().length >= 10) {
      return raw.trim();
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_CUSTOM_PASSAGE;
}

export function saveStoredCustomPassage(text: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_PASSAGE_STORAGE_KEY, text);
  } catch {
    // ignore storage errors
  }
}

export function buildExtendedPassage(
  difficulty: Difficulty,
  startIndex: number,
  minWords = 120,
  options?: { codeLanguage?: CodeLanguage; customPassage?: string }
): string {
  if (difficulty === 'custom') {
    const normalized = normalizeCustomPassage(options?.customPassage || DEFAULT_CUSTOM_PASSAGE);
    const source = normalized.length >= 10 ? normalized : DEFAULT_CUSTOM_PASSAGE;
    const chunks: string[] = [];
    let wordCount = 0;
    while (wordCount < minWords) {
      chunks.push(source);
      wordCount += source.split(' ').length;
    }
    return chunks.join(' ');
  }

  const bank =
    difficulty === 'code'
      ? CODE_SNIPPETS_BY_LANGUAGE[options?.codeLanguage ?? 'typescript']
      : PASSAGES_BY_DIFFICULTY[difficulty];

  const chunks: string[] = [];
  let wordCount = 0;
  let idx = Math.abs(startIndex) % bank.length;

  while (wordCount < minWords) {
    const snippet = bank[idx % bank.length];
    chunks.push(snippet);
    wordCount += snippet.split(' ').length;
    idx++;
  }

  return chunks.join(' ');
}
