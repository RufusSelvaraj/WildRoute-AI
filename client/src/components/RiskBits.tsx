import type { Factor, Level } from '../lib/types';
import { LEVEL_ORDER, LEVEL_STYLES } from '../lib/riskUi';

export function RiskBadge({ level, score }: { level: Level; score?: number }) {
  const s = LEVEL_STYLES[level];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.badge}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.hex }} />
      {s.label}
      {score !== undefined && <span className="opacity-70">{score}</span>}
    </span>
  );
}

export function RiskRing({ score, level, size = 112, label = 'risk' }: { score: number; level: Level; size?: number; label?: string }) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = LEVEL_STYLES[level].hex;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`Risk ${score} out of 100, ${level}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e5ece6" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
          style={{ transition: 'stroke-dashoffset .6s ease, stroke .3s' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl font-bold leading-none" style={{ color }}>
          {score}
        </span>
        <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-forest-500">{label}</span>
      </div>
    </div>
  );
}

export function FactorBars({ factors }: { factors: Factor[] }) {
  return (
    <ul className="space-y-3">
      {factors.map((f) => (
        <li key={f.key}>
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium text-forest-800">{f.label}</span>
            <span className="tabular-nums text-xs font-semibold text-forest-600">+{f.points.toFixed(1)}</span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-forest-100">
            <div
              className="h-full rounded-full bg-forest-600 transition-all duration-500"
              style={{ width: `${Math.max(3, f.value * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-xs leading-snug text-forest-600">{f.detail}</p>
        </li>
      ))}
    </ul>
  );
}

export function LevelLegend({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 rounded-xl bg-white/95 px-3 py-2 text-xs font-medium shadow-card backdrop-blur ${className}`}>
      {LEVEL_ORDER.map((l) => (
        <span key={l} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: LEVEL_STYLES[l].hex }} />
          {LEVEL_STYLES[l].label}
        </span>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl bg-forest-100 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            value === o.value ? 'bg-white text-forest-900 shadow-sm' : 'text-forest-600 hover:text-forest-900'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-forest-600" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-forest-200 border-t-forest-600" />
      {label}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800" role="alert">
      <p className="font-semibold">Something went wrong</p>
      <p className="mt-0.5">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 text-xs font-semibold underline">
          Try again
        </button>
      )}
    </div>
  );
}
