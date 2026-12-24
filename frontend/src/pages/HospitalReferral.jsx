import { useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import { useSession } from '../context/SessionContext.jsx';
import useReferralCoordination from '../hooks/useReferralCoordination.js';

function JsonRecord({ value }) {
  return (
    <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function EmptyState({ message }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600">
      {message}
    </div>
  );
}

export default function HospitalReferral() {
  const { user } = useSession();
  const [requiredSpecialty, setRequiredSpecialty] = useState('');
  const {
    facilities,
    capacity,
    referrals,
    ambulanceRequests,
    ranking,
    loading,
    error,
    rankingLoading,
    rankingError,
    refreshAll,
    rank
  } = useReferralCoordination();

  async function handleRank() {
    await rank(requiredSpecialty);
  }

  return (
    <AppShell>
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal">Hospital Referral</p>
            <h1 className="mt-1 text-3xl font-semibold">Referral coordination</h1>
            <p className="mt-2 text-sm text-slate-600">
              Read-only coordination view for {user?.name} ({user?.role}). Data is simulated.
            </p>
          </div>
          <button
            type="button"
            onClick={refreshAll}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Facilities</h2>
            {loading ? (
              <p className="mt-4 text-sm text-slate-600">Loading facilities...</p>
            ) : facilities.length === 0 ? (
              <div className="mt-4">
                <EmptyState message="No facilities were returned." />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {facilities.map((facility, index) => (
                  <JsonRecord key={facility?.id ?? index} value={facility} />
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Capacity board</h2>
            {loading ? (
              <p className="mt-4 text-sm text-slate-600">Loading capacity...</p>
            ) : capacity.length === 0 ? (
              <div className="mt-4">
                <EmptyState message="No capacity records were returned." />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {capacity.map((entry, index) => (
                  <JsonRecord key={entry?.id ?? index} value={entry} />
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Hospital ranking</h2>
              <p className="mt-1 text-sm text-slate-600">
                Ranking is an explicit AI action. It does not create or change a referral.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-slate-600">Required specialty</span>
                <input
                  type="text"
                  value={requiredSpecialty}
                  onChange={(event) => setRequiredSpecialty(event.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Optional"
                />
              </label>
              <button
                type="button"
                onClick={handleRank}
                disabled={rankingLoading || facilities.length === 0}
                className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {rankingLoading ? 'Ranking...' : 'Rank hospitals'}
              </button>
            </div>
          </div>

          {rankingError && (
            <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {rankingError}
            </div>
          )}
          {ranking === null ? (
            <div className="mt-4">
              <EmptyState message="Run ranking to view the current AI result and score breakdown." />
            </div>
          ) : (
            <div className="mt-4">
              <JsonRecord value={ranking} />
            </div>
          )}
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Referrals and bed holds</h2>
            {loading ? (
              <p className="mt-4 text-sm text-slate-600">Loading referrals...</p>
            ) : referrals.length === 0 ? (
              <div className="mt-4">
                <EmptyState message="No referrals were returned." />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {referrals.map((referral, index) => (
                  <JsonRecord key={referral?.id ?? index} value={referral} />
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Ambulance coordination</h2>
            {loading ? (
              <p className="mt-4 text-sm text-slate-600">Loading ambulance requests...</p>
            ) : ambulanceRequests.length === 0 ? (
              <div className="mt-4">
                <EmptyState message="No ambulance requests were returned." />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {ambulanceRequests.map((request, index) => (
                  <JsonRecord key={request?.id ?? index} value={request} />
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
    </AppShell>
  );
}
