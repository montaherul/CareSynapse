import { Link } from 'react-router-dom';
import { useSession } from '../context/SessionContext.jsx';
import { getDefaultRoute } from '../components/ProtectedRoute.jsx';

export default function Landing() {
  const { isAuthenticated, user } = useSession();
  const destination = isAuthenticated ? getDefaultRoute(user?.role) : '/login';

  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4 py-8 sm:px-8">
      <section className="grid w-full max-w-6xl overflow-hidden rounded-[36px] bg-cream-soft shadow-sm ring-1 ring-border-soft md:grid-cols-12">
        <div className="relative flex min-h-[320px] flex-col items-center justify-center overflow-hidden bg-espresso p-10 text-cream-soft md:col-span-5 md:min-h-[640px]">
          <div className="pointer-events-none absolute h-72 w-72 rounded-full bg-slate-lavender/30 blur-3xl" />
          <img
            src="/caresynapse-logo.jpeg"
            alt="CareSynapse"
            className="relative h-40 w-40 object-contain mix-blend-lighten brightness-105 contrast-110 sm:h-52 sm:w-52"
          />
          <span className="font-heading mt-3 text-3xl italic font-bold tracking-wide sm:text-4xl">
            Care<span className="text-slate-lavender">Synapse</span>
          </span>
          <span className="mt-3 font-mono text-[10px] uppercase tracking-[0.26em] text-cream-soft/60">
            Connected clinical care
          </span>
        </div>

        <div className="flex flex-col justify-center p-8 sm:p-12 md:col-span-7">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-slate-lavender-dark">
            Care coordination · Simulated demo
          </p>
          <h1 className="font-heading mt-5 max-w-xl text-4xl font-bold leading-tight text-ink sm:text-6xl">
            No patient travels blind.
          </h1>
          <p className="font-subhead mt-5 max-w-xl text-base leading-7 text-ink-muted sm:text-lg">
            এক জায়গায় রোগীর care history, হাসপাতালের capacity আর জরুরি referral—যাতে
            রোগী ও পরিবার পরের পদক্ষেপটা বুঝে নিতে পারে।
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={destination}
              className="rounded-full bg-espresso px-6 py-3 text-sm font-medium text-cream-soft shadow-sm transition hover:bg-espresso-soft"
            >
              {isAuthenticated ? 'Open my workspace' : 'Sign in'}
            </Link>
            <span className="rounded-full border border-border-soft bg-card-warm px-4 py-2 text-xs font-semibold text-ink-muted">
              Simulated data only
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
