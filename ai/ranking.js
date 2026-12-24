// Pure hospital ranking (ported from ml/ranking.py).

export const RANKING_WEIGHTS = {
  specialty: 0.25,
  bed: 0.2,
  travel: 0.2,
  queue: 0.15,
  doctor: 0.1,
  forecast_load: 0.1,
};

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const round4 = (value) => Math.round(value * 10000) / 10000;

export function rankHospitals(hospitals = [], requiredSpecialty = '') {
  const required = String(requiredSpecialty || '').trim().toLowerCase();
  const ranked = hospitals.map((h) => {
    const specialties = (h.specialties ?? (h.specialty ? [h.specialty] : [])).map((s) =>
      String(s).trim().toLowerCase(),
    );
    const specialtyScore = !required || specialties.includes(required) ? 1 : 0;

    const availableBeds = Math.max(0, Math.trunc(Number(h.available_beds ?? h.available ?? 0) || 0));
    const bedScore = clamp01(availableBeds / 10);

    const travelMinutes = Math.max(0, Number(h.travel_minutes ?? 60) || 0);
    const travelScore = clamp01(1 - travelMinutes / 60);

    const queueLength = Math.max(0, Math.trunc(Number(h.queue_length ?? 0) || 0));
    const queueScore = clamp01(1 - queueLength / 20);

    const doctorAvailable = h.doctor_available ? 1 : 0;
    const forecastLoadPct = Number(h.forecast_load_pct ?? 50);
    const forecastScore = clamp01(1 - forecastLoadPct / 100);

    const breakdown = {
      specialty: round4(specialtyScore * RANKING_WEIGHTS.specialty),
      bed: round4(bedScore * RANKING_WEIGHTS.bed),
      travel: round4(travelScore * RANKING_WEIGHTS.travel),
      queue: round4(queueScore * RANKING_WEIGHTS.queue),
      doctor: round4(doctorAvailable * RANKING_WEIGHTS.doctor),
      forecast_load: round4(forecastScore * RANKING_WEIGHTS.forecast_load),
    };
    const totalScore = Math.round(Object.values(breakdown).reduce((a, b) => a + b, 0) * 100 * 100) / 100;

    return {
      hospital_id: h.id ?? h.hospital_id ?? h.facility_id ?? null,
      name: h.name ?? null,
      total_score: totalScore,
      breakdown,
      available_beds: availableBeds,
      travel_minutes: travelMinutes,
      doctor_available: Boolean(doctorAvailable),
    };
  });

  ranked.sort((a, b) => b.total_score - a.total_score || a.travel_minutes - b.travel_minutes);
  return ranked;
}
