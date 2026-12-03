import { ConfusedKeyPair, MistypedWordSummary } from '../types';

export interface MistakeTrackerState {
  confusedPairs: Map<string, number>; // key: `${expected}\u0000${actual}`
  mistypedWords: Map<string, number>; // key: word string
}

export function createMistakeTracker(): MistakeTrackerState {
  return {
    confusedPairs: new Map(),
    mistypedWords: new Map()
  };
}

export function recordTypingMistake(
  tracker: MistakeTrackerState,
  expectedChar: string,
  actualChar: string,
  word: string
): void {
  if (!expectedChar || !actualChar || expectedChar === actualChar) return;
  const pairKey = `${expectedChar}\u0000${actualChar}`;
  tracker.confusedPairs.set(pairKey, (tracker.confusedPairs.get(pairKey) ?? 0) + 1);

  const trimmedWord = word.trim();
  if (trimmedWord.length > 0) {
    tracker.mistypedWords.set(trimmedWord, (tracker.mistypedWords.get(trimmedWord) ?? 0) + 1);
  }
}

export function summarizeMistakes(
  tracker: MistakeTrackerState,
  maxPairs = 5,
  maxWords = 6
): {
  confusedPairs: ConfusedKeyPair[];
  mistypedWords: MistypedWordSummary[];
} {
  const confusedPairs: ConfusedKeyPair[] = Array.from(tracker.confusedPairs.entries())
    .map(([key, count]) => {
      const [expected, actual] = key.split('\u0000');
      return { expected, actual, count };
    })
    .sort((a, b) => b.count - a.count || a.expected.localeCompare(b.expected))
    .slice(0, maxPairs);

  const mistypedWords: MistypedWordSummary[] = Array.from(tracker.mistypedWords.entries())
    .map(([word, errors]) => ({ word, errors }))
    .sort((a, b) => b.errors - a.errors || a.word.localeCompare(b.word))
    .slice(0, maxWords);

  return { confusedPairs, mistypedWords };
}
