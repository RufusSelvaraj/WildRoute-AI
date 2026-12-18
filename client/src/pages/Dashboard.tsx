import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, AlertTriangle, Binoculars, MapPinned, Skull } from 'lucide-react';
import { api } from '../lib/api';
import type { Level, Stats } from '../lib/types';
import { LEVEL_ORDER, LEVEL_STYLES, MONTHS, OUTCOME_LABELS } from '../lib/riskUi';
import { ErrorNote, RiskBadge, Spinner } from '../components/RiskBits';

// One quiet hue for magnitude, status colours only where the colour means a risk level.
const INK = '#2e5e42';
const GRID = '#e5ece6';

const hourLabel = (h: number | string) => `${String(h).padStart(2, '0')}:00`;

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Activity; label: string; value: string | number; hint?: string }) {
  return (
    <div className="card p-4">
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest-600">
        <Icon size={14} aria-hidden="true" /> {label}
      </p>
      <p className="mt-1 font-display text-3xl font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-forest-600">{hint}</p>}
    </div>
  );
}

function ChartCard({ title, note, children, table }: { title: string; note?: string; children: React.ReactNode; table?: { head: string[]; rows: (string | number)[][] } }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className="card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {note && <p className="mt-0.5 text-xs text-forest-600">{note}</p>}
        </div>
        {table && (
          <button type="button" onClick={() => setAsTable((v) => !v)} className="shrink-0 rounded-lg bg-forest-100 px-2.5 py-1 text-xs font-semibold text-forest-800 hover:bg-forest-200">
            {asTable ? 'Chart' : 'Table'}
          </button>
        )}
      </div>
      <div className="mt-4 h-56">
        {asTable && table ? (
          <div className="h-full overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-white text-xs text-forest-600">
                <tr>
                  {table.head.map((h) => (
                    <th key={h} className="py-1.5 pr-3 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i} className="border-t border-forest-100">
                    {r.map((c, j) => (
                      <td key={j} className="py-1.5 pr-3 tabular-nums">
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    api
      .stats()
      .then(setStats)
      .catch((e: Error) => setError(e.message));
  };
  useEffect(load, []);

  if (error)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <ErrorNote message={error} onRetry={load} />
      </div>
    );
  if (!stats)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Spinner label="Loading dashboard" />
      </div>
    );

  const levelData = LEVEL_ORDER.map((l: Level) => ({ level: LEVEL_STYLES[l].label, key: l, count: stats.levelCounts[l] }));
  const speciesData = stats.bySpecies.slice(0, 8);
  const monthData = stats.byMonth.map((m) => ({ ...m, name: MONTHS[m.month - 1] }));
  const outcomeData = stats.byOutcome.map((o) => ({ ...o, label: OUTCOME_LABELS[o.key] ?? o.key })).sort((a, b) => b.count - a.count);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Insights dashboard</h1>
          <p className="mt-1 text-sm text-forest-600">Where, when and why wildlife-vehicle conflicts concentrate. For planners and forest departments.</p>
        </div>
        <Link to="/map" className="btn-primary">
          <MapPinned size={16} aria-hidden="true" /> Open risk map
        </Link>
      </div>

      {stats.synthetic && (
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900" role="note">
          Incident figures on this page are illustrative demo data generated for the prototype. They are not official statistics.
        </p>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat icon={MapPinned} label="Corridors" value={stats.totals.zones} />
        <Stat icon={Skull} label="Incidents on record" value={stats.totals.incidents} hint="Demo data, 2 years" />
        <Stat icon={Binoculars} label="Sightings, 48 h" value={stats.totals.sightings48h} />
        <Stat icon={Activity} label="Average risk" value={`${stats.totals.averageRisk}/100`} hint="Right now, clear sky" />
        <Stat icon={AlertTriangle} label="High or critical" value={stats.totals.activeAlerts} hint="Corridors right now" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-1">
          <h2 className="font-semibold">Highest-risk corridors</h2>
          <p className="mt-0.5 text-xs text-forest-600">Right now, clear sky. Use the Risk Map to preview dusk or fog.</p>
          <ol className="mt-4 space-y-4">
            {stats.hotspots.map((h, i) => (
              <li key={h.id} className="flex items-start gap-3">
                <span className="w-5 pt-1 text-sm font-semibold text-forest-500">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{h.name}</p>
                  <p className="truncate text-xs text-forest-600">
                    {h.road} · {h.reasons.slice(0, 2).join(', ')}
                  </p>
                </div>
                <RiskBadge level={h.level} score={h.score} />
              </li>
            ))}
          </ol>
        </section>

        <div className="grid gap-5 lg:col-span-2 lg:grid-cols-2">
          <ChartCard
            title="Corridors by risk level"
            table={{ head: ['Level', 'Corridors'], rows: levelData.map((d) => [d.level, d.count]) }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={levelData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="level" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'rgba(20,42,30,.06)' }} formatter={(v: number) => [v, 'Corridors']} />
                <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={44}>
                  {levelData.map((d) => (
                    <Cell key={d.key} fill={LEVEL_STYLES[d.key].hex} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          <ChartCard
            title="Incidents by outcome"
            table={{ head: ['Outcome', 'Incidents'], rows: outcomeData.map((d) => [d.label, d.count]) }}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outcomeData} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="label" width={104} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: 'rgba(20,42,30,.06)' }} formatter={(v: number) => [v, 'Incidents']} />
                <Bar dataKey="count" fill={INK} radius={[0, 4, 4, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <ChartCard
          title="Incidents by species"
          table={{ head: ['Species', 'Incidents'], rows: speciesData.map((d) => [d.label, d.count]) }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={speciesData} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
              <CartesianGrid stroke={GRID} horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="label" width={130} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'rgba(20,42,30,.06)' }} formatter={(v: number) => [v, 'Incidents']} />
              <Bar dataKey="count" fill={INK} radius={[0, 4, 4, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Incidents by month"
          note="Peaks follow the dry-season and migration movements."
          table={{ head: ['Month', 'Incidents'], rows: monthData.map((d) => [d.name, d.count]) }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'rgba(20,42,30,.06)' }} formatter={(v: number) => [v, 'Incidents']} />
              <Bar dataKey="count" fill={INK} radius={[4, 4, 0, 0]} maxBarSize={28} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Two measures with different scales: two charts, never a dual axis. */}
        <ChartCard
          title="Incidents by hour of day"
          note="Collisions cluster at dusk, dawn and night."
          table={{ head: ['Hour', 'Incidents'], rows: stats.byHour.map((d) => [hourLabel(d.hour), d.incidents]) }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.byHour} margin={{ top: 8, right: 8, left: -20, bottom: 0 }} barCategoryGap={2}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="hour" interval={3} tickFormatter={(h) => `${h}h`} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip cursor={{ fill: 'rgba(20,42,30,.06)' }} labelFormatter={hourLabel} formatter={(v: number) => [v, 'Incidents']} />
              <Bar dataKey="incidents" fill={INK} radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Predicted average risk by hour"
          note="Model output across all corridors, clear sky. It should track the pattern on the left."
          table={{ head: ['Hour', 'Average risk'], rows: stats.byHour.map((d) => [hourLabel(d.hour), d.risk]) }}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stats.byHour} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="hour" interval={3} tickFormatter={(h) => `${h}h`} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip labelFormatter={hourLabel} formatter={(v: number) => [`${v}/100`, 'Average risk']} />
              <Line type="monotone" dataKey="risk" stroke={INK} strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}
