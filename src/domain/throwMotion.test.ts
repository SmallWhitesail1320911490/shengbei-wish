import { describe, expect, test } from 'vitest';
import {
  CUP_REST_Y,
  THROW_SETTLE_SECONDS,
  createCupRollPlan,
  getCupRollPose,
  isCupMotionSettled,
} from './throwMotion';

describe('cup roll motion', () => {
  test('accelerates downward before impact', () => {
    const plan = createCupRollPlan(0, 0.28);
    const start = getCupRollPose(plan, 0, 'up');
    const early = getCupRollPose(plan, 0.24, 'up');
    const impact = getCupRollPose(plan, 0.78, 'up');

    const earlyDistance = start.position[1] - early.position[1];
    const lateDistance = early.position[1] - impact.position[1];

    expect(start.position[1]).toBeGreaterThan(early.position[1]);
    expect(early.position[1]).toBeGreaterThan(impact.position[1]);
    expect(lateDistance).toBeGreaterThan(earlyDistance);
  });

  test('uses seeded random paths so each cast can roll differently', () => {
    const first = createCupRollPlan(0, 0.12);
    const second = createCupRollPlan(0, 0.91);

    expect(first.restX).not.toBeCloseTo(second.restX, 3);
    expect(first.restZ).not.toBeCloseTo(second.restZ, 3);
    expect(first.impactCount).toBeGreaterThan(0);
    expect(second.impactCount).toBeGreaterThan(0);
  });

  test('keeps rolling after impact and damps before settling', () => {
    const plan = createCupRollPlan(1, 0.41);
    const afterImpact = getCupRollPose(plan, 0.94, 'down');
    const midRoll = getCupRollPose(plan, 1.78, 'down');
    const nearSettle = getCupRollPose(plan, 2.72, 'down');

    const earlyTravel = horizontalDistance(afterImpact.position, midRoll.position);
    const lateTravel = horizontalDistance(midRoll.position, nearSettle.position);

    expect(earlyTravel).toBeGreaterThan(0.12);
    expect(lateTravel).toBeGreaterThan(0.015);
    expect(lateTravel).toBeLessThan(earlyTravel);
  });

  test('settles to the requested cup side only after the settle duration', () => {
    const plan = createCupRollPlan(1, 0.62);
    const bounce = getCupRollPose(plan, 0.92, 'down');
    const settled = getCupRollPose(plan, THROW_SETTLE_SECONDS, 'down');

    expect(bounce.position[1]).toBeGreaterThan(CUP_REST_Y);
    expect(settled.position[1]).toBeCloseTo(CUP_REST_Y, 3);
    expect(settled.rotation[0]).toBeCloseTo(Math.PI - 0.02, 2);
    expect(isCupMotionSettled(THROW_SETTLE_SECONDS - 0.2)).toBe(false);
    expect(isCupMotionSettled(THROW_SETTLE_SECONDS)).toBe(true);
  });
});

function horizontalDistance(
  start: [number, number, number],
  end: [number, number, number],
): number {
  return Math.hypot(end[0] - start[0], end[2] - start[2]);
}
