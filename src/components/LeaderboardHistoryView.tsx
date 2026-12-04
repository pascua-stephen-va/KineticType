import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  fetchGlobalLeaderboardByDifficulty,
  isFirebaseConfigured,
  subscribeGlobalLeaderboardByDifficulty
} from '../services/firebase';
import {
  CompetitiveDifficulty,
  DifficultyFilter,
  GlobalLeaderboardEntry,
  HistoryRecord,
  HistorySortBy,
  UserProfile
} from '../types';
import {
  computeRankedRecords,
  formatRecordFilename,
  serializeRecordsToCsv,
  serializeRecordsToJson,
  serializeSingleRecordToJson,
  triggerFileDownload
} from '../utils/history';
import {
  buildLocalLeaderboardForDifficulty,
  COMPETITIVE_DIFFICULTIES,
  mergeLeaderboardEntries
} from '../utils/leaderboard';
import { EASE_SMOOTH, SPRING_PILL } from '../utils/motion';
import { AVATAR_COLOR_OPTIONS, getInitials, isCompeteEnabled } from '../utils/profile';

type LeaderboardSectionTab = 'global' | 'history';

interface LeaderboardHistoryViewProps {
  records: HistoryRecord[];
  profile: UserProfile;
  activeRecordId?: string | null;
  defaultSection?: LeaderboardSectionTab;
  onToggleCompete?: (enabled: boolean) => void;
  onSelectRecord?: (record: HistoryRecord) => void;
  onDeleteRecord?: (recordId: string) => void;
  onClearUserHistory?: () => void;
}

function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const LeaderboardHistoryView: React.FC<LeaderboardHistoryViewProps> = ({
  records,
  profile,
  activeRecordId,
  defaultSection = 'global',
  onToggleCompete,
  onSelectRecord,
  onDeleteRecord,
  onClearUserHistory
}) => {
  const [section, setSection] = useState<LeaderboardSectionTab>(defaultSection);

  // Global Leaderboard per-difficulty state
  const [globalDiff, setGlobalDiff] = useState<CompetitiveDifficulty>('medium');
  const [cloudEntries, setCloudEntries] = useState<GlobalLeaderboardEntry[] | null>(null);
  const [loadingCloud, setLoadingCloud] = useState<boolean>(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  // Local History state
  const [sortBy, setSortBy] = useState<HistorySortBy>('recent');
  const [difficultyFilter, setDifficultyFilter] = useState<DifficultyFilter>('all');
  const [onlyUserRuns, setOnlyUserRuns] = useState<boolean>(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const loadCloudLeaderboard = async (diff: CompetitiveDifficulty) => {
    if (!isFirebaseConfigured) {
      setCloudEntries(null);
      return;
    }
    setLoadingCloud(true);
    setCloudError(null);
    try {
      const rows = await fetchGlobalLeaderboardByDifficulty(diff, profile.uid);
      setCloudEntries(rows);
    } catch {
      setCloudError('Could not load cloud rankings. Showing local standings instead.');
      setCloudEntries(null);
    } finally {
      setLoadingCloud(false);
    }
  };

  useEffect(() => {
    if (section !== 'global' || !isFirebaseConfigured) return;

    setLoadingCloud(true);
    setCloudError(null);

    const unsubscribe = subscribeGlobalLeaderboardByDifficulty(
      globalDiff,
      profile.uid,
      (rows) => {
        setCloudEntries(rows);
        setLoadingCloud(false);
        setCloudError(null);
      },
      () => {
        setCloudError('Could not load live cloud rankings. Showing local standings instead.');
        setCloudEntries(null);
        setLoadingCloud(false);
      }
    );

    return () => unsubscribe();
  }, [section, globalDiff, profile.uid, profile.competeOnLeaderboard]);

  const displayedGlobalEntries = useMemo(() => {
    if (isFirebaseConfigured && cloudEntries !== null) {
      return mergeLeaderboardEntries(cloudEntries, globalDiff, profile, records);
    }
    return buildLocalLeaderboardForDifficulty(globalDiff, profile, records);
  }, [cloudEntries, globalDiff, profile, records]);

  const visibleRecords = useMemo(
    () => computeRankedRecords(records, sortBy, difficultyFilter, onlyUserRuns),
    [records, sortBy, difficultyFilter, onlyUserRuns]
  );

  const userRecordCount = useMemo(
    () => records.filter((rec) => rec.isUser).length,
    [records]
  );

  const showFeedback = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => {
      setFeedbackBanner((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  const handleDownloadAllCsv = () => {
    if (visibleRecords.length === 0) return;
    const csv = serializeRecordsToCsv(visibleRecords);
    const filename = formatRecordFilename('all', 'csv');
    triggerFileDownload(csv, filename, 'text/csv;charset=utf-8');
    showFeedback(
      `Downloaded ${visibleRecords.length} record${visibleRecords.length === 1 ? '' : 's'} (${filename})`
    );
  };

  const handleDownloadAllJson = () => {
    if (visibleRecords.length === 0) return;
    const json = serializeRecordsToJson(visibleRecords);
    const filename = formatRecordFilename('all', 'json');
    triggerFileDownload(json, filename, 'application/json;charset=utf-8');
    showFeedback(
      `Downloaded ${visibleRecords.length} record${visibleRecords.length === 1 ? '' : 's'} (${filename})`
    );
  };

  const handleDownloadSingleCsv = (record: HistoryRecord) => {
    const csv = serializeRecordsToCsv([record]);
    const filename = formatRecordFilename(record, 'csv');
    triggerFileDownload(csv, filename, 'text/csv;charset=utf-8');
    showFeedback(`Downloaded record ${record.id} as CSV`);
  };

  const handleDownloadSingleJson = (record: HistoryRecord) => {
    const json = serializeSingleRecordToJson(record);
    const filename = formatRecordFilename(record, 'json');
    triggerFileDownload(json, filename, 'application/json;charset=utf-8');
    showFeedback(`Downloaded record ${record.id} as JSON`);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Top Section Switcher: Global Leaderboard vs History & Exports */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Leaderboard view mode"
          className="flex items-center gap-1 p-1 rounded-xl bg-surface-container border border-outline-variant/30"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'global'}
            onClick={() => setSection('global')}
            className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              section === 'global'
                ? 'text-on-primary font-bold'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {section === 'global' && (
              <motion.span
                layoutId="lb-section-pill"
                transition={SPRING_PILL}
                className="absolute inset-0 rounded-lg bg-primary shadow-xs"
              />
            )}
            <span className="relative z-10 material-symbols-outlined text-[15px]" aria-hidden="true">
              public
            </span>
            <span className="relative z-10">Global Leaderboard</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'history'}
            onClick={() => setSection('history')}
            className={`relative px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              section === 'history'
                ? 'text-on-primary font-bold'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {section === 'history' && (
              <motion.span
                layoutId="lb-section-pill"
                transition={SPRING_PILL}
                className="absolute inset-0 rounded-lg bg-primary shadow-xs"
              />
            )}
            <span className="relative z-10 material-symbols-outlined text-[15px]" aria-hidden="true">
              history
            </span>
            <span className="relative z-10">History &amp; Exports ({records.length})</span>
          </button>
        </div>

        {/* Opt-In Toggle for Global Leaderboard */}
        {onToggleCompete && (
          <label className="flex items-center gap-2 text-xs font-mono text-on-surface-variant cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isCompeteEnabled(profile)}
              onChange={(e) => onToggleCompete(e.target.checked)}
              className="rounded border-outline-variant/50 bg-surface-container text-primary focus:ring-primary"
            />
            <span>Compete publicly as {profile.name}</span>
          </label>
        )}
      </div>

      {/* SECTION A: PER-DIFFICULTY GLOBAL LEADERBOARD */}
      {section === 'global' ? (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-container p-2.5 rounded-xl border border-outline-variant/25">
            <div
              role="group"
              aria-label="Leaderboard difficulty"
              className="flex flex-wrap items-center gap-1"
            >
              {COMPETITIVE_DIFFICULTIES.map((item) => {
                const isActive = globalDiff === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGlobalDiff(item.id)}
                    className={`relative px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'text-on-primary font-bold'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="global-diff-pill"
                        transition={SPRING_PILL}
                        className="absolute inset-0 rounded-lg bg-primary shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono text-on-surface-variant">
              <span className="tabular-nums">
                {displayedGlobalEntries.length}{' '}
                {displayedGlobalEntries.length === 1 ? 'Competitor' : 'Competitors'} ·{' '}
                {isFirebaseConfigured ? 'Live Cloud Standings' : 'Published Standings'}
              </span>
              {isFirebaseConfigured && (
                <button
                  type="button"
                  onClick={() => void loadCloudLeaderboard(globalDiff)}
                  className="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-primary font-semibold cursor-pointer"
                >
                  Refresh
                </button>
              )}
            </div>
          </div>

          {cloudError && (
            <div className="text-xs font-mono text-amber-500 px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
              {cloudError}
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-outline-variant/25 bg-surface-container">
            {loadingCloud ? (
              <div className="py-10 text-center font-mono text-xs text-on-surface-variant">
                Loading {globalDiff} leaderboard from Firestore...
              </div>
            ) : displayedGlobalEntries.length === 0 ? (
              <div className="py-10 px-4 text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-[28px] text-on-surface-variant" aria-hidden="true">
                  emoji_events
                </span>
                <p className="text-sm font-semibold text-on-surface">
                  No entries on the {globalDiff} leaderboard yet
                </p>
                <p className="text-xs text-on-surface-variant">
                  Enable &ldquo;Compete publicly&rdquo; and finish a {globalDiff} run to claim #1.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-outline-variant/30 font-mono text-[11px] uppercase text-on-surface-variant">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Competitor</th>
                    <th className="py-2.5 px-3 text-right">Best WPM</th>
                    <th className="py-2.5 px-3 text-right">Accuracy</th>
                    <th className="py-2.5 px-3 text-right hidden sm:table-cell">Consistency</th>
                    <th className="py-2.5 px-3 text-right hidden md:table-cell">Recorded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20 font-mono">
                  {displayedGlobalEntries.map((entry, idx) => {
                    const colorStyle =
                      AVATAR_COLOR_OPTIONS.find((c) => c.id === entry.avatarColor) ??
                      AVATAR_COLOR_OPTIONS[0];
                    return (
                      <tr
                        key={entry.id}
                        className={
                          entry.isCurrentUser
                            ? 'bg-primary/12 text-on-surface'
                            : 'hover:bg-surface-container-high/45 text-on-surface-variant'
                        }
                      >
                        <td className="py-2.5 px-3 font-bold tabular-nums text-primary whitespace-nowrap">
                          #{idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border shrink-0 ${colorStyle.bg} ${colorStyle.text} ${colorStyle.ring}`}
                            >
                              {getInitials(entry.name)}
                            </span>
                            <div className="flex flex-col">
                              <span className="font-sans font-semibold text-on-surface whitespace-nowrap">
                                {entry.name}
                                {entry.isCurrentUser && (
                                  <span className="ml-1.5 text-[10px] font-mono text-primary">
                                    · You
                                  </span>
                                )}
                              </span>
                              <span className="text-[10px] text-on-surface-variant tabular-nums">
                                Lvl {entry.level} · {entry.durationSec}s
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-on-surface tabular-nums whitespace-nowrap">
                          {entry.wpm} WPM
                        </td>
                        <td className="py-2.5 px-3 text-right text-secondary font-semibold tabular-nums whitespace-nowrap">
                          {entry.accuracy}%
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums hidden sm:table-cell whitespace-nowrap">
                          {Math.round(entry.consistency)}%
                        </td>
                        <td className="py-2.5 px-3 text-right text-[11px] tabular-nums hidden md:table-cell whitespace-nowrap">
                          {formatShortTimestamp(entry.completedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <p className="text-[11px] font-mono text-on-surface-variant">
            {isFirebaseConfigured
              ? 'Logged-in users compete by default and automatically publish their personal best per difficulty (Easy, Medium, Hard, Extreme, Code Mode) to the live Global Leaderboard.'
              : 'Showing published local standings. Connect your Firebase project via VITE_FIREBASE_* env vars to enable live cross-user cloud standings.'}
          </p>
        </div>
      ) : (
        /* SECTION B: PERSONAL HISTORY & EXPORTS */
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container p-3 rounded-xl border border-outline-variant/25">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Sort history records"
                className="flex items-center bg-surface-container-high p-0.5 rounded-lg border border-outline-variant/30"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setSortBy('recent')}
                  className={`relative px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    sortBy === 'recent'
                      ? 'text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {sortBy === 'recent' && (
                    <motion.span
                      layoutId="history-sort-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-md bg-primary shadow-xs"
                    />
                  )}
                  <span className="relative z-10">Most Recent</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => setSortBy('wpm')}
                  className={`relative px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    sortBy === 'wpm'
                      ? 'text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {sortBy === 'wpm' && (
                    <motion.span
                      layoutId="history-sort-pill"
                      transition={SPRING_PILL}
                      className="absolute inset-0 rounded-md bg-primary shadow-xs"
                    />
                  )}
                  <span className="relative z-10">Top WPM</span>
                </motion.button>
              </div>

              <select
                aria-label="Filter history by difficulty"
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value as DifficultyFilter)}
                className="bg-surface-container-high text-on-surface border border-outline-variant/35 rounded-lg px-2.5 py-1 text-xs font-mono cursor-pointer focus:outline-none focus:border-primary"
              >
                <option value="all">All Difficulties</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard (Prose)</option>
                <option value="extreme">Extreme (Symbols &amp; Numbers)</option>
                <option value="code">Code Mode</option>
                <option value="custom">Custom Passage</option>
              </select>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => setOnlyUserRuns((v) => !v)}
                aria-pressed={onlyUserRuns}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                  onlyUserRuns
                    ? 'bg-secondary/15 border-secondary text-secondary'
                    : 'bg-surface-container-high border-outline-variant/35 text-on-surface-variant hover:text-on-surface'
                }`}
              >
                My Runs ({userRecordCount})
              </motion.button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.95 }}
                disabled={visibleRecords.length === 0}
                onClick={handleDownloadAllCsv}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  download
                </span>
                <span>Download All CSV</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.95 }}
                disabled={visibleRecords.length === 0}
                onClick={handleDownloadAllJson}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface border border-outline-variant/35 text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  data_object
                </span>
                <span>Download JSON</span>
              </motion.button>
            </div>
          </div>

          <AnimatePresence>
            {feedbackBanner && (
              <motion.div
                key="download-feedback"
                role="status"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: EASE_SMOOTH }}
                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-secondary/15 border border-secondary/40 text-secondary text-xs font-mono"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  check_circle
                </span>
                <span>{feedbackBanner}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="overflow-x-auto rounded-xl border border-outline-variant/25 bg-surface-container">
            {visibleRecords.length === 0 ? (
              <div className="py-10 px-4 text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-[28px] text-on-surface-variant" aria-hidden="true">
                  history
                </span>
                <p className="text-sm font-semibold text-on-surface">
                  {records.length === 0 ? 'Your history is clean' : 'No matching test records'}
                </p>
                <p className="text-xs text-on-surface-variant">
                  {records.length === 0
                    ? 'Complete a typing run to log your first record and unlock CSV/JSON exports.'
                    : 'Adjust your filter or finish a typing run to log a new record to your history.'}
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-outline-variant/30 font-mono text-[11px] uppercase text-on-surface-variant">
                    <th className="py-2.5 px-3">Rank</th>
                    <th className="py-2.5 px-3">Typist &amp; Date</th>
                    <th className="py-2.5 px-3 text-right">Net WPM</th>
                    <th className="py-2.5 px-3 text-right">Accuracy</th>
                    <th className="py-2.5 px-3 text-right hidden sm:table-cell">CPM</th>
                    <th className="py-2.5 px-3 hidden md:table-cell">Session</th>
                    <th className="py-2.5 px-3 text-right">Records</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20 font-mono">
                  {visibleRecords.map((row) => {
                    const isLatestActive = activeRecordId === row.id;
                    return (
                      <tr
                        key={row.id}
                        className={
                          isLatestActive
                            ? 'bg-primary/12 text-on-surface'
                            : row.isUser
                              ? 'bg-surface-container-high/35 hover:bg-surface-container-high/60 text-on-surface'
                              : 'hover:bg-surface-container-high/45 text-on-surface-variant'
                        }
                      >
                        <td className="py-2.5 px-3 font-bold tabular-nums text-primary whitespace-nowrap">
                          #{row.rank}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-col">
                            <span className="font-sans font-semibold text-on-surface whitespace-nowrap">
                              {row.name}
                              {isLatestActive && (
                                <span className="ml-1.5 text-[10px] font-mono text-primary">
                                  · Current
                                </span>
                              )}
                              {!isLatestActive && row.isUser && (
                                <span className="ml-1.5 text-[10px] font-mono text-secondary">
                                  · Saved
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] text-on-surface-variant whitespace-nowrap tabular-nums">
                              {formatShortTimestamp(row.completedAt)} · {row.id}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-on-surface tabular-nums whitespace-nowrap">
                          {row.wpm}
                        </td>
                        <td className="py-2.5 px-3 text-right text-secondary font-semibold tabular-nums whitespace-nowrap">
                          {row.accuracy}%
                        </td>
                        <td className="py-2.5 px-3 text-right text-on-surface-variant tabular-nums hidden sm:table-cell whitespace-nowrap">
                          {row.cpm}
                        </td>
                        <td className="py-2.5 px-3 text-[11px] text-on-surface-variant capitalize hidden md:table-cell whitespace-nowrap">
                          {row.difficulty} · {row.durationSec}s · {row.mode}
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1">
                            {onSelectRecord && (
                              <button
                                type="button"
                                onClick={() => onSelectRecord(row)}
                                aria-label={`View record ${row.id}`}
                                className="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-on-surface text-[11px] font-sans font-semibold transition-colors cursor-pointer"
                              >
                                View
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDownloadSingleCsv(row)}
                              aria-label={`Download CSV for ${row.id}`}
                              className="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-primary text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                            >
                              CSV
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadSingleJson(row)}
                              aria-label={`Download JSON for ${row.id}`}
                              className="px-2 py-1 rounded bg-surface-container-high hover:bg-surface-container-highest text-secondary text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                            >
                              JSON
                            </button>
                            {row.isUser && onDeleteRecord ? (
                              <button
                                type="button"
                                onClick={() => onDeleteRecord(row.id)}
                                aria-label={`Delete record ${row.id}`}
                                className="w-6 h-6 rounded bg-surface-container-high hover:bg-error-crimson/20 text-on-surface-variant hover:text-error-crimson inline-flex items-center justify-center transition-colors cursor-pointer"
                              >
                                <span
                                  className="material-symbols-outlined text-[14px]"
                                  aria-hidden="true"
                                >
                                  delete
                                </span>
                              </button>
                            ) : (
                              <span className="w-6 h-6 inline-block" aria-hidden="true" />
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-on-surface-variant">
            <span className="tabular-nums">
              Showing {visibleRecords.length} of {records.length} total records · Stored locally
              {profile.uid ? ' & synced to cloud' : ''}
            </span>

            {onClearUserHistory && userRecordCount > 0 && (
              <div className="flex items-center gap-2">
                {confirmClear ? (
                  <>
                    <span className="text-error-crimson">Clear all your saved runs?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClearUserHistory();
                        setConfirmClear(false);
                      }}
                      className="px-2 py-0.5 rounded bg-error-crimson text-white font-sans font-semibold cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2 py-0.5 rounded bg-surface-container-high text-on-surface font-sans cursor-pointer"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="text-on-surface-variant hover:text-error-crimson transition-colors cursor-pointer underline underline-offset-2"
                  >
                    Clear My Saved History
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
