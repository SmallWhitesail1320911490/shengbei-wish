import type { GesturePhase } from './types';

export type GestureName = 'fist' | 'openPalm' | 'other' | 'none';

export type GestureMachineState = {
  phase: GesturePhase;
  fistStartedAt?: number;
  armedAt?: number;
  hasThrown: boolean;
};

export type GestureMachineOptions = {
  chargeMs?: number;
};

export type GestureMachineEvent = 'armed' | 'throw';

export type GestureMachineTransition = {
  state: GestureMachineState;
  event?: GestureMachineEvent;
};

const DEFAULT_CHARGE_MS = 620;

export function initialGestureState(): GestureMachineState {
  return {
    phase: 'idle',
    hasThrown: false,
  };
}

export function advanceGesture(
  state: GestureMachineState,
  gesture: GestureName,
  now: number,
  options: GestureMachineOptions = {},
): GestureMachineTransition {
  const chargeMs = options.chargeMs ?? DEFAULT_CHARGE_MS;

  if (state.phase === 'throwing' || state.phase === 'revealed') {
    return { state };
  }

  if (state.phase === 'armed') {
    if (gesture === 'openPalm' || gesture === 'none') {
      return {
        state: {
          phase: 'throwing',
          fistStartedAt: state.fistStartedAt,
          armedAt: state.armedAt,
          hasThrown: true,
        },
        event: 'throw',
      };
    }

    return {
      state: {
        ...state,
        phase: 'armed',
      },
    };
  }

  if (gesture !== 'fist') {
    return { state: initialGestureState() };
  }

  const fistStartedAt = state.fistStartedAt ?? now;
  const elapsed = now - fistStartedAt;

  if (elapsed >= chargeMs && !state.hasThrown) {
    return {
      state: {
        phase: 'armed',
        fistStartedAt,
        armedAt: now,
        hasThrown: false,
      },
      event: 'armed',
    };
  }

  return {
    state: {
      phase: 'charging',
      fistStartedAt,
      hasThrown: false,
    },
  };
}
