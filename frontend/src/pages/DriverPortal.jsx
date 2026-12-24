import { useCallback, useEffect, useMemo, useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import { useSession } from '../context/SessionContext.jsx';
import useAmbulanceSocket from '../hooks/useAmbulanceSocket.js';
import useApiTask from '../hooks/useApiTask.js';
import {
  acceptAmbulanceRequest,
  getDriverOnline,
  getAmbulanceRequests,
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

function RequestCard({ request, assigned, runningId, online, onAccept, onStatus }) {
  const id = request.id;
  const status = request.status;
  const nextStatus = {
    accepted: 'on_the_way',
    on_the_way: 'picked_up',
    picked_up: 'reached'
  }[status];

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">Request {id ?? 'Unknown ID'}</p>
          <p className="mt-1 text-sm capitalize text-slate-600">
            Status: {status ?? 'Unknown'}
          </p>
        </div>
        <span className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600">
          Simulated
        </span>
      </div>

      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Request ID</dt>
          <dd className="mt-1 break-all text-slate-700">{request.id ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Pickup</dt>
          <dd className="mt-1 break-words text-slate-700">{request.pickup_text ?? 'Not provided'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Destination</dt>
          <dd className="mt-1 break-words text-slate-700">{request.destination_facility_id ?? 'Not provided'}</dd>
        </div>
        <div>
          <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">ETA</dt>
          <dd className="mt-1 text-slate-700">{request.eta_minutes == null ? 'Not provided' : `${request.eta_minutes} min`}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        {!assigned && status === 'requested' && (
          <button
            type="button"
            disabled={runningId === id || online !== true}
            onClick={() => onAccept(id)}
            className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {runningId === id ? 'Accepting...' : 'Accept trip'}
          </button>
        )}
        {assigned && nextStatus && (
          <button
            type="button"
            disabled={runningId === id}
            onClick={() => onStatus(id, nextStatus)}
            className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {runningId === id ? 'Updating...' : `Mark ${nextStatus.replaceAll('_', ' ')}`}
          </button>
        )}
        {assigned && (status === 'requested' || status === 'accepted') && (
          <button
            type="button"
            disabled={runningId === id}
            onClick={() => onStatus(id, 'cancelled')}
            className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
        )}
      </div>
    </article>
  );
}

export default function DriverPortal() {
  const { user } = useSession();
  const openTask = useApiTask([]);
  const assignedTask = useApiTask([]);
  const availabilityTask = useApiTask(null);
  const [online, setOnline] = useState(null);
  const [availabilityError, setAvailabilityError] = useState('');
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

  const socketStatus = useAmbulanceSocket(() => {
    refreshRequests();
  });

  const openRequests = useMemo(
    () => topLevelArray(openTask.data) ?? [],
    [openTask.data]
  );

  const allRequests = useMemo(
    () => topLevelArray(assignedTask.data) ?? [],
    [assignedTask.data]
  );

  const assignedTrips = useMemo(
    () => allRequests.filter((request) =>
      request?.driver_id === user?.id &&
      request.status !== 'cancelled' &&
      request.status !== 'reached'
    ),
    [allRequests, user?.id]
  );

  async function handleAvailability(nextOnline) {
    setRunningAvailability(true);
    setAvailabilityError('');
    setSuccess('');
    try {
      const result = await setDriverOnline(nextOnline);
      if (typeof result?.is_online === 'boolean') {
        setOnline(result.is_online);
      } else {
        setOnline(nextOnline);
      }
      setSuccess(nextOnline ? 'Driver availability set to online.' : 'Driver availability set to offline.');
    } catch (error) {
      setAvailabilityError(error instanceof Error ? error.message : 'Unable to update availability.');
    } finally {
      setRunningAvailability(false);
    }
  }

  async function handleAccept(requestId) {
    if (online !== true) {
      setActionError('Go online before accepting ambulance trips.');
      return;
    }
    setRunningId(requestId);
    setActionError('');
    setSuccess('');
    try {
      await acceptAmbulanceRequest(requestId);
      setSuccess('Ambulance request accepted.');
      await refreshRequests();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to accept the request.');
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
      setSuccess(`Trip status updated to ${status.replaceAll('_', ' ')}.`);
      await refreshRequests();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to update trip status.');
    } finally {
      setRunningId(null);
    }
  }

  const loading = openTask.loading || assignedTask.loading || availabilityTask.loading;
  const error = openTask.error || assignedTask.error || availabilityTask.error;

  return (
    <AppShell>
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal">Driver Portal</p>
            <h1 className="mt-1 text-3xl font-semibold">Ambulance coordination</h1>
            <p className="mt-2 text-sm text-slate-600">
              Live connection: {socketStatus}
            </p>
          </div>
          <button
            type="button"
            onClick={refreshRequests}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {success && (
          <div role="status" className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            {success}
          </div>
        )}
        {(error || actionError || availabilityError) && (
          <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error || actionError || availabilityError}
          </div>
        )}

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Availability</h2>
              <p className="mt-1 text-sm text-slate-600">
                {availabilityTask.loading
                  ? 'Loading availability...'
                  : online === null
                    ? 'Availability unavailable'
                    : online
                      ? 'Online — available to accept trips'
                      : 'Offline — go online to accept trips'}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleAvailability(true)}
                disabled={runningAvailability}
                className="rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                Go online
              </button>
              <button
                type="button"
                onClick={() => handleAvailability(false)}
                disabled={runningAvailability}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
              >
                Go offline
              </button>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section>
            <h2 className="text-lg font-semibold">Open requests</h2>
            {online !== true && (
              <p className="mt-2 text-sm text-amber-800">
                Go online before accepting trips.
              </p>
            )}
            {loading ? (
              <p className="mt-4 text-sm text-slate-600">Loading open requests...</p>
            ) : openRequests.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600">
                No open ambulance requests.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {openRequests.map((request) => (
                  <RequestCard
                    key={request.id}
                    request={request}
                    assigned={false}
                    runningId={runningId}
                    online={online}
                    onAccept={handleAccept}
                    onStatus={handleStatus}
                  />
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-lg font-semibold">Assigned trips</h2>
            {loading ? (
              <p className="mt-4 text-sm text-slate-600">Loading assigned trips...</p>
            ) : assignedTrips.length === 0 ? (
              <div className="mt-4 rounded-lg border border-dashed border-slate-300 p-5 text-sm text-slate-600">
                No active assigned trips.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                {assignedTrips.map((request) => (
                  <RequestCard
                    key={request.id}
                    request={request}
                    assigned
                    runningId={runningId}
                    online={online}
                    onAccept={handleAccept}
                    onStatus={handleStatus}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </section>
      <CareAssistant />
    </AppShell>
  );
}
