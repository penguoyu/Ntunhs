// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS, clearAppData, readJSON, resetIfVersionChanged, writeJSON } from '../storage';

describe('本機儲存存取層', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('寫入後可以讀回', () => {
    expect(writeJSON('ntunhs_t', { a: 1 })).toBe(true);
    expect(readJSON('ntunhs_t', null)).toEqual({ a: 1 });
  });
  it('沒有資料時回傳預設值', () => {
    expect(readJSON('ntunhs_none', [1])).toEqual([1]);
  });
  it('JSON 損毀時回傳預設值，不會丟出例外', () => {
    localStorage.setItem('ntunhs_bad', '{壞掉');
    expect(readJSON('ntunhs_bad', 'fallback')).toBe('fallback');
  });
  it('格式驗證不通過時回傳預設值', () => {
    writeJSON('ntunhs_obj', { not: 'array' });
    expect(readJSON('ntunhs_obj', [], Array.isArray)).toEqual([]);
  });
  it('容量已滿時回傳 false，不讓畫面當掉', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    expect(writeJSON('ntunhs_big', 'x')).toBe(false);
  });
  it('資料版本改變時清除舊快取', () => {
    writeJSON(STORAGE_KEYS.users, []);
    expect(resetIfVersionChanged('v2', [STORAGE_KEYS.users])).toBe(true);
    expect(localStorage.getItem(STORAGE_KEYS.users)).toBeNull();
    expect(resetIfVersionChanged('v2', [STORAGE_KEYS.users])).toBe(false);
  });
  it('清除本機資料只刪本系統的鍵', () => {
    localStorage.setItem('ntunhs_a', '1');
    localStorage.setItem('other_app', '1');
    clearAppData();
    expect(localStorage.getItem('ntunhs_a')).toBeNull();
    expect(localStorage.getItem('other_app')).toBe('1');
  });
});
