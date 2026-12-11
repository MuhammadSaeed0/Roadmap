import { PhaseTime } from './models';

/** A phase's (or the whole roadmap's) hours, split by kind of work. The four parts always add up to total. */
export interface PhaseHours { total: number; reading: number; practice: number; project: number; review: number; }

export const PHASE_PARTS = ['reading', 'practice', 'project', 'review'] as const;

/**
 * Rounds values to whole numbers that add up to target (largest remainder): each value gets its floor, then the
 * values with the largest fractions get one more until the target is reached. Ties go to the larger value, then
 * to the earlier one, so the result never depends on anything but the input.
 */
export function allocate(values: readonly number[], target: number): number[] {
  const result = values.map(v => Math.floor(v));
  let left = target - result.reduce((a, b) => a + b, 0);
  const order = values.map((v, i) => i).sort((a, b) =>
    (values[b] - Math.floor(values[b])) - (values[a] - Math.floor(values[a])) || values[b] - values[a] || a - b);
  for (let k = 0; left > 0 && order.length > 0; k = (k + 1) % order.length, left--) result[order[k]]++;
  return result;
}

const minutesOf = (t: PhaseTime | undefined) => t ? t.reading + t.practice + t.project + t.review : 0;

/**
 * Hours for a list of phases and for all of them together, from the minutes the API computed. The total is the
 * rounded sum of all minutes; it is shared out over the phases, and each phase's hours over its four parts, so the
 * parts add up to the phase and the phases add up to the total that the page shows.
 */
export function phaseHours(times: readonly (PhaseTime | undefined)[]): { phases: PhaseHours[]; total: PhaseHours } {
  const minutes = times.map(minutesOf);
  const total = Math.round(minutes.reduce((a, b) => a + b, 0) / 60);
  const perPhase = allocate(minutes.map(m => m / 60), total);
  const phases = times.map((t, i) => {
    const parts = allocate(PHASE_PARTS.map(p => (t?.[p] ?? 0) / 60), perPhase[i]);
    return { total: perPhase[i], reading: parts[0], practice: parts[1], project: parts[2], review: parts[3] };
  });
  const sum = (p: keyof PhaseHours) => phases.reduce((a, h) => a + h[p], 0);
  return { phases, total: { total, reading: sum('reading'), practice: sum('practice'), project: sum('project'), review: sum('review') } };
}
