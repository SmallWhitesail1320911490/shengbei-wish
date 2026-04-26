import { describe, expect, test } from 'vitest';
import { advanceGesture, initialGestureState } from './gestureMachine';

describe('gesture machine', () => {
  test('arms only after a fist is held, then throws on release', () => {
    let state = initialGestureState();

    state = advanceGesture(state, 'fist', 1_000, { chargeMs: 600 }).state;
    expect(state.phase).toBe('charging');

    state = advanceGesture(state, 'fist', 1_599, { chargeMs: 600 }).state;
    expect(state.phase).toBe('charging');

    const armed = advanceGesture(state, 'fist', 1_600, { chargeMs: 600 });
    expect(armed.state.phase).toBe('armed');
    expect(armed.event).toBe('armed');

    const thrown = advanceGesture(armed.state, 'openPalm', 1_640, { chargeMs: 600 });
    expect(thrown.state.phase).toBe('throwing');
    expect(thrown.event).toBe('throw');
  });

  test('open palms and uncertain hand shapes cannot throw before a fist is armed', () => {
    let state = initialGestureState();

    let next = advanceGesture(state, 'openPalm', 2_000, { chargeMs: 450 });
    expect(next.state.phase).toBe('idle');
    expect(next.event).toBeUndefined();

    state = next.state;
    next = advanceGesture(state, 'other', 2_450, { chargeMs: 450 });
    expect(next.state.phase).toBe('idle');
    expect(next.event).toBeUndefined();
  });

  test('uncertain movement while armed waits for a clear release', () => {
    let state = initialGestureState();
    state = advanceGesture(state, 'fist', 3_000, { chargeMs: 500 }).state;
    state = advanceGesture(state, 'fist', 3_500, { chargeMs: 500 }).state;
    expect(state.phase).toBe('armed');

    const uncertain = advanceGesture(state, 'other', 3_560, { chargeMs: 500 });
    expect(uncertain.state.phase).toBe('armed');
    expect(uncertain.event).toBeUndefined();

    const thrown = advanceGesture(uncertain.state, 'none', 3_620, { chargeMs: 500 });
    expect(thrown.state.phase).toBe('throwing');
    expect(thrown.event).toBe('throw');

    const repeated = advanceGesture(thrown.state, 'openPalm', 3_700);
    expect(repeated.event).toBeUndefined();
  });

  test('losing the fist before charge duration resets to idle', () => {
    let state = initialGestureState();
    state = advanceGesture(state, 'fist', 1_000, { chargeMs: 500 }).state;

    state = advanceGesture(state, 'none', 1_300, { chargeMs: 500 }).state;

    expect(state.phase).toBe('idle');
    expect(state.fistStartedAt).toBeUndefined();
  });
});
