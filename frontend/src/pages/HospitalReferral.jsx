import { useState } from 'react';
import AppShell from '../components/AppShell.jsx';
import { useSession } from '../context/SessionContext.jsx';
import useAmbulanceSocket from '../hooks/useAmbulanceSocket.js';
import useReferralCoordination from '../hooks/useReferralCoordination.js';
import {
  acceptReferral,
  createReferral,
  declineReferral,
  requestAmbulance
} from '../services/careSynapseApi.js';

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
  const [patientId, setPatientId] = useState('');
  const [fromFacilityId, setFromFacilityId] = useState('');
  const [toFacilityId, setToFacilityId] = useState('');
  const [resourceType, setResourceType] = useState('bed');
  const [referralHoldVersion, setReferralHoldVersion] = useState('');
  const [referralHoldMinutes, setReferralHoldMinutes] = useState('15');
  const [ambulanceReferralId, setAmbulanceReferralId] = useState('');
  const [pickupText, setPickupText] = useState('');
  const [destinationFacilityId, setDestinationFacilityId] = useState('');
  const [etaMinutes, setEtaMinutes] = useState('');
  const [ambulancePatientId, setAmbulancePatientId] = useState('');
  const [runningId, setRunningId] = useState(null);
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionError, setActionError] = useState('');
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
  const socketStatus = useAmbulanceSocket(() => {
    refreshAll();
  });

  async function handleRank() {
    await rank(requiredSpecialty);
  }

  async function handleCreateReferral(event) {
    event.preventDefault();
    setActionError('');
    setActionSuccess('');
    setRunningId('create-referral');
    try {
      const input = {
        patientId,
        ...(fromFacilityId ? { fromFacilityId } : {}),
        ...(toFacilityId ? { toFacilityId } : {}),
        ...(requiredSpecialty ? { specialtyNeeded: requiredSpecialty } : {}),
        resourceType
      };
      await createReferral(input);
      setActionSuccess('Referral created.');
      await refreshAll();
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to create referral.');
    } finally {
      setRunningId(null);
    }
  }

  async function handleAcceptReferral(referralId) {
    setActionError('');
    setActionSuccess('');
    setRunningId(referralId);
    try {
      const input = {};
      if (referralHoldVersion !== '') input.version = Number(referralHoldVersion);
      if (referralHoldMinutes !== '') input.holdMinutes = Number(referralHoldMinutes);
      await acceptReferral(referralId, input);
      setActionSuccess('Referral accepted and bed hold requested.');
      await refreshAll();
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to accept referral.');
    } finally {
      setRunningId(null);
    }
  }

  async function handleDeclineReferral(referralId) {
    setActionError('');
    setActionSuccess('');
    setRunningId(referralId);
    try {
      await declineReferral(referralId, {});
      setActionSuccess('Referral declined.');
      await refreshAll();
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to decline referral.');
    } finally {
      setRunningId(null);
    }
  }

  async function handleRequestAmbulance(event) {
    event.preventDefault();
    setActionError('');
    setActionSuccess('');
    setRunningId('create-ambulance');
    try {
      const input = {
        ...(user?.role === 'doctor' && ambulancePatientId ? { patientId: ambulancePatientId } : {}),
        ...(ambulanceReferralId ? { referralId: ambulanceReferralId } : {}),
        ...(pickupText ? { pickupText } : {}),
        ...(destinationFacilityId ? { destinationFacilityId } : {}),
        ...(etaMinutes !== '' ? { etaMinutes: Number(etaMinutes) } : {})
      };
      await requestAmbulance(input);
      setActionSuccess('Ambulance request created.');
      await refreshAll();
    } catch (requestError) {
      setActionError(requestError instanceof Error ? requestError.message : 'Unable to request ambulance.');
    } finally {
      setRunningId(null);
    }
  }

  return (
    <AppShell>
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-teal">Hospital Referral</p>
            <h1 className="mt-1 text-3xl font-semibold">Referral coordination</h1>
            <p className="mt-2 text-sm text-slate-600">
              {user?.name} ({user?.role}) · Live connection: {socketStatus} · Data is simulated.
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
        {actionError && (
          <div role="alert" className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {actionError}
          </div>
        )}
        {actionSuccess && (
          <div role="status" className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {actionSuccess}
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

        {user?.role === 'doctor' && (
          <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Create referral</h2>
            <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={handleCreateReferral}>
              <label className="text-sm font-semibold text-slate-700">
                Patient ID
                <input
                  required
                  value={patientId}
                  onChange={(event) => setPatientId(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
                  placeholder="UUID"
                />
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Destination facility
                <select
                  value={toFacilityId}
                  onChange={(event) => setToFacilityId(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
                >
                  <option value="">Optional</option>
                  {facilities.map((facility) => (
                    <option key={facility.id} value={facility.id}>{facility.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Source facility
                <select
                  value={fromFacilityId}
                  onChange={(event) => setFromFacilityId(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
                >
                  <option value="">Optional</option>
                  {facilities.map((facility) => (
                    <option key={facility.id} value={facility.id}>{facility.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-semibold text-slate-700">
                Resource type
                <select
                  value={resourceType}
                  onChange={(event) => setResourceType(event.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 font-normal"
                >
                  <option value="bed">bed</option>
                  <option value="icu">icu</option>
                  <option value="oxygen">oxygen</option>
                  <option value="hdu">hdu</option>
                </select>
              </label>
              <button
                type="submit"
                disabled={runningId === 'create-referral'}
                className="w-fit rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {runningId === 'create-referral' ? 'Creating...' : 'Create referral'}
              </button>
            </form>
          </section>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Referrals and bed holds</h2>
            {user?.role === 'doctor' && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-slate-600">
                  Expected resource version
                  <input
                    type="number"
                    min="0"
                    value={referralHoldVersion}
                    onChange={(event) => setReferralHoldVersion(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="Optional"
                  />
                </label>
                <label className="text-xs font-semibold text-slate-600">
                  Hold minutes
                  <input
                    type="number"
                    min="1"
                    value={referralHoldMinutes}
                    onChange={(event) => setReferralHoldMinutes(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
            )}
            {loading ? (
              <p className="mt-4 text-sm text-slate-600">Loading referrals...</p>
            ) : referrals.length === 0 ? (
              <div className="mt-4">
                <EmptyState message="No referrals were returned." />
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {referrals.map((referral, index) => (
                  <article key={referral?.id ?? index} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">Referral {referral?.id ?? 'Unknown ID'}</p>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold capitalize">
                        {referral?.status ?? 'unknown'}
                      </span>
                    </div>
                    <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                      <div><dt className="text-slate-500">To facility</dt><dd>{referral?.to_facility_id ?? '—'}</dd></div>
                      <div><dt className="text-slate-500">Specialty</dt><dd>{referral?.specialty_needed ?? '—'}</dd></div>
                      <div><dt className="text-slate-500">Bed hold expires</dt><dd>{referral?.hold_expires_at ?? '—'}</dd></div>
                      <div><dt className="text-slate-500">Resource</dt><dd>{referral?.resource_id ?? '—'}</dd></div>
                    </dl>
                    {user?.role === 'doctor' && referral?.status === 'requested' && (
                      <div className="mt-3 flex gap-2">
                        <button
                          type="button"
                          disabled={runningId === referral.id}
                          onClick={() => handleAcceptReferral(referral.id)}
                          className="rounded-lg bg-teal px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {runningId === referral.id ? 'Working...' : 'Accept with bed hold'}
                        </button>
                        <button
                          type="button"
                          disabled={runningId === referral.id}
                          onClick={() => handleDeclineReferral(referral.id)}
                          className="rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold">Ambulance coordination</h2>
            <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={handleRequestAmbulance}>
              {user?.role === 'doctor' && (
                <label className="text-xs font-semibold text-slate-600">
                  Patient ID
                  <input
                    required
                    value={ambulancePatientId}
                    onChange={(event) => setAmbulancePatientId(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    placeholder="UUID"
                  />
                </label>
              )}
              <label className="text-xs font-semibold text-slate-600">
                Referral ID
                <input
                  value={ambulanceReferralId}
                  onChange={(event) => setAmbulanceReferralId(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Optional UUID"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600">
                Destination facility
                <select
                  value={destinationFacilityId}
                  onChange={(event) => setDestinationFacilityId(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Optional</option>
                  {facilities.map((facility) => (
                    <option key={facility.id} value={facility.id}>{facility.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-600">
                ETA minutes
                <input
                  type="number"
                  min="0"
                  value={etaMinutes}
                  onChange={(event) => setEtaMinutes(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Optional"
                />
              </label>
              <label className="text-xs font-semibold text-slate-600 sm:col-span-2">
                Pickup text
                <input
                  value={pickupText}
                  onChange={(event) => setPickupText(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  placeholder="Optional"
                />
              </label>
              <button
                type="submit"
                disabled={runningId === 'create-ambulance'}
                className="w-fit rounded-lg bg-teal px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {runningId === 'create-ambulance' ? 'Requesting...' : 'Request ambulance'}
              </button>
            </form>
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
