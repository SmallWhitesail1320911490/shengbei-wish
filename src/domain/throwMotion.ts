import type { CupSide } from './types';

export type CupDropPose = {
  position: [number, number, number];
  rotation: [number, number, number];
};

type MotionSample = CupDropPose & {
  time: number;
  speed: number;
};

export type CupRollPlan = {
  index: number;
  seed: number;
  restX: number;
  restZ: number;
  spinDirection: -1 | 1;
  impactCount: number;
  finalYaw: number;
  finalTilt: number;
  samples: MotionSample[];
};

export const CUP_REST_Y = 0.16;
export const THROW_SETTLE_SECONDS = 3.72;
export const THROW_SETTLE_MS = Math.round(THROW_SETTLE_SECONDS * 1000);

const STEP_SECONDS = 1 / 60;
const SETTLE_LOCK_SECONDS = 2.7;
const GRAVITY = 7.9;
const TABLE_HALF_X = 1.24;
const TABLE_NEAR_Z = 0.42;
const TABLE_FAR_Z = -0.52;

export function createCupRollPlan(index: number, seed: number): CupRollPlan {
  const sideSign = index === 0 ? -1 : 1;
  const spinDirection: -1 | 1 = seededRandom(seed, 1) < 0.5 ? -1 : 1;
  const samples: MotionSample[] = [];
  const position: [number, number, number] = [
    sideSign * (0.22 + seededRandom(seed, 2) * 0.12),
    1.08 + seededRandom(seed, 3) * 0.12,
    -0.04 + (seededRandom(seed, 4) - 0.5) * 0.14,
  ];
  const rotation: [number, number, number] = [
    0.18 + seededRandom(seed, 5) * 0.18,
    sideSign * (0.4 + seededRandom(seed, 6) * 0.5),
    sideSign * (0.2 + seededRandom(seed, 7) * 0.2),
  ];
  const velocity: [number, number, number] = [
    sideSign * (0.38 + seededRandom(seed, 8) * 0.34),
    -0.18 - seededRandom(seed, 9) * 0.22,
    0.1 + (seededRandom(seed, 10) - 0.5) * 0.32,
  ];
  const angularVelocity: [number, number, number] = [
    spinDirection * (5.4 + seededRandom(seed, 11) * 3.2),
    (seededRandom(seed, 12) - 0.5) * 4.4,
    sideSign * (3.8 + seededRandom(seed, 13) * 3.8),
  ];
  const restitution = 0.16 + seededRandom(seed, 14) * 0.1;
  const linearFriction = 1.72 + seededRandom(seed, 15) * 0.38;
  const angularFriction = 1.88 + seededRandom(seed, 16) * 0.46;
  const wobblePhase = seededRandom(seed, 17) * Math.PI * 2;
  let impactCount = 0;
  let lastContactSeconds = 0;

  for (let step = 0; step <= THROW_SETTLE_SECONDS / STEP_SECONDS; step += 1) {
    const time = step * STEP_SECONDS;
    const isContacting = position[1] <= CUP_REST_Y + 0.035 && Math.abs(velocity[1]) < 0.38;
    const horizontalSpeed = Math.hypot(velocity[0], velocity[2]);
    const angularSpeed = Math.hypot(angularVelocity[0], angularVelocity[1], angularVelocity[2]);
    const contactWobble = isContacting
      ? Math.abs(Math.sin(time * 13.8 + wobblePhase)) * Math.min(horizontalSpeed * 0.035 + angularSpeed * 0.006, 0.06)
      : 0;

    samples.push({
      time,
      speed: horizontalSpeed + angularSpeed * 0.08 + Math.abs(velocity[1]),
      position: [position[0], position[1] + contactWobble, position[2]],
      rotation: [rotation[0], rotation[1], rotation[2]],
    });

    velocity[1] -= GRAVITY * STEP_SECONDS;
    position[0] += velocity[0] * STEP_SECONDS;
    position[1] += velocity[1] * STEP_SECONDS;
    position[2] += velocity[2] * STEP_SECONDS;
    rotation[0] += angularVelocity[0] * STEP_SECONDS;
    rotation[1] += angularVelocity[1] * STEP_SECONDS;
    rotation[2] += angularVelocity[2] * STEP_SECONDS;

    if (position[0] < -TABLE_HALF_X || position[0] > TABLE_HALF_X) {
      position[0] = clamp(position[0], -TABLE_HALF_X, TABLE_HALF_X);
      velocity[0] *= -0.28;
      angularVelocity[2] *= -0.45;
    }

    if (position[2] < TABLE_FAR_Z || position[2] > TABLE_NEAR_Z) {
      position[2] = clamp(position[2], TABLE_FAR_Z, TABLE_NEAR_Z);
      velocity[2] *= -0.32;
      angularVelocity[0] *= -0.38;
    }

    if (position[1] <= CUP_REST_Y) {
      position[1] = CUP_REST_Y;
      if (velocity[1] < -0.34) {
        impactCount += 1;
        lastContactSeconds = time;
        velocity[1] = -velocity[1] * restitution;
        velocity[0] += (seededRandom(seed, 20 + impactCount) - 0.5) * 0.18;
        velocity[2] += (seededRandom(seed, 30 + impactCount) - 0.5) * 0.18;
        angularVelocity[0] *= 0.72;
        angularVelocity[2] *= 0.8;
      } else {
        velocity[1] = 0;
      }
    }

    if (position[1] <= CUP_REST_Y + 0.01 && time > lastContactSeconds + 0.08) {
      const linearDecay = Math.exp(-linearFriction * STEP_SECONDS);
      const angularDecay = Math.exp(-angularFriction * STEP_SECONDS);
      velocity[0] *= linearDecay;
      velocity[2] *= linearDecay;
      angularVelocity[0] *= angularDecay;
      angularVelocity[1] *= angularDecay * 0.95;
      angularVelocity[2] *= angularDecay;
    }
  }

  const lockSample = sampleAt(samples, SETTLE_LOCK_SECONDS);

  return {
    index,
    seed,
    restX: lockSample.position[0],
    restZ: lockSample.position[2],
    spinDirection,
    impactCount,
    finalYaw: lockSample.rotation[1],
    finalTilt: clamp(lockSample.rotation[2], -0.48, 0.48),
    samples,
  };
}

export function getCupRollPose(
  plan: CupRollPlan,
  elapsedSeconds: number,
  side: CupSide,
): CupDropPose {
  const elapsed = clamp(elapsedSeconds, 0, THROW_SETTLE_SECONDS);
  const raw = sampleAt(plan.samples, elapsed);
  const finalRotation: [number, number, number] = [
    side === 'up' ? 0.02 : Math.PI - 0.02,
    plan.finalYaw,
    plan.finalTilt,
  ];

  if (elapsed < SETTLE_LOCK_SECONDS) {
    return raw;
  }

  const settleT = smoothstep((elapsed - SETTLE_LOCK_SECONDS) / (THROW_SETTLE_SECONDS - SETTLE_LOCK_SECONDS));
  if (settleT >= 0.999) {
    return {
      position: [plan.restX, CUP_REST_Y, plan.restZ],
      rotation: finalRotation,
    };
  }

  return {
    position: [
      lerp(raw.position[0], plan.restX, settleT),
      lerp(raw.position[1], CUP_REST_Y, settleT),
      lerp(raw.position[2], plan.restZ, settleT),
    ],
    rotation: [
      lerpAngle(raw.rotation[0], finalRotation[0], settleT),
      lerpAngle(raw.rotation[1], finalRotation[1], settleT),
      lerpAngle(raw.rotation[2], finalRotation[2], settleT),
    ],
  };
}

export function isCupMotionSettled(elapsedSeconds: number): boolean {
  return elapsedSeconds >= THROW_SETTLE_SECONDS;
}

export function getCupDropPose(index: number, elapsedSeconds: number, side: CupSide): CupDropPose {
  return getCupRollPose(createCupRollPlan(index, 0.38 + index * 0.19), elapsedSeconds, side);
}

function sampleAt(samples: MotionSample[], elapsedSeconds: number): MotionSample {
  const clamped = clamp(elapsedSeconds, 0, samples[samples.length - 1].time);
  const lowerIndex = Math.min(Math.floor(clamped / STEP_SECONDS), samples.length - 2);
  const start = samples[lowerIndex];
  const end = samples[lowerIndex + 1];
  const amount = (clamped - start.time) / (end.time - start.time || 1);

  return {
    time: clamped,
    speed: lerp(start.speed, end.speed, amount),
    position: [
      lerp(start.position[0], end.position[0], amount),
      lerp(start.position[1], end.position[1], amount),
      lerp(start.position[2], end.position[2], amount),
    ],
    rotation: [
      lerpAngle(start.rotation[0], end.rotation[0], amount),
      lerpAngle(start.rotation[1], end.rotation[1], amount),
      lerpAngle(start.rotation[2], end.rotation[2], amount),
    ],
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function lerp(start: number, end: number, amount: number): number {
  return start + (end - start) * amount;
}

function lerpAngle(start: number, end: number, amount: number): number {
  let difference = (end - start) % (Math.PI * 2);
  if (difference > Math.PI) difference -= Math.PI * 2;
  if (difference < -Math.PI) difference += Math.PI * 2;
  return start + difference * amount;
}

function smoothstep(value: number): number {
  const clamped = clamp(value, 0, 1);
  return clamped * clamped * (3 - 2 * clamped);
}

function seededRandom(seed: number, offset: number): number {
  const value = Math.sin((seed + offset * 17.17) * 12_989.419) * 43_758.5453;
  return value - Math.floor(value);
}
