import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getDefaultRoute } from '../components/ProtectedRoute.jsx';
import { useSession } from '../context/SessionContext.jsx';

export default function Login() {
  const { login, loading, error, clearError, isAuthenticated, user } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      const destination = location.state?.from?.pathname || getDefaultRoute(user?.role);
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, location.state, navigate, user?.role]);

  async function handleSubmit(event) {
    event.preventDefault();
    try {
      const authenticatedUser = await login(email.trim(), password);
      const destination = location.state?.from?.pathname || getDefaultRoute(authenticatedUser.role);
      navigate(destination, { replace: true });
    } catch {
      // SessionContext exposes the user-facing error.
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-mist px-4 py-10 text-ink">
      <section className="w-full max-w-md rounded-2xl border border-teal/10 bg-white p-6 shadow-sm sm:p-8">
        <Link to="/" className="text-sm font-bold uppercase tracking-[0.18em] text-teal">
          CareSynapse
        </Link>
        <h1 className="mt-5 text-3xl font-semibold">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Use a CareSynapse account to open your role-specific workspace.
        </p>

        <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          Simulated healthcare demo — never enter real credentials or patient data.
        </div>

        <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                clearError();
                setEmail(event.target.value);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/20"
              placeholder="name@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-700">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => {
                clearError();
                setPassword(event.target.value);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-teal focus:ring-2 focus:ring-teal/20"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-teal px-4 py-3 text-sm font-bold text-white transition hover:bg-ink disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <Link to="/" className="mt-6 block text-center text-sm font-semibold text-teal hover:underline">
          Back to home
        </Link>
      </section>
    </main>
  );
}
