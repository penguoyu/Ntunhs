/**
 * 本機儲存存取層：整個系統對 localStorage 的讀寫都經過這裡。
 *
 * - 介面層與邏輯層不直接呼叫 localStorage，正式上線改接後端 API 時只需要改這個檔案。
 * - 無痕模式、容量已滿（QuotaExceededError）或資料格式損毀時不會讓畫面當掉，
 *   讀取失敗回傳預設值，寫入失敗回傳 false 並在主控台留下警告。
 */

/** 系統使用的儲存鍵（集中管理，避免各檔案各自拼字） */
export const STORAGE_KEYS = {
  dataVersion: 'ntunhs_data_version',
  users: 'ntunhs_users',
  currentUser: 'ntunhs_current_user',
  coursesCatalog: 'ntunhs_courses_catalog',
  userPlans: 'ntunhs_user_plans',
  displayPrefs: 'ntunhs_display',
  ssoSigningKey: 'ntunhs_sso_signing_key',
  ssoToken: 'ntunhs_sso_token',
  /** 最近搜尋紀錄，每位使用者一份 */
  recentSearches: (owner: string) => `ntunhs_recent_searches:${owner}`,
} as const;

/** 本系統所有儲存鍵的共同前綴 */
export const STORAGE_PREFIX = 'ntunhs_';

const warn = (action: string, key: string, err: unknown) => {
  console.warn('[storage] %s「%s」失敗：%s', action, key, err instanceof Error ? err.message : String(err));
};

/** 讀取字串；讀不到或無法存取時回傳 null */
export const readText = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch (err) {
    warn('讀取', key, err);
    return null;
  }
};

/** 寫入字串；成功回傳 true */
export const writeText = (key: string, value: string): boolean => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (err) {
    warn('寫入', key, err);
    return false;
  }
};

/** 刪除一個鍵 */
export const removeItem = (key: string): void => {
  try {
    localStorage.removeItem(key);
  } catch (err) {
    warn('刪除', key, err);
  }
};

/**
 * 讀取 JSON。沒有資料、JSON 損毀或驗證不通過時回傳 fallback。
 * @param isValid 選用的格式檢查，例如 Array.isArray
 */
export const readJSON = <T>(key: string, fallback: T, isValid?: (value: unknown) => boolean): T => {
  const raw = readText(key);
  if (raw === null) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValid && !isValid(parsed)) {
      warn('驗證', key, '資料格式不符，改用預設值');
      return fallback;
    }
    return parsed as T;
  } catch (err) {
    warn('解析', key, err);
    return fallback;
  }
};

/** 寫入 JSON；成功回傳 true */
export const writeJSON = (key: string, value: unknown): boolean => {
  let text: string;
  try {
    text = JSON.stringify(value);
  } catch (err) {
    warn('序列化', key, err);
    return false;
  }
  return writeText(key, text);
};

/**
 * 預設資料改版時清掉舊快取。版本相同時不做任何事。
 * @returns 是否清除了舊資料
 */
export const resetIfVersionChanged = (version: string, keys: readonly string[]): boolean => {
  if (readText(STORAGE_KEYS.dataVersion) === version) return false;
  keys.forEach(removeItem);
  writeText(STORAGE_KEYS.dataVersion, version);
  return true;
};

/** 清除本系統存在這台裝置上的所有資料（發生錯誤時讓使用者重置用） */
export const clearAppData = (): void => {
  try {
    Object.keys(localStorage)
      .filter(k => k.startsWith(STORAGE_PREFIX))
      .forEach(removeItem);
  } catch (err) {
    warn('清除', STORAGE_PREFIX + '*', err);
  }
};
