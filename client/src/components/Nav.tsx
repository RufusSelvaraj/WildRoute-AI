import { NavLink, Link } from 'react-router-dom';
import { BarChart3, Car, Map as MapIcon, Route as RouteIcon } from 'lucide-react';

const links = [
  { to: '/map', label: 'Risk Map', icon: MapIcon },
  { to: '/driver', label: 'Driver Mode', icon: Car },
  { to: '/route', label: 'Route Planner', icon: RouteIcon },
  { to: '/dashboard', label: 'Dashboard', icon: BarChart3 },
];

export function Logo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#e0a526" />
      <path d="M12 52 L26 12 M52 52 L38 12" stroke="#142a1e" strokeWidth="5" strokeLinecap="round" />
      <path d="M32 17 V26 M32 33 V41 M32 48 V53" stroke="#142a1e" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export default function Nav() {
  return (
    <header className="sticky top-0 z-[1100] h-16 border-b border-forest-800 bg-forest-900 text-white">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex items-center gap-2.5" aria-label="WildRoute AI home">
          <Logo />
          <span className="font-display text-lg font-bold tracking-tight">
            WildRoute <span className="text-amberx-400">AI</span>
          </span>
        </Link>
        <nav className="flex items-center gap-1" aria-label="Main">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition sm:px-3 ${
                  isActive ? 'bg-white/15 text-white' : 'text-forest-200 hover:bg-white/10 hover:text-white'
                }`
              }
              title={label}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="hidden md:inline">{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
