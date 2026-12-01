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
    '{"schemaVersion": 1, "profile": {"name": "Jordan", "level": 8, "xp": 240, "compete": true}, "bestWpm": {"easy": 112, "medium": 98, "hard": 84, "code": 79}}',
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
    'Distributed consensus protocols reconcile asynchronous network partitions while preserving deterministic state machines across geographically replicated clusters.',
    'Ergonomic split layouts minimize ulnar deviation and repetitive strain, empowering seasoned engineers to sustain extraordinary cadence throughout demanding marathons.',
    'Uncompromising cryptographic verification guarantees immutable provenance; subtle implementation anomalies can jeopardize otherwise resilient infrastructure.',
    'Acoustic dampening layers, lubricated stabilizers, and precision-milled aluminum plates orchestrate remarkable tactile clarity during extended composition sessions.'
  ],
  extreme: [
    '!@#$ 2026 %^&* (109) _+-= [42.85%] {99.95} |; :"\', .<>? /~` -> $1,024.50 => :: !== === && || ?? += ** #v4.12',
    'Order #48291: 14 x $29.95 = $419.30 | Tax 8.25% ($34.59) | Total $453.89; {net/gross} && [status==200] -> 2026-12-01',
    '{ [ (192.168.1.254:8080) ] } !? :: // \\\\ $HOME/.config/v2.yml && echo "ok:99%" || exit 1; key=3000&flag=true',
    'fn(x=3.14, y=2.71) => (x !== y) ? [64, 128, 256] : { rate: ~99.98%, port: 5432 }; /\\d+\\.\\d{2}/gi ^0xFF$',
    'user_94@domain.io #build-708 $price_usd +12.5% -5.0% (Lat:37.7749, Lon:-122.4194) [a|b|c] {id:65535; ping:11.4ms}',
    'v4.12.8-rc.3 | 1000Hz | 10/25/50/75/100% | $0.05 -> $9,999.99 | "quoted" \'single\' `tpl_${4096}` !== null ?? 0'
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
    title: 'Hard Prose',
    badge: 'Advanced Vocabulary',
    description: 'Dense technical vocabulary, capitalization, and formal punctuation without symbol spam.'
  },
  extreme: {
    title: 'Extreme Challenge',
    badge: 'Symbols & Numbers',
    description:
      'High-intensity precision drill combining shifted symbols, brackets, operators, digits, decimals, and currency.'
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

export function getPassageBankLength(difficulty: Difficulty, codeLanguage: CodeLanguage = 'typescript'): number {
  if (difficulty === 'custom') return 1;
  if (difficulty === 'code') return CODE_SNIPPETS_BY_LANGUAGE[codeLanguage].length;
  return PASSAGES_BY_DIFFICULTY[difficulty].length;
}

/**
 * Picks a new randomized passage seed guaranteed to start on a different passage index than the previous seed when multiple passages exist.
 */
export function pickNextRandomPassageSeed(
  previousSeed: number,
  bankLength: number,
  randomFn: () => number = Math.random
): number {
  const safeBankLength = Math.max(1, Math.floor(bankLength));
  const prevSlot = Math.abs(previousSeed) % safeBankLength;

  if (safeBankLength === 1) {
    return previousSeed + 1;
  }

  // Pick a random slot among the remaining (bankLength - 1) slots so consecutive resets always open with a different passage
  const offset = 1 + Math.floor(randomFn() * (safeBankLength - 1));
  const nextSlot = (prevSlot + offset) % safeBankLength;
  const salt = Math.floor(randomFn() * 10000) * safeBankLength;
  const candidate = salt + nextSlot;
  return candidate === previousSeed ? candidate + safeBankLength : candidate;
}

function createSeededRng(seed: number): () => number {
  let state = (Math.abs(Math.floor(seed)) + 1) >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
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

  const firstIdx = Math.abs(startIndex) % bank.length;
  const rng = createSeededRng(startIndex * 31 + bank.length);

  // Start with the deterministic opening slot for this seed, then randomize remaining passage order
  const remainingIndices: number[] = [];
  for (let i = 0; i < bank.length; i++) {
    if (i !== firstIdx) remainingIndices.push(i);
  }
  for (let i = remainingIndices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [remainingIndices[i], remainingIndices[j]] = [remainingIndices[j], remainingIndices[i]];
  }
  const order = [firstIdx, ...remainingIndices];

  const chunks: string[] = [];
  let wordCount = 0;
  let cursor = 0;

  while (wordCount < minWords) {
    const snippet = bank[order[cursor % order.length]];
    chunks.push(snippet);
    wordCount += snippet.split(' ').length;
    cursor++;
  }

  return chunks.join(' ');
}
