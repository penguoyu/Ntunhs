/**
 * 由字串算出固定的非負整數，讓示範數值（登記人數、候補順位、模擬評語）每次重新整理都一樣。
 * 只用來挑選示範資料，不是密碼學雜湊；密碼雜湊見 src/data/users.ts。
 */
export const stableHash = (text: string): number =>
  [...text].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 0);
