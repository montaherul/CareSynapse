import { useCallback, useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import { useSession } from '../context/SessionContext.jsx';
import useAmbulanceSocket from '../hooks/useAmbulanceSocket.js';
import useApiTask from '../hooks/useApiTask.js';
import {
  acceptAmbulanceRequest,
  getAmbulanceRequests,
  getDriverOnline,
  getOpenAmbulanceRequests,
  setDriverOnline,
  updateAmbulanceStatus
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

function formatStatus(status) {
  const labels = {
    requested: 'Requested',
    accepted: 'Accepted',
    on_the_way: 'On the way',
    picked_up: 'Patient picked up',
    reached: 'Completed',
    cancelled: 'Cancelled'
  };
  return labels[status] || (status ? String(status).replaceAll('_', ' ') : 'Unknown');
}

function StatCard({ label, value, detail, accent = false }) {
  return (
    <article className={`rounded-2xl border p-5 ${accent ? 'border-slate-lavender/40 bg-slate-lavender/10' : 'border-border-soft bg-card-warm'}`}>
      <p className="font-subhead text-xs uppercase tracking-[0.14em] text-ink-muted">{label}</p>
      <p className="font-heading mt-2 text-3xl font-semibold text-ink">{value}</p>
      {detail && <p className="mt-1 text-xs text-ink-muted">{detail}</p>}
    </article>
  );
}

function RequestCard({ request, runningId, online, onAccept }) {
  const id = request.id;
  const unavailable = 'Not provided';

  return (
    <article className="rounded-2xl border border-border-soft bg-card-warm p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">Ambulance request</p>
          <h3 className="mt-1 break-all text-base font-semibold text-ink">{id || 'Unknown request ID'}</h3>
        </div>
        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
          {formatStatus(request.status)}
        </span>
      </div>

      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Pickup</dt>
          <dd className="mt-1 text-ink">{request.pickup_text || unavailable}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Destination</dt>
          <dd className="mt-1 break-words text-ink">{request.destination_facility_id || unavailable}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Priority</dt>
          <dd className="mt-1 text-ink">{request.priority || unavailable}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">ETA</dt>
          <dd className="mt-1 text-ink">{request.eta_minutes == null ? unavailable : `${request.eta_minutes} minutes`}</dd>
        </div>
      </dl>

      <button
        type="button"
        disabled={runningId === id || online !== true}
        onClick={() => onAccept(id)}
        className="mt-5 w-full rounded-full bg-espresso px-5 py-3 text-sm font-semibold text-cream-soft transition hover:bg-espresso-soft disabled:cursor-not-allowed disabled:opacity-50"
      >
        {runningId === id ? 'Accepting trip...' : 'Accept Trip'}
      </button>
      {online !== true && (
        <p className="mt-2 text-center text-xs text-amber-800">Go online to accept this request.</p>
      )}
    </article>
  );
}

function TripProgress({ status }) {
  const steps = [
    { key: 'accepted', label: 'Accepted' },
    { key: 'on_the_way', label: 'On the way' },
    { key: 'picked_up', label: 'Patient picked up' },
    { key: 'reached', label: 'Completed' }
  ];
  const statusIndex = {
    accepted: 0,
    on_the_way: 1,
    picked_up: 2,
    reached: 3
  }[status] ?? -1;

  return (
    <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Trip progress">
      {steps.map((step, index) => {
        const complete = index <= statusIndex;
        return (
          <li key={step.key} className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                complete ? 'bg-slate-lavender text-white' : 'bg-card text-ink-muted ring-1 ring-border-soft'
              }`}
            >
              {index + 1}
            </span>
            <span className={`text-xs ${complete ? 'font-semibold text-ink' : 'text-ink-muted'}`}>
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function ActiveTripCard({ trip, runningId, onStatus }) {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const nextStatus = {
    accepted: 'on_the_way',
    on_the_way: 'picked_up',
    picked_up: 'reached'
  }[trip.status];

  const nextLabel = {
    on_the_way: 'Mark arrived at pickup',
    picked_up: 'Mark patient picked up',
    reached: 'Mark completed'
  }[nextStatus];

  return (
    <article className="rounded-2xl border border-slate-lavender/35 bg-card-warm p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">Active trip</p>
          <h3 className="mt-1 break-all text-base font-semibold text-ink">{trip.id}</h3>
        </div>
        <span className="rounded-full bg-slate-lavender/15 px-3 py-1 text-xs font-semibold text-slate-lavender">
          {formatStatus(trip.status)}
        </span>
      </div>

      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Pickup</dt>
          <dd className="mt-1 text-ink">{trip.pickup_text || 'Not provided'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Destination</dt>
          <dd className="mt-1 break-words text-ink">{trip.destination_facility_id || 'Not provided'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">ETA</dt>
          <dd className="mt-1 text-ink">{trip.eta_minutes == null ? 'Not provided' : `${trip.eta_minutes} minutes`}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Status</dt>
          <dd className="mt-1 text-ink">{formatStatus(trip.status)}</dd>
        </div>
      </dl>

      <TripProgress status={trip.status} />

      <div className="mt-5 flex flex-wrap gap-3">
        {nextStatus && (
          <button
            type="button"
            disabled={runningId === trip.id}
            onClick={() => onStatus(trip.id, nextStatus)}
            className="rounded-full bg-espresso px-5 py-3 text-sm font-semibold text-cream-soft disabled:cursor-not-allowed disabled:opacity-50"
          >
            {runningId === trip.id ? 'Updating...' : nextLabel}
          </button>
        )}
        {(trip.status === 'requested' || trip.status === 'accepted') && (
          confirmCancel ? (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-urgent/30 bg-urgent/5 px-3 py-2">
              <span className="text-xs font-semibold text-urgent">Cancel this trip?</span>
              <button
                type="button"
                disabled={runningId === trip.id}
                onClick={() => {
                  onStatus(trip.id, 'cancelled');
                  setConfirmCancel(false);
                }}
                className="rounded-full bg-urgent px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Confirm cancel
              </button>
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="rounded-full border border-border-soft px-4 py-2 text-xs font-semibold text-ink"
              >
                Keep trip
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={runningId === trip.id}
              onClick={() => setConfirmCancel(true)}
              className="rounded-full border border-urgent/40 px-5 py-3 text-sm font-semibold text-urgent disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel trip
            </button>
          )
        )}
      </div>
    </article>
  );
}

function HistoryRow({ trip }) {
  return (
    <article className="flex flex-col gap-3 rounded-2xl border border-border-soft bg-card-warm p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="break-all text-sm font-semibold text-ink">{trip.id}</p>
        <p className="mt-1 text-xs text-ink-muted">
          {trip.pickup_text || 'Pickup not provided'} → {trip.destination_facility_id || 'Destination not provided'}
        </p>
      </div>
      <span className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${
        trip.status === 'reached'
          ? 'bg-emerald-100 text-emerald-800'
          : 'bg-slate-100 text-slate-700'
      }`}>
        {formatStatus(trip.status)}
      </span>
    </article>
  );
}

export default function DriverPortal() {
  const { user } = useSession();
  const openTask = useApiTask([]);
  const assignedTask = useApiTask([]);
  const availabilityTask = useApiTask(null);
  const [online, setOnline] = useState(null);
  const [success, setSuccess] = useState('');
  const [actionError, setActionError] = useState('');
  const [runningId, setRunningId] = useState(null);
  const [runningAvailability, setRunningAvailability] = useState(false);

  const refreshRequests = useCallback(async () => {
    const [, , availabilityResult] = await Promise.all([
      openTask.execute(getOpenAmbulanceRequests),
      assignedTask.execute(getAmbulanceRequests),
      availabilityTask.execute(getDriverOnline)
    ]);
    if (availabilityResult?.ok && typeof availabilityResult.data?.online === 'boolean') {
      setOnline(availabilityResult.data.online);
    }
  }, [openTask.execute, assignedTask.execute, availabilityTask.execute]);

  useEffect(() => {
    refreshRequests();
  }, [refreshRequests]);

  const socketStatus = useAmbulanceSocket(() => refreshRequests());

  const openRequests = useMemo(
    () => topLevelArray(openTask.data) ?? [],
    [openTask.data]
  );

  const allRequests = useMemo(
    () => topLevelArray(assignedTask.data) ?? [],
    [assignedTask.data]
  );

  const assignedTrips = useMemo(
    () => allRequests.filter((trip) =>
      trip?.driver_id === user?.id &&
      ['accepted', 'on_the_way', 'picked_up'].includes(trip.status)
    ),
    [allRequests, user?.id]
  );

  const tripHistory = useMemo(
    () => allRequests
      .filter((trip) => trip?.driver_id === user?.id && ['reached', 'cancelled'].includes(trip.status))
      .sort((a, b) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || ''))),
    [allRequests, user?.id]
  );

  const completedCount = tripHistory.filter((trip) => trip.status === 'reached').length;
  const loading = openTask.loading || assignedTask.loading || availabilityTask.loading;
  const error = openTask.error || assignedTask.error || availabilityTask.error || actionError;

  async function handleAvailability(nextOnline) {
    setRunningAvailability(true);
    setActionError('');
    setSuccess('');
    try {
      const result = await setDriverOnline(nextOnline);
      if (typeof result?.is_online === 'boolean') {
        setOnline(result.is_online);
      } else {
        setOnline(nextOnline);
      }
      setSuccess(nextOnline ? 'Availability updated: you are now online.' : 'Availability updated: you are now offline.');
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to update availability.');
    } finally {
      setRunningAvailability(false);
    }
  }

  async function handleAccept(requestId) {
    if (online !== true) {
      setActionError('Go online before accepting a trip.');
      return;
    }
    setRunningId(requestId);
    setActionError('');
    setSuccess('');
    try {
      await acceptAmbulanceRequest(requestId);
      setSuccess('Trip accepted successfully.');
      await refreshRequests();
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to accept the trip.');
    } finally {
      setRunningId(null);
    }
  }

  async function handleStatus(requestId, status) {
    setRunningId(requestId);
    setActionError('');
    setSuccess('');
    try {
      await updateAmbulanceStatus(requestId, status);
      setSuccess(status === 'cancelled'
        ? 'Trip cancelled.'
        : `Trip updated to ${formatStatus(status).toLowerCase()}.`);
      await refreshRequests();
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to update the trip.');
    } finally {
      setRunningId(null);
    }
  }

  return (
    <AppShell>
      <section className="raisa-driver mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <header className="rounded-3xl border border-border-soft bg-card-warm p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">Driver workspace</p>
              <h1 className="font-heading mt-2 text-3xl font-semibold text-ink sm:text-4xl">
                {user?.name || 'Driver'}
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-semibold ${
                  online ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                }`}>
                  <span className={`h-2 w-2 rounded-full ${online ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  {online ? 'Online' : 'Offline'}
                </span>
                <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 font-semibold ${
                  socketStatus === 'connected'
                    ? 'bg-slate-lavender/10 text-slate-lavender'
                    : 'bg-urgent/10 text-urgent'
                }`}>
                  <span className="h-2 w-2 rounded-full bg-current" />
                  {socketStatus === 'connected' ? 'Live updates' : socketStatus === 'error' ? 'Realtime unavailable' : 'Realtime disconnected'}
                </span>
                {openRequests.length > 0 && (
                  <span className="rounded-full bg-amber-100 px-3 py-1.5 font-semibold text-amber-800" aria-label={`${openRequests.length} open requests`}>
                    {openRequests.length} notification{openRequests.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleAvailability(!online)}
                disabled={runningAvailability || online === null}
                className={`min-w-36 rounded-full px-6 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  online
                    ? 'border border-urgent/40 bg-card text-urgent'
                    : 'bg-espresso text-cream-soft'
                }`}
              >
                {runningAvailability ? 'Updating...' : online ? 'Go Offline' : 'Go Online'}
              </button>
              <button
                type="button"
                onClick={refreshRequests}
                disabled={loading}
                className="rounded-full border border-border-soft bg-card px-4 py-3 text-sm font-semibold text-ink disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? 'Refreshing...' : 'Refresh'}
              </button>
            </div>
          </div>
        </header>

        {success && (
          <div role="status" className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {success}
          </div>
        )}
        {error && (
          <div role="alert" className="mt-5 rounded-2xl border border-urgent/30 bg-urgent/10 px-4 py-3 text-sm font-medium text-urgent">
            {error}
          </div>
        )}

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <StatCard label="Available requests" value={openRequests.length} detail="Unassigned open trips" accent={openRequests.length > 0} />
          <StatCard label="Active trips" value={assignedTrips.length} detail="Assigned to you" />
          <StatCard label="Completed trips" value={completedCount} detail="Reached status in the latest 100 results" />
        </div>

        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <section aria-labelledby="available-requests-heading">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">Dispatch queue</p>
                <h2 id="available-requests-heading" className="font-heading mt-1 text-2xl font-semibold text-ink">Available Ambulance Requests</h2>
              </div>
              <span className="text-xs text-ink-muted">{openRequests.length} available</span>
            </div>

            {loading ? (
              <div className="mt-4 rounded-2xl border border-border-soft bg-card-warm p-6 text-sm text-ink-muted">Loading available requests...</div>
            ) : openRequests.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border-soft bg-card-warm p-8 text-center">
                <p className="font-semibold text-ink">No open ambulance requests</p>
                <p className="mt-2 text-sm text-ink-muted">New unassigned requests will appear here automatically.</p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {openRequests.map((request) => (
                  <RequestCard
                    key={request.id}
                    request={request}
                    runningId={runningId}
                    online={online}
                    onAccept={handleAccept}
                  />
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="active-trip-heading">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">Current assignment</p>
                <h2 id="active-trip-heading" className="font-heading mt-1 text-2xl font-semibold text-ink">Active Trip</h2>
              </div>
            </div>

            {loading ? (
              <div className="mt-4 rounded-2xl border border-border-soft bg-card-warm p-6 text-sm text-ink-muted">Loading active trip...</div>
            ) : assignedTrips.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-border-soft bg-card-warm p-8 text-center">
                <p className="font-semibold text-ink">No active assigned trip</p>
                <p className="mt-2 text-sm text-ink-muted">Accept an open request to begin a trip.</p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {assignedTrips.map((trip) => (
                  <ActiveTripCard
                    key={trip.id}
                    trip={trip}
                    runningId={runningId}
                    onStatus={handleStatus}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="mt-8" aria-labelledby="trip-history-heading">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-muted">Recent activity</p>
              <h2 id="trip-history-heading" className="font-heading mt-1 text-2xl font-semibold text-ink">Trip History</h2>
            </div>
          </div>
          {loading ? (
            <div className="mt-4 rounded-2xl border border-border-soft bg-card-warm p-6 text-sm text-ink-muted">Loading trip history...</div>
          ) : tripHistory.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-border-soft bg-card-warm p-6 text-sm text-ink-muted">
              No completed or cancelled trips are available in the current results.
            </div>
          ) : (
            <div className="mt-4 grid gap-3">
              {tripHistory.map((trip) => (
                <HistoryRow key={trip.id} trip={trip} />
              ))}
            </div>
          )}
        </section>
      </section>
      <CareAssistant />
    </AppShell>
  );
}
