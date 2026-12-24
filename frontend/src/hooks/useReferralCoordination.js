import { useCallback, useEffect, useMemo } from 'react';
import {
  getAmbulanceRequests,
  getCapacityBoard,
  getFacilities,
  getReferrals,
  rankHospitals
} from '../services/careSynapseApi.js';
import useApiTask from './useApiTask.js';

function findTopLevelArray(value) {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return null;

  for (const candidate of Object.values(value)) {
    if (Array.isArray(candidate)) return candidate;
  }
  return null;
}

export default function useReferralCoordination() {
  const facilitiesTask = useApiTask([]);
  const capacityTask = useApiTask([]);
  const referralsTask = useApiTask([]);
  const ambulanceTask = useApiTask([]);
  const rankingTask = useApiTask(null);

  const refreshAll = useCallback(async () => {
    await Promise.all([
      facilitiesTask.execute(getFacilities),
      capacityTask.execute(getCapacityBoard),
      referralsTask.execute(getReferrals),
      ambulanceTask.execute(getAmbulanceRequests)
    ]);
  }, [facilitiesTask.execute, capacityTask.execute, referralsTask.execute, ambulanceTask.execute]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const facilities = useMemo(
    () => findTopLevelArray(facilitiesTask.data) ?? [],
    [facilitiesTask.data]
  );

  const capacity = useMemo(
    () => findTopLevelArray(capacityTask.data) ?? [],
    [capacityTask.data]
  );

  const referrals = useMemo(
    () => findTopLevelArray(referralsTask.data) ?? [],
    [referralsTask.data]
  );

  const ambulanceRequests = useMemo(
    () => findTopLevelArray(ambulanceTask.data) ?? [],
    [ambulanceTask.data]
  );

  const rank = useCallback(async (requiredSpecialty = '') => {
    const hospitalsById = new Map();
    for (const facility of facilities) {
      if (facility?.id) hospitalsById.set(String(facility.id), {
        id: facility.id,
        name: facility.name,
        available_beds: 0
      });
    }

    for (const entry of capacity) {
      const facility = entry?.facility ?? null;
      if (!facility?.id) continue;
      const availableBeds = Array.isArray(entry.resources)
        ? entry.resources.reduce((sum, resource) => (
          resource?.resource_type === 'bed'
            ? sum + Number(resource.available ?? 0)
            : sum
        ), 0)
        : 0;
      hospitalsById.set(String(facility.id), {
        id: facility.id,
        name: facility.name,
        available_beds: Number.isFinite(availableBeds) ? availableBeds : 0
      });
    }

    const input = { hospitals: [...hospitalsById.values()] };
    const specialty = typeof requiredSpecialty === 'string'
      ? requiredSpecialty.trim()
      : '';
    if (specialty) input.requiredSpecialty = specialty;
    return rankingTask.execute(() => rankHospitals(input));
  }, [facilities, capacity, rankingTask.execute]);

  const loading = (
    facilitiesTask.loading ||
    capacityTask.loading ||
    referralsTask.loading ||
    ambulanceTask.loading
  );

  const error = [
    facilitiesTask.error,
    capacityTask.error,
    referralsTask.error,
    ambulanceTask.error
  ].find(Boolean) || '';

  return {
    facilities,
    capacity,
    referrals,
    ambulanceRequests,
    ranking: rankingTask.data,
    loading,
    error,
    rankingLoading: rankingTask.loading,
    rankingError: rankingTask.error,
    refreshAll,
    rank
  };
}
