import { PersistentKeyStat } from '../types';
import { computeKeyAccuracyPct, computeKeyAvgLatencyMs } from './heatmap';

const WORD_BANK_FOR_WEAK_KEYS: string[] = [
  'quick', 'quartz', 'quiet', 'query', 'quote', 'equip', 'liquid', 'square', 'unique', 'opaque',
  'jazz', 'jolt', 'jump', 'juggle', 'jovial', 'junior', 'object', 'project', 'adjust', 'inject',
  'zebra', 'zero', 'zone', 'zigzag', 'blaze', 'glaze', 'frozen', 'quartz', 'hazard', 'puzzle',
  'vortex', 'vivid', 'velvet', 'verify', 'vector', 'voyage', 'valve', 'canvas', 'driver', 'solve',
  'wizard', 'window', 'widget', 'switch', 'swift', 'shadow', 'growth', 'worker', 'awaken', 'answer',
  'syntax', 'matrix', 'pixel', 'extra', 'exact', 'export', 'oxygen', 'elixir', 'vixen', 'prefix',
  'kayak', 'kiosk', 'kernel', 'keycap', 'kettle', 'packet', 'bracket', 'spark', 'clock', 'stack',
  'rhythm', 'system', 'symbol', 'typing', 'python', 'steady', 'hybrid', 'policy', 'energy', 'agency',
  'bright', 'bronze', 'buffer', 'branch', 'backup', 'bridge', 'carbon', 'chrome', 'cursor', 'custom',
  'design', 'detail', 'device', 'filter', 'format', 'future', 'garden', 'global', 'handle', 'header',
  'impact', 'import', 'layout', 'ledger', 'linear', 'manual', 'margin', 'memory', 'metric', 'module',
  'native', 'nested', 'normal', 'number', 'offset', 'option', 'output', 'packet', 'parser', 'pattern',
  'period', 'phrase', 'player', 'plugin', 'portal', 'prompt', 'public', 'purple', 'radius', 'random',
  'record', 'render', 'report', 'result', 'return', 'router', 'sample', 'schema', 'screen', 'scroll',
  'search', 'second', 'select', 'server', 'signal', 'simple', 'smooth', 'socket', 'source', 'sprint',
  'status', 'stream', 'string', 'stroke', 'submit', 'switch', 'target', 'temple', 'thread', 'timing',
  'toggle', 'typing', 'update', 'upload', 'vector', 'verify', 'visual', 'volume', 'window', 'writer'
];

const SYMBOL_TOKENS: Record<string, string[]> = {
  '[': ['[0]', '[id]', 'arr[i]', '[a,b]'],
  ']': ['[1]', 'map[k]', 'list[0]', '[ok]'],
  ';': ['ok;', 'sum;', 'val;', 'end;'],
  "'": ["'id'", "'ok'", "don't", "'key'"],
  ',': ['a,b', 'x,y', '1,2', 'k,v'],
  '.': ['v2.4', 'io.ts', '0.95', 'app.js'],
  '/': ['a/b', 'v1/api', 'src/ui', '24/7'],
  '-': ['co-op', 'x-key', 'sub-1', 'no-op'],
  '=': ['x=1', 'k=v', 'a==b', 'n=42']
};

export interface WeakKeyCandidate {
  code: string;
  label: string;
  accuracyPct: number;
  avgLatencyMs: number;
  errors: number;
  hits: number;
  weaknessScore: number;
}

/**
 * Ranks keys by combined error rate and latency to surface the user's top weak keys.
 */
export function selectWeakKeys(
  keyStats: Record<string, PersistentKeyStat>,
  limit = 5
): WeakKeyCandidate[] {
  const candidates: WeakKeyCandidate[] = [];

  for (const stat of Object.values(keyStats)) {
    if (!stat || stat.hits < 2) continue;
    // Focus on typable letter, digit, and punctuation keys
    if (
      !stat.code.startsWith('Key') &&
      !stat.code.startsWith('Digit') &&
      !(stat.label in SYMBOL_TOKENS)
    ) {
      continue;
    }

    const accuracyPct = computeKeyAccuracyPct(stat) ?? 100;
    const avgLatencyMs = computeKeyAvgLatencyMs(stat) ?? 120;
    const errorPenalty = (100 - accuracyPct) * 3.5 + stat.errors * 4;
    const latencyPenalty = Math.max(0, avgLatencyMs - 110) * 0.25;
    const weaknessScore = Number((errorPenalty + latencyPenalty).toFixed(2));

    candidates.push({
      code: stat.code,
      label: stat.label,
      accuracyPct,
      avgLatencyMs,
      errors: stat.errors,
      hits: stat.hits,
      weaknessScore
    });
  }

  return candidates
    .sort((a, b) => b.weaknessScore - a.weaknessScore || b.errors - a.errors)
    .slice(0, Math.max(1, limit));
}

/**
 * Generates a natural typing drill passage packed with words/tokens targeting the user's weakest keys.
 */
export function buildWeakKeysDrillPassage(
  keyStats: Record<string, PersistentKeyStat>,
  wordCount = 48
): { weakKeys: WeakKeyCandidate[]; passage: string } {
  const weakKeys = selectWeakKeys(keyStats, 5);
  const targetChars =
    weakKeys.length > 0
      ? weakKeys.map((k) => k.label.toLowerCase())
      : ['q', 'z', 'x', 'j', 'p'];

  const prioritizedPool: string[] = [];
  for (const target of targetChars) {
    if (SYMBOL_TOKENS[target]) {
      prioritizedPool.push(...SYMBOL_TOKENS[target]);
      continue;
    }
    const matching = WORD_BANK_FOR_WEAK_KEYS.filter((w) => w.includes(target));
    if (matching.length > 0) {
      prioritizedPool.push(...matching);
    } else if (/^[0-9]$/.test(target)) {
      prioritizedPool.push(`#${target}0`, `${target}4%`, `v${target}.2`, `${target}09`);
    }
  }

  const dedupedPool = Array.from(new Set(prioritizedPool));
  const pool = dedupedPool.length > 0 ? dedupedPool : WORD_BANK_FOR_WEAK_KEYS;

  const words: string[] = [];
  for (let i = 0; i < wordCount; i += 1) {
    const idx = (i * 7 + (i % targetChars.length) * 3) % pool.length;
    words.push(pool[idx]);
  }

  return {
    weakKeys,
    passage: words.join(' ')
  };
}
