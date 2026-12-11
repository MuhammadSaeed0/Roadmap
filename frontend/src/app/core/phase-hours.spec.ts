import { allocate, phaseHours } from './phase-hours';

describe('phaseHours', () => {
  it('rounds so the parts add up to the target', () => {
    expect(allocate([1.4, 1.4, 1.2], 4)).toEqual([2, 1, 1]);
    expect(allocate([0.5, 0.5], 1)).toEqual([1, 0]);
    expect(allocate([2, 3], 5)).toEqual([2, 3]);
  });

  it('splits every phase so its parts add up to its hours, and the phases to the total', () => {
    const times = [
      { reading: 200, practice: 130, project: 60, review: 75 },
      { reading: 171, practice: 112, project: 0, review: 57 },
      { reading: 95, practice: 44, project: 25, review: 31 },
      { reading: 0, practice: 0, project: 0, review: 0 },
      undefined,
    ];
    const { phases, total } = phaseHours(times);
    const minutes = times.reduce((sum, t) => sum + (t ? t.reading + t.practice + t.project + t.review : 0), 0);
    expect(total.total).toBe(Math.round(minutes / 60));
    expect(phases.reduce((sum, p) => sum + p.total, 0)).toBe(total.total);
    for (const p of phases) expect(p.reading + p.practice + p.project + p.review).toBe(p.total);
    expect(total.reading + total.practice + total.project + total.review).toBe(total.total);
    expect(phases[3].total).toBe(0);
    expect(phases[4].total).toBe(0);
  });
});
