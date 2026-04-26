import { beforeEach, describe, expect, test } from 'vitest';
import {
  HISTORY_STORAGE_KEY,
  addWishRecord,
  clearWishHistory,
  readWishHistory,
} from './history';

describe('wish history storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('stores newest wish records first in localStorage', () => {
    const first = addWishRecord({
      wishText: '愿心愿有归处',
      result: 'sheng',
      cupSides: ['up', 'down'],
      inputMode: 'text',
      createdAt: '2026-04-25T01:00:00.000Z',
    });
    const second = addWishRecord({
      wishText: '愿明日清明',
      result: 'yin',
      cupSides: ['down', 'down'],
      inputMode: 'manual',
      createdAt: '2026-04-25T02:00:00.000Z',
    });

    expect(readWishHistory()).toEqual([second, first]);
    expect(JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) ?? '[]')).toHaveLength(2);
  });

  test('falls back to an empty list when stored data is invalid', () => {
    localStorage.setItem(HISTORY_STORAGE_KEY, '{bad json');

    expect(readWishHistory()).toEqual([]);
  });

  test('clears stored history', () => {
    addWishRecord({
      wishText: '愿所问有答',
      result: 'xiao',
      cupSides: ['up', 'up'],
      inputMode: 'text',
      createdAt: '2026-04-25T03:00:00.000Z',
    });

    clearWishHistory();

    expect(readWishHistory()).toEqual([]);
    expect(localStorage.getItem(HISTORY_STORAGE_KEY)).toBeNull();
  });
});
