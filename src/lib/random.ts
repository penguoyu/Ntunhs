/** 以 crypto.getRandomValues 產生亂數（不用 Math.random），用於帳號、課號與紀錄 ID */
export const randomInt = (min: number, maxExclusive: number): number => {
  const range = maxExclusive - min;
  const buf = new Uint32Array(1);
  // 拒絕取樣，避免取餘數造成的偏差
  const limit = Math.floor(0x100000000 / range) * range;
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return min + (buf[0] % range);
};

/** 短的隨機英數字串，例如通知或搜尋紀錄的 ID */
export const randomId = (length = 6): string => {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length }, () => chars[randomInt(0, chars.length)]).join('');
};
