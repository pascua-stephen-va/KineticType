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
    'interface RateLimiter { readonly capacity: number; tryAcquire(tokens?: number): boolean; } const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));',
    'export function tokenizeQuery(raw: string): string[] { return raw.trim().toLowerCase().split(/[\\s,;:|]+/).filter((word) => word.length > 0 && /^[a-z0-9_-]+$/.test(word)); }',
    'const normalizeVector = (x: number, y: number, z: number) => { const mag = Math.hypot(x, y, z) || 1; return { x: x / mag, y: y / mag, z: z / mag }; };',
    'export class PriorityQueue<T> { private heap: Array<{ weight: number; value: T }> = []; push(value: T, weight: number) { this.heap.push({ weight, value }); this.heap.sort((a, b) => a.weight - b.weight); } }'
  ],
  python: [
    'def compute_wpm(correct_chars: int, elapsed_sec: float) -> int: return max(0, round((correct_chars / 5.0) / max(0.02, elapsed_sec / 60.0)))',
    'records = [r for r in sessions if r["accuracy"] >= 95 and r.get("difficulty") == "code"]; top = sorted(records, key=lambda x: (-x["wpm"], x["errors"]))[:10]',
    'async def sync_profile(uid: str, payload: dict[str, object]) -> bool: return await db.collection("users").document(uid).set(payload, merge=True)',
    'def quantify_jitter(samples: list[float]) -> dict[str, float]: avg = sum(samples) / max(1, len(samples)); return {"mean": round(avg, 2), "max_zone": max(samples, default=0.0)}',
    'matrix = [[(row * 7 + col) % 26 for col in range(8)] for row in range(4)]; flattened = [val for line in matrix for val in line if val % 2 == 1]',
    'import zlib, json; packed = zlib.compress(json.dumps({"query": "quartz", "vibe": "kinetics", "x": 42}).encode("utf-8"), level=6)'
  ],
  json: [
    '{"keyboard": {"layout": "ANSI-109", "pollingHz": 1000, "nkro": true, "switches": ["blue", "brown", "red"], "debounceMs": 5}}',
    '{"schemaVersion": 1, "profile": {"name": "Jordan", "level": 8, "xp": 240, "compete": true}, "bestWpm": {"easy": 112, "medium": 98, "hard": 84, "extreme": 72, "code": 79}}',
    '{"pipeline": {"steps": ["lint", "typecheck", "test", "build"], "env": {"NODE_ENV": "production", "CI": true}, "retries": 2}}',
    '{"telemetry": {"quartzClockMhz": 16.0, "jitterMaxMs": 1.4, "zones": ["alpha", "numpad", "nav"], "verified": true, "exportFormat": "gzip"}}',
    '{"matrix": {"keycaps": "PBT-DoubleShot", "weightGrams": 62, "travelMm": 3.8, "actuationMm": 1.9, "stabilizers": "screw-in", "waxLubed": true}}',
    '{"benchmark": {"queueSize": 64, "zeroErrors": true, "quizTags": ["wax", "jolt", "vortex", "kiosk", "pixel"], "avgLatencyMs": 11.2}}'
  ],
  bash: [
    'git log --since="7 days ago" --pretty=format:"%h %an %s" | grep -iE "feat|fix" | head -n 15',
    'find src -type f -name "*.ts" ! -name "*.test.ts" -print0 | xargs -0 wc -l | sort -nr | head -n 10',
    'curl -fsSL -H "Accept: application/json" "https://api.example.dev/v1/health" | jq -r ".status // \\"unknown\\""',
    'tar -czf archive-2026.tar.gz ./dist ./public && sha256sum archive-2026.tar.gz | awk \'{print $1, $2}\'',
    'rg -n --glob "!*.lock" "export (const|function)" src/ | cut -d: -f1 | sort | uniq -c | sort -rn | head -n 12',
    'awk -F"," \'NR>1 && $4 >= 95 { sum += $3; count++ } END { printf "avg=%.1f wpm (n=%d)\\n", sum/count, count }\' runs.csv'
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
    'pack my box with five dozen liquor jugs as quiet jazz music drifts softly across the warm cozy workshop at dusk',
    'bright vixens jump and quick zebras dash over foggy meadows while calm hikers pack extra snacks for the long valley walk',
    'jack quietly fixed six heavy bronze clocks before waving goodbye to the jovial bakery crew near the plaza',
    'every morning brings another chance to practice steady finger placement across the home row and build quiet speed without rushing your hands',
    'vivid kayaks glide past quartz cliffs while breezy gusts carry crisp autumn leaves over the jagged river bend',
    'max baked twelve glazed donuts and squeezed fresh juicy lemons while zoe checked every wooden shelf in the cozy cafe',
    'clear thinking and calm breathing help every writer turn simple words into clean lines of prose while keeping mistakes low and flow high',
    'swift wizards mix glowing elixir in heavy onyx bowls while young foxes watch quietly from behind thick oak trunks',
    'light travels fast across open water when early winds sweep over the harbor and guide small wooden boats back toward the stone pier',
    'five quirky joggers explored dusty jungle paths before pausing by a frozen brook to sketch wild hawks in a pocket journal',
    'plump fuzzy puppies zigzag playfully around six velvet cushions while joyful kids toss bright yellow rings across the lawn'
  ],
  medium: [
    'programmers and digital authors compose modern software through clear logical thinking concise declarations and deep cognitive motor memory',
    'quartz oscillators and compact firmware logic synchronize keyboard matrices with zero latency jitter across every quirky keycap zone',
    'speed and precision converge when every movement of your hands balances tactile feedback with rapid visual verification across the terminal screen',
    'jovial hardware builders inspect bronze switches flex plates and waxed stabilizers to maximize quiet acoustic quality during long writing sprints',
    'typing with disciplined consistency reduces cognitive friction allowing ideas to flow smoothly from consciousness directly into clean architectural design',
    'complex query engines index vast datasets rapidly by squeezing redundant prefixes and optimizing cache locality across distributed memory vaults',
    'mechanical switches register actuation halfway down the stem giving experienced typists immediate physical confirmation before bottoming out on the plate',
    'zebra striped calibration charts verify pixel sharpness while optical sensors measure exact voltage drops across blazing fast bus links',
    'executive designers juggle bold typography vivid palettes and flexible grid layouts to craft web workspaces that feel joyful and effortless',
    'frequent keyboard drills covering awkward pinky reaches like q x z and j build balanced finger dexterity across the entire alphabet',
    'journalists working under tight deadlines rely on crisp phrasing quick mental editing and zero hesitation when summarizing breaking global events',
    'voyagers navigating fjord coastlines examine weathered nautical maps sextants and bronze compasses before adjusting sails for shifting squalls'
  ],
  hard: [
    'Distributed consensus protocols reconcile asynchronous network partitions while preserving deterministic state machines across geographically replicated clusters.',
    'Exquisite quartz chronometers juxtapose zero-friction escapements with micro-machined bezels, exemplifying horological precision across fluctuating temperatures.',
    'Ergonomic split layouts minimize ulnar deviation and repetitive strain, empowering seasoned engineers to sustain extraordinary cadence throughout demanding marathons.',
    'Uncompromising cryptographic verification guarantees immutable provenance; subtle implementation anomalies can jeopardize otherwise resilient infrastructure.',
    'Acoustic dampening layers, lubricated stabilizers, and precision-milled aluminum plates orchestrate remarkable tactile clarity during extended composition sessions.',
    'Quantized neural architectures squeeze staggering throughput from compact silicon, juggling complex matrix multiplications without jeopardizing numerical fidelity.',
    'Lexicographers scrutinize quirky etymologies, tracing Byzantine borrowings, jazzy vernacular shifts, and archaic vowel mutations across six centuries of manuscripts.',
    'Geophysicists analyze seismic waveforms from subglacial fjords, mapping oxidized basalt aquifers and volcanic magma chambers beneath kilometer-thick ice shelves.',
    'Biochemists synthesize zwitterionic polymers that stabilize fragile vaccines, preventing enzymatic hydrolysis during extreme equatorial logistics voyages.',
    'Virtuoso percussionists execute polyrhythmic paradiddles with razor-sharp dynamic control, balancing explosive accents against whispered ghost notes effortlessly.',
    'Aerospace propulsion teams calibrate cryogenic oxidizer valves, verifying nozzle shock diamonds and structural vibration margins prior to orbital launch.',
    'Cybersecurity analysts dissect obfuscated binary payloads inside sandboxed hypervisors, exposing zero-day privilege escalations before widespread exploitation.'
  ],
  extreme: [
    '!@#$ 2026 %^&* (109) _+-= [42.85%] {99.95} |; :"\', .<>? /~` -> $1,024.50 => :: !== === && || ?? += ** #v4.12',
    'Order #48291: 14 x $29.95 = $419.30 | Tax 8.25% ($34.59) | Total $453.89; {net/gross} && [status==200] -> 2026-12-01',
    '{ [ (192.168.1.254:8080) ] } !? :: // \\\\ $HOME/.config/v2.yml && echo "ok:99%" || exit 1; key=3000&flag=true',
    'fn(x=3.14, y=2.71) => (x !== y) ? [64, 128, 256] : { rate: ~99.98%, port: 5432 }; /\\d+\\.\\d{2}/gi ^0xFF$',
    'user_94@domain.io #build-708 $price_usd +12.5% -5.0% (Lat:37.7749, Lon:-122.4194) [a|b|c] {id:65535; ping:11.4ms}',
    'v4.12.8-rc.3 | 1000Hz | 10/25/50/75/100% | $0.05 -> $9,999.99 | "quoted" \'single\' `tpl_${4096}` !== null ?? 0',
    'Quartz-X9! [jwt_73:ok] ~87.6% <max=512|min=0> & {zip:"94107", box:#6B, qty:38} => $2,490.00 / 15 = $166.00;',
    'SELECT id, avg(hz) FROM logs_2026 WHERE zone IN (\'A1\', \'Z9\') AND err_pct <= 0.75% -- patch #3041 (dev+qa)!',
    'curl -X POST https://api.vibe.dev:8443/v3/sync?q=fox&k=92 -H "X-Key: #AB_70!" -d \'{"ok":true,"ms":6.4}\'',
    'chmod 0755 ./bin/run_v6.sh && ./bin/run_v6.sh --jobs=16 --max-mem=4096MB --flux=3.5e-2 | tee /tmp/out_89.log',
    'JSON.parse(\'{"job":"q7_vortex","jitter_ms":0.95,"wax":true,"qty":48}\') ?? { err: "#502!", retry_in: 12.5 }',
    'jq -r \'.items[] | select(.qty > 5 and .zone != "Z0") | "\\(.id): $\\(.val)"\' ./data_2026/jolt_42.json | head -n 9'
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

export function buildSingleQuotePassage(
  difficulty: Difficulty,
  seed: number,
  options?: { codeLanguage?: CodeLanguage; customPassage?: string }
): string {
  if (difficulty === 'custom') {
    const normalized = normalizeCustomPassage(options?.customPassage || DEFAULT_CUSTOM_PASSAGE);
    return normalized.length >= 10 ? normalized : DEFAULT_CUSTOM_PASSAGE;
  }

  const bank =
    difficulty === 'code'
      ? CODE_SNIPPETS_BY_LANGUAGE[options?.codeLanguage ?? 'typescript']
      : PASSAGES_BY_DIFFICULTY[difficulty];

  const idx = Math.abs(seed) % bank.length;
  return bank[idx];
}

export function buildExactWordCountPassage(
  difficulty: Difficulty,
  seed: number,
  wordCount: number,
  options?: { codeLanguage?: CodeLanguage; customPassage?: string }
): string {
  const safeCount = Math.max(10, Math.min(200, Math.floor(wordCount)));
  const extended = buildExtendedPassage(difficulty, seed, safeCount + 12, options);
  return extended.split(' ').slice(0, safeCount).join(' ');
}
