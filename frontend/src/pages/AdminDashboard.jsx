import { useCallback, useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import useAmbulanceSocket from '../hooks/useAmbulanceSocket.js';
import useApiTask from '../hooks/useApiTask.js';
import {
  confirmPatientLink,
  forecastDemand,
  getAdminAuditLogs,
  getAdminPatientLinks,
  getAmbulanceRequests,
  getCapacityBoard,
  getFacilities,
  getReferrals,
  matchPatients,
  rejectPatientLink
} from '../services/careSynapseApi.js';
import CareAssistant from '../components/CareAssistant.jsx';
function topLevelArray(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return null;
  for (const candidate of Object.values(value)) {
    if (Array.isArray(candidate)) return candidate;
  }
  return null;
}

function DataCard({ id, title, children }) {
  return (
    <section id={id} className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function EmptyState({ message }) {
  return (
    <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600">
      {message}
    </div>
  );
}

function JsonRecord({ value }) {
  return (
    <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

function formatValue(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

export default function AdminDashboard() {
  const facilitiesTask = useApiTask([]);
  const capacityTask = useApiTask([]);
  const referralsTask = useApiTask([]);
  const ambulanceTask = useApiTask([]);
  const auditTask = useApiTask({ entries: [] });
  const linksTask = useApiTask([]);
  const forecastTask = useApiTask(null);
  const matchTask = useApiTask(null);

  const [forecastSeries, setForecastSeries] = useState('');
  const [recordA, setRecordA] = useState('{}');
  const [recordB, setRecordB] = useState('{}');
  const [auditOffset, setAuditOffset] = useState(0);
  const [linkOffset, setLinkOffset] = useState(0);
  const [linkRunningId, setLinkRunningId] = useState(null);
  const [dashboardSuccess, setDashboardSuccess] = useState('');
  const [dashboardError, setDashboardError] = useState('');
  const pageSize = 50;

  const refreshDashboard = useCallback(async () => {
    await Promise.all([
      facilitiesTask.execute(getFacilities),
      capacityTask.execute(getCapacityBoard),
      referralsTask.execute(getReferrals),
      ambulanceTask.execute(getAmbulanceRequests),
      auditTask.execute(() => getAdminAuditLogs({ limit: pageSize, offset: auditOffset })),
      linksTask.execute(() => getAdminPatientLinks({ limit: pageSize, offset: linkOffset }))
    ]);
  }, [
    facilitiesTask.execute,
    capacityTask.execute,
    referralsTask.execute,
    ambulanceTask.execute,
    auditTask.execute,
    linksTask.execute,
    auditOffset,
    linkOffset
  ]);

  useEffect(() => {
    refreshDashboard();
  }, [refreshDashboard]);

  const socketStatus = useAmbulanceSocket(() => {
    refreshDashboard();
  });

  const facilities = useMemo(
    () => topLevelArray(facilitiesTask.data) ?? [],
    [facilitiesTask.data]
  );
  const capacity = useMemo(
    () => topLevelArray(capacityTask.data) ?? [],
    [capacityTask.data]
  );
  const referrals = useMemo(
    () => topLevelArray(referralsTask.data) ?? [],
    [referralsTask.data]
  );
  const ambulanceRequests = useMemo(
    () => topLevelArray(ambulanceTask.data) ?? [],
    [ambulanceTask.data]
  );
  const auditEntries = useMemo(
    () => topLevelArray(auditTask.data) ?? [],
    [auditTask.data]
  );
  const patientLinks = useMemo(
    () => topLevelArray(linksTask.data) ?? [],
    [linksTask.data]
  );

  const activeReferrals = referrals.filter((referral) =>
    !['completed', 'cancelled', 'expired', 'declined'].includes(referral?.status)
  );
  const activeTrips = ambulanceRequests.filter((request) =>
    request?.status && !['reached', 'cancelled'].includes(request.status)
  );

  async function handleForecast(event) {
    event.preventDefault();
    const series = forecastSeries
      .split(',')
      .map((value) => value.trim())
      .filter((value) => value !== '')
      .map((value) => Number(value));

    if (series.length === 0 || series.some((value) => !Number.isFinite(value))) {
      await forecastTask.execute(() => Promise.reject(new Error('Enter a comma-separated series of finite numbers.')));
      return;
    }

    await forecastTask.execute(() => forecastDemand({ series, horizon: 7, holdoutDays: 14 }));
  }

  async function handleMatch(event) {
    event.preventDefault();
    let parsedA;
    let parsedB;
    try {
      parsedA = JSON.parse(recordA);
      parsedB = JSON.parse(recordB);
    } catch {
      await matchTask.execute(() => Promise.reject(new Error('Record A and Record B must be valid JSON objects.')));
      return;
    }

    if (
      !parsedA ||
      typeof parsedA !== 'object' ||
      Array.isArray(parsedA) ||
      !parsedB ||
      typeof parsedB !== 'object' ||
      Array.isArray(parsedB)
    ) {
      await matchTask.execute(() => Promise.reject(new Error('Record A and Record B must be JSON objects.')));
      return;
    }

    await matchTask.execute(() => matchPatients({ recordA: parsedA, recordB: parsedB }));
  }

  async function handlePatientLink(linkId, decision) {
    if (linkRunningId) return;
    setLinkRunningId(linkId);
    setDashboardError('');
    setDashboardSuccess('');
    try {
      if (decision === 'confirmed') {
        await confirmPatientLink(linkId);
        setDashboardSuccess('Patient link confirmed.');
      } else {
        await rejectPatientLink(linkId);
        setDashboardSuccess('Patient link rejected.');
      }
      await refreshDashboard();
    } catch (requestError) {
      setDashboardError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to update the patient link.'
      );
    } finally {
      setLinkRunningId(null);
    }
  }

  const loading = (
    facilitiesTask.loading ||
    capacityTask.loading ||
    referralsTask.loading ||
    ambulanceTask.loading ||
    auditTask.loading ||
    linksTask.loading
  );
  const error = [
    facilitiesTask.error,
    capacityTask.error,
    referralsTask.error,
    ambulanceTask.error,
    auditTask.error,
    linksTask.error
  ].find(Boolean) || '';

  return (
    <AppShell>
      <section id="admin-overview" className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal">Admin Dashboard</p>
            <h1 className="mt-1 text-3xl font-semibold">Operations overview</h1>
            <p className="mt-2 text-sm text-slate-600">Live connection: {socketStatus}</p>
          </div>
          <button
            type="button"
            onClick={refreshDashboard}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {dashboardError && (
          <div role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {dashboardError}
          </div>
        )}
        {dashboardSuccess && (
          <div role="status" className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {dashboardSuccess}
          </div>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-600">Facilities</p>
            <p className="mt-2 text-2xl font-semibold">{facilities.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-600">Active referrals</p>
            <p className="mt-2 text-2xl font-semibold">{activeReferrals.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-600">Active trips</p>
            <p className="mt-2 text-2xl font-semibold">{activeTrips.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-600">Patient links</p>
            <p className="mt-2 text-2xl font-semibold">{patientLinks.length}</p>
          </div>
        </div>

        {loading && (
          <p className="mt-6 text-sm text-slate-600">Loading dashboard data...</p>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <DataCard id="admin-capacity" title="Capacity board">
            {capacity.length === 0 ? (
              <EmptyState message="No capacity records were returned." />
            ) : (
              <div className="mt-4 space-y-3">
                {capacity.map((entry, index) => {
                  const facility = entry?.facility ?? entry;
                  const resources = Array.isArray(entry?.resources) ? entry.resources : [];
                  return (
                    <article key={facility?.id ?? index} className="rounded-lg border border-slate-200 p-4">
                      <p className="font-semibold">{formatValue(facility?.name)}</p>
                      <p className="mt-1 text-sm text-slate-600">{formatValue(facility?.type)}</p>
                      {resources.length === 0 ? (
                        <p className="mt-3 text-sm text-slate-500">No resources reported.</p>
                      ) : (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          {resources.map((resource) => (
                            <div key={resource.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                              <p className="font-semibold">{formatValue(resource.resource_type)}</p>
                              <p className="mt-1 text-slate-600">
                                Available {formatValue(resource.available)} / {formatValue(resource.total)}
                              </p>
                              {resource.specialty && (
                                <p className="mt-1 text-xs text-slate-500">{resource.specialty}</p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </DataCard>

          <DataCard id="admin-ambulance" title="Ambulance activity">
            {ambulanceRequests.length === 0 ? (
              <EmptyState message="No ambulance requests were returned." />
            ) : (
              <div className="mt-4 space-y-3">
                {ambulanceRequests.map((request, index) => (
                  <article key={request?.id ?? index} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">Trip {formatValue(request?.id)}</p>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize">
                        {formatValue(request?.status)}
                      </span>
                    </div>
                    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div><dt className="text-slate-500">Driver</dt><dd>{formatValue(request?.driver_id)}</dd></div>
                      <div><dt className="text-slate-500">ETA</dt><dd>{request?.eta_minutes == null ? '—' : `${request.eta_minutes} min`}</dd></div>
                      <div><dt className="text-slate-500">Pickup</dt><dd>{formatValue(request?.pickup_text)}</dd></div>
                      <div><dt className="text-slate-500">Destination</dt><dd>{formatValue(request?.destination_facility_id)}</dd></div>
                    </dl>
                  </article>
                ))}
              </div>
            )}
          </DataCard>

          <DataCard id="admin-referrals" title="Referrals">
            {referrals.length === 0 ? (
              <EmptyState message="No referrals were returned." />
            ) : (
              <div className="mt-4 space-y-3">
                {referrals.map((referral, index) => (
                  <article key={referral?.id ?? index} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">Referral {formatValue(referral?.id)}</p>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize">
                        {formatValue(referral?.status)}
                      </span>
                    </div>
                    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div><dt className="text-slate-500">From</dt><dd>{formatValue(referral?.from_facility_id)}</dd></div>
                      <div><dt className="text-slate-500">To</dt><dd>{formatValue(referral?.to_facility_id)}</dd></div>
                      <div><dt className="text-slate-500">Specialty</dt><dd>{formatValue(referral?.specialty_needed)}</dd></div>
                      <div><dt className="text-slate-500">Hold expires</dt><dd>{formatValue(referral?.hold_expires_at)}</dd></div>
                    </dl>
                  </article>
                ))}
              </div>
            )}
          </DataCard>

          <DataCard id="admin-links" title="Patient links">
            {patientLinks.length === 0 ? (
              <EmptyState message="No patient links were returned." />
            ) : (
              <>
                <div className="mt-4 space-y-3">
                  {patientLinks.map((link, index) => (
                    <article key={link?.id ?? index} className="rounded-lg border border-slate-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold">
                            {formatValue(link?.patient_a_name)} ↔ {formatValue(link?.patient_b_name)}
                          </p>
                          <p className="mt-1 text-sm text-slate-600">
                            Match score {formatValue(link?.match_score)} · {formatValue(link?.status)}
                          </p>
                        </div>
                        {link?.status === 'pending' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={linkRunningId === link.id}
                              onClick={() => handlePatientLink(link.id, 'confirmed')}
                              className="rounded-lg bg-teal px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {linkRunningId === link.id ? 'Updating...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              disabled={linkRunningId === link.id}
                              onClick={() => handlePatientLink(link.id, 'rejected')}
                              className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-600">
                    Showing {patientLinks.length === 0 ? 0 : linkOffset + 1}–
                    {linkOffset + patientLinks.length}
                  </span>
                  <div className="flex gap-2">
                    <button type="button" disabled={linkOffset === 0} onClick={() => setLinkOffset(Math.max(0, linkOffset - pageSize))} className="rounded border px-3 py-2 disabled:opacity-50">Previous</button>
                    <button type="button" disabled={patientLinks.length < pageSize} onClick={() => setLinkOffset(linkOffset + pageSize)} className="rounded border px-3 py-2 disabled:opacity-50">Next</button>
                  </div>
                </div>
              </>
            )}
          </DataCard>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <DataCard id="admin-audit" title="Audit logs">
            {auditEntries.length === 0 ? (
              <EmptyState message="No audit log entries were returned." />
            ) : (
              <>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-2 py-2">Time</th>
                        <th className="px-2 py-2">Actor</th>
                        <th className="px-2 py-2">Action</th>
                        <th className="px-2 py-2">Entity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditEntries.map((entry, index) => (
                        <tr key={`${entry?.created_at ?? 'audit'}-${index}`} className="border-b border-slate-100">
                          <td className="px-2 py-3 align-top text-slate-600">{formatValue(entry?.created_at)}</td>
                          <td className="px-2 py-3 align-top">{formatValue(entry?.actor_role)}</td>
                          <td className="px-2 py-3 align-top font-semibold">{formatValue(entry?.action)}</td>
                          <td className="px-2 py-3 align-top text-slate-600">{formatValue(entry?.entity_type)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                  <span className="text-slate-600">
                    Showing {auditEntries.length === 0 ? 0 : auditOffset + 1}–
                    {auditOffset + auditEntries.length}
                  </span>
                  <div className="flex gap-2">
                    <button type="button" disabled={auditOffset === 0} onClick={() => setAuditOffset(Math.max(0, auditOffset - pageSize))} className="rounded border px-3 py-2 disabled:opacity-50">Previous</button>
                    <button type="button" disabled={auditEntries.length < pageSize} onClick={() => setAuditOffset(auditOffset + pageSize)} className="rounded border px-3 py-2 disabled:opacity-50">Next</button>
                  </div>
                </div>
              </>
            )}
          </DataCard>

          <div className="space-y-6">
            <DataCard id="admin-forecast" title="Demand forecast action">
              <form className="mt-4" onSubmit={handleForecast}>
                <label className="block text-sm font-semibold text-slate-700" htmlFor="forecast-series">
                  Numeric demand series
                </label>
                <input
                  id="forecast-series"
                  type="text"
                  value={forecastSeries}
                  onChange={(event) => setForecastSeries(event.target.value)}
                  placeholder="Example: 10,12,11"
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={forecastTask.loading}
                  className="mt-3 rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {forecastTask.loading ? 'Forecasting...' : 'Run forecast'}
                </button>
              </form>
              {forecastTask.error && (
                <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {forecastTask.error}
                </div>
              )}
              {forecastTask.data && (
                <div className="mt-4">
                  <JsonRecord value={forecastTask.data} />
                </div>
              )}
            </DataCard>

            <DataCard id="admin-matching" title="Duplicate-record match action">
              <form className="mt-4 space-y-3" onSubmit={handleMatch}>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold text-slate-700">Record A</span>
                  <textarea
                    value={recordA}
                    onChange={(event) => setRecordA(event.target.value)}
                    rows={5}
                    className="w-full rounded-lg border border-slate-300 p-3 text-xs"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold text-slate-700">Record B</span>
                  <textarea
                    value={recordB}
                    onChange={(event) => setRecordB(event.target.value)}
                    rows={5}
                    className="w-full rounded-lg border border-slate-300 p-3 text-xs"
                  />
                </label>
                <button
                  type="submit"
                  disabled={matchTask.loading}
                  className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {matchTask.loading ? 'Matching...' : 'Run match'}
                </button>
              </form>
              {matchTask.error && (
                <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {matchTask.error}
                </div>
              )}
              {matchTask.data && (
                <div className="mt-4">
                  <JsonRecord value={matchTask.data} />
                </div>
              )}
            </DataCard>
          </div>
        </div>
      </section>
      <CareAssistant />
    </AppShell>
  );
}
