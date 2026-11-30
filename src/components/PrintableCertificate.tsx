import React from 'react';
import { OSLayout, TestSessionResult } from '../types';

interface PrintableCertificateProps {
  result: TestSessionResult;
  osLayout: OSLayout;
  durationSec: number;
  userName: string;
}

export const PrintableCertificate: React.FC<PrintableCertificateProps> = ({
  result,
  osLayout,
  durationSec,
  userName
}) => {
  const dateStr = new Date(result.completedAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const percentile =
    result.wpm >= 100 ? '99th' : result.wpm >= 80 ? '94th' : result.wpm >= 60 ? '78th' : '52nd';

  return (
    <div
      id="printable-certificate"
      className="hidden print:block fixed inset-0 bg-white text-slate-900 p-8 z-[9999]"
    >
      <div className="w-full h-full border-8 border-double border-slate-800 p-10 flex flex-col justify-between items-center text-center font-serif">
        {/* Certificate Header */}
        <div className="flex flex-col items-center gap-2">
          <div className="text-xs uppercase tracking-widest text-slate-500 font-mono font-bold">
            KineticType Global Benchmarking Laboratory
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 uppercase">
            Certificate of Typing Proficiency
          </h1>
          <div className="w-24 h-1 bg-cyan-600 mt-2" />
        </div>

        {/* Candidate Credentials */}
        <div className="my-6">
          <p className="text-sm italic text-slate-600">This official document confirms that</p>
          <p className="text-3xl font-bold text-slate-900 my-2 font-sans tracking-wide">
            {userName}
          </p>
          <p className="text-sm max-w-xl text-slate-600 leading-relaxed font-sans">
            has successfully completed the Timed Keyboard Proficiency Assessment with strict keystroke
            tracking and standardized lexicon scoring.
          </p>
        </div>

        {/* Test Metrics Grid */}
        <div className="grid grid-cols-4 gap-6 w-full max-w-2xl border-y-2 border-slate-300 py-6 my-4 font-sans text-center">
          <div>
            <div className="text-xs uppercase text-slate-500 font-mono">Net Speed</div>
            <div className="text-4xl font-extrabold text-cyan-700 tabular-nums">{result.wpm}</div>
            <div className="text-xs text-slate-500 font-mono">WPM</div>
          </div>
          <div>
            <div className="text-xs uppercase text-slate-500 font-mono">Accuracy</div>
            <div className="text-4xl font-extrabold text-emerald-700 tabular-nums">
              {result.accuracy}%
            </div>
            <div className="text-xs text-slate-500 font-mono">Precision Rate</div>
          </div>
          <div>
            <div className="text-xs uppercase text-slate-500 font-mono">Gross CPM</div>
            <div className="text-4xl font-extrabold text-slate-800 tabular-nums">{result.cpm}</div>
            <div className="text-xs text-slate-500 font-mono">Keystrokes/Min</div>
          </div>
          <div>
            <div className="text-xs uppercase text-slate-500 font-mono">Percentile</div>
            <div className="text-4xl font-extrabold text-slate-800 tabular-nums">{percentile}</div>
            <div className="text-xs text-slate-500 font-mono">Global Rank</div>
          </div>
        </div>

        {/* Verification Stamp and Footer Sign-off */}
        <div className="w-full flex items-end justify-between px-10 text-left font-sans text-xs text-slate-600">
          <div>
            <p className="font-mono">
              Date Issued: <span className="font-bold">{dateStr}</span>
            </p>
            <p className="font-mono">
              Assessment ID: <span className="font-bold text-cyan-800">{result.id}</span>
            </p>
            <p className="font-mono">
              System:{' '}
              {osLayout === 'mac' ? 'Apple macOS QWERTY' : 'Standard Windows'} / {durationSec}s
              Sprint
            </p>
          </div>

          <div className="flex flex-col items-center">
            <div className="w-20 h-20 rounded-full border-4 border-dashed border-cyan-800 flex items-center justify-center text-cyan-900 font-serif font-black text-[10px] uppercase text-center p-1">
              Official
              <br />
              Certified
              <br />
              Standard
            </div>
          </div>

          <div className="text-right">
            <div className="w-40 border-b border-slate-700 mb-1" />
            <p className="font-bold">Director of Assessment</p>
            <p className="text-[11px] text-slate-500 font-mono">KineticType Evaluation Board</p>
          </div>
        </div>
      </div>
    </div>
  );
};
