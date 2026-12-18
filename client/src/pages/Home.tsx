import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, BellRing, CloudRain, Compass, Eye, History, MapPinned, Route as RouteIcon, Sun, Users } from 'lucide-react';
import { api } from '../lib/api';
import type { Stats } from '../lib/types';
import { LEVEL_STYLES } from '../lib/riskUi';
import { RiskBadge } from '../components/RiskBits';

const features = [
  {
    icon: BellRing,
    title: 'Driver Safety Mode',
    text: 'Live GPS proximity alerts with distance, a safe speed and a voice warning before you reach a crossing zone.',
    to: '/driver',
  },
  {
    icon: MapPinned,
    title: 'Risk Map',
    text: 'See every monitored corridor coloured by its risk right now. Slide the clock to preview dusk, night or fog.',
    to: '/map',
  },
  {
    icon: RouteIcon,
    title: 'Route Planner',
    text: 'Check a trip for wildlife zones and find the safest hour to leave, with the reasons behind each score.',
    to: '/route',
  },
  {
    icon: BarChart3,
    title: 'Insights Dashboard',
    text: 'Hotspots, species, seasons and time-of-day patterns for planners and forest departments.',
    to: '/dashboard',
  },
];

const factors = [
  { icon: History, title: 'Collision history', text: 'Past incidents on that stretch of road.' },
  { icon: Eye, title: 'Animal activity', text: 'Species, time of day and season.' },
  { icon: CloudRain, title: 'Visibility', text: 'Darkness, rain and fog, live from the weather service.' },
  { icon: Users, title: 'Community sightings', text: 'Fresh reports from drivers and rangers.' },
  { icon: Sun, title: 'Traffic exposure', text: 'Volume and speed limit on the road.' },
];

export default function Home() {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    api.stats().then(setStats).catch(() => setStats(null));
  }, []);

  return (
    <div>
      <section className="relative overflow-hidden bg-forest-900 text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 80% 20%, #e0a526 0, transparent 38%), radial-gradient(circle at 10% 90%, #3e7653 0, transparent 45%)',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:py-24">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amberx-400">
            <Compass size={14} aria-hidden="true" /> Wildlife-vehicle collision prevention
          </p>
          <h1 className="mt-5 max-w-3xl font-display text-4xl font-bold leading-tight sm:text-6xl">
            Predict the crossing.
            <br />
            <span className="text-amberx-400">Prevent the collision.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-forest-100">
            WildRoute AI scores the wildlife-crossing risk of every road corridor by hour, weather and season, then warns drivers
            before they reach the danger, not after the accident.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/driver" className="btn-amber">
              Try Driver Mode <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/map" className="btn border border-white/25 text-white hover:bg-white/10">
              Explore the risk map
            </Link>
          </div>

          <dl className="mt-12 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ['Corridors monitored', stats?.totals.zones],
              ['Active high alerts', stats?.totals.activeAlerts],
              ['Sightings, last 48 h', stats?.totals.sightings48h],
              ['Average risk now', stats ? `${stats.totals.averageRisk}/100` : undefined],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-2xl bg-white/10 p-4 backdrop-blur">
                <dd className="font-display text-3xl font-bold">{value ?? '-'}</dd>
                <dt className="mt-1 text-xs text-forest-200">{label}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14">
        <h2 className="font-display text-3xl font-bold">One platform, four tools</h2>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, text, to }) => (
            <Link key={to} to={to} className="card group p-5 transition hover:-translate-y-0.5 hover:border-forest-300">
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-forest-800 text-amberx-400">
                <Icon size={22} aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-forest-600">{text}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-forest-700 group-hover:gap-2">
                Open <ArrowRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-y border-forest-100 bg-sand-100">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <h2 className="font-display text-3xl font-bold">A risk score you can explain</h2>
            <p className="mt-3 text-forest-700">
              Every score is built from five factors and shown with its breakdown, so rangers, drivers and officials can see why a
              road is dangerous and what would lower the risk. No black box.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {(['low', 'moderate', 'high', 'critical'] as const).map((l) => (
                <RiskBadge key={l} level={l} />
              ))}
            </div>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:col-span-3">
            {factors.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3 rounded-2xl bg-white p-4 shadow-card">
                <Icon size={20} className="mt-0.5 shrink-0 text-forest-600" aria-hidden="true" />
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-forest-600">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {stats && (
        <section className="mx-auto max-w-7xl px-4 py-14">
          <h2 className="font-display text-3xl font-bold">Highest risk right now</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {stats.hotspots.slice(0, 3).map((h) => (
              <li key={h.id} className="card flex items-center gap-4 p-4">
                <span
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-2xl font-bold text-white"
                  style={{ background: LEVEL_STYLES[h.level].hex }}
                >
                  {h.score}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold">{h.name}</p>
                  <p className="truncate text-sm text-forest-600">
                    {h.road}, {h.region}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="border-t border-forest-100 bg-white">
        <p className="mx-auto max-w-7xl px-4 py-6 text-xs text-forest-600">
          Prototype built for a hackathon. Corridor locations are approximate and incident figures are illustrative demo data, not
          official statistics. Always follow posted speed limits and forest department rules.
        </p>
      </footer>
    </div>
  );
}
