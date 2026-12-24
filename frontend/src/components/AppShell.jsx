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
    <div className="raisa-shell min-h-screen bg-cream-soft text-ink">
      <header className="border-b border-espresso/20 bg-espresso text-cream-soft">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" className="font-heading text-2xl italic font-bold text-cream-soft">
            CareSynapse
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-slate-lavender text-white'
                      : 'text-cream-soft/70 hover:bg-espresso-soft hover:text-cream-soft'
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
              <p className="text-xs capitalize text-cream-soft/60">{user?.role}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-full border border-cream-soft/25 px-4 py-2 text-sm font-semibold text-cream-soft transition hover:bg-cream-soft/10"
            >
              Logout
            </button>
          </div>
        </div>

        {navigation.length > 0 && (
          <nav className="flex gap-1 border-t border-cream-soft/15 px-4 py-2 md:hidden" aria-label="Mobile navigation">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex-1 rounded-lg px-3 py-2 text-center text-sm font-semibold ${
                    isActive
                      ? 'bg-slate-lavender text-white'
                      : 'bg-espresso-soft text-cream-soft/70'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <div className="demo-banner border-b border-border-soft bg-card-warm">
        <div className="mx-auto max-w-7xl px-4 py-2 text-center font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-ink-muted sm:px-6">
          Simulated demo data — no real patient or clinical decisions
        </div>
      </div>

      <main className="raisa-content">{children}</main>
    </div>
  );
}
