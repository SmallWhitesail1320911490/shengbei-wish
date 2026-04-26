import { describe, expect, test, vi } from 'vitest';
import {
  createThrow,
  evaluateCupResult,
  getResultMessage,
  isWishReady,
} from './shengbei';

describe('shengbei result logic', () => {
  test('maps one face up and one face down to sheng result', () => {
    expect(evaluateCupResult(['up', 'down'])).toBe('sheng');
    expect(evaluateCupResult(['down', 'up'])).toBe('sheng');
  });

  test('maps two face up cups to xiao and two face down cups to yin', () => {
    expect(evaluateCupResult(['up', 'up'])).toBe('xiao');
    expect(evaluateCupResult(['down', 'down'])).toBe('yin');
  });

  test('creates deterministic cup sides and matching result from injected random source', () => {
    const random = vi.fn().mockReturnValueOnce(0.1).mockReturnValueOnce(0.9);

    expect(createThrow(random)).toEqual({
      cupSides: ['up', 'down'],
      result: 'sheng',
    });
  });

  test('does not allow empty wishes to be thrown', () => {
    expect(isWishReady('')).toBe(false);
    expect(isWishReady('   ')).toBe(false);
    expect(isWishReady('愿今日所求，心中有定')).toBe(true);
  });

  test('provides restrained Chinese copy for each result', () => {
    expect(getResultMessage('sheng').title).toBe('圣杯');
    expect(getResultMessage('xiao').title).toBe('笑杯');
    expect(getResultMessage('yin').title).toBe('阴杯');
  });
});
