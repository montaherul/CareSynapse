import { Link } from 'react-router-dom';
import { useSession } from '../context/SessionContext.jsx';
import { getDefaultRoute } from '../components/ProtectedRoute.jsx';

export default function Landing() {
  const { isAuthenticated, user } = useSession();
  const destination = isAuthenticated ? getDefaultRoute(user?.role) : '/login';

  return (
    <main className="min-h-screen bg-mist px-5 py-10 text-ink">
      <section className="mx-auto flex min-h-[75vh] max-w-5xl flex-col justify-center">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-teal">CareSynapse</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight sm:text-6xl">
          No patient travels blind.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-600">
          একটি simulated care coordination demo-এর প্রাথমিক app shell।
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            to={destination}
            className="rounded-lg bg-teal px-5 py-3 text-sm font-bold text-white transition hover:bg-ink"
          >
            {isAuthenticated ? 'Open my workspace' : 'Sign in'}
          </Link>
          <span className="rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900">
            Simulated demo
          </span>
        </div>
      </section>
    </main>
  );
}
