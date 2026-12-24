import { Link, NavLink } from 'react-router-dom';
import { useSession } from '../context/SessionContext.jsx';

const NAV_ITEMS = [
  { role: 'patient', to: '/referral', label: 'Hospital Referral' },
  { role: 'doctor', to: '/referral', label: 'Hospital Referral' },
  { role: 'driver', to: '/driver', label: 'Driver Portal' },
  { role: 'admin', to: '/admin', label: 'Admin Dashboard' }
];

export default function AppShell({ children }) {
  const { user, logout } = useSession();

  function handleLogout() {
    logout();
  }

  const navigation = NAV_ITEMS.filter((item) => item.role === user?.role);

  return (
    <div className="min-h-screen bg-mist text-ink">
      <header className="border-b border-teal/10 bg-white/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="text-lg font-bold text-teal">
            CareSynapse
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive ? 'bg-teal text-white' : 'text-slate-600 hover:bg-mist hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold">{user?.name}</p>
              <p className="text-xs capitalize text-slate-500">{user?.role}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-teal/40 hover:bg-mist"
            >
              Logout
            </button>
          </div>
        </div>

        {navigation.length > 0 && (
          <nav className="flex gap-1 border-t border-slate-100 px-4 py-2 md:hidden" aria-label="Mobile navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex-1 rounded-lg px-3 py-2 text-center text-sm font-semibold ${
                    isActive ? 'bg-teal text-white' : 'bg-mist text-slate-600'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <div className="border-b border-amber-200 bg-amber-50">
        <div className="mx-auto max-w-7xl px-4 py-2 text-center text-xs font-bold uppercase tracking-[0.16em] text-amber-900 sm:px-6">
          Simulated demo data — no real patient or clinical decisions
        </div>
      </div>

      <main>{children}</main>
    </div>
  );
}
