import { UserAccount } from '../types';

export const INITIAL_USERS: UserAccount[] = [
  // 1. 預設登入身分：在校學生代表 (彭國瑜)
  {
    id: 'usr_stu_1',
    username: '11124026',
    name: '彭國瑜',
    email: 'peng.gy@ntunhs.edu.tw',
    role: 'student',
    department: '資訊管理系 四技三年級A班',
    studentId: '11124026',
    phone: '0912-345-678',
    status: 'active',
    lastLogin: '2026-10-02 09:12',
    createdAt: '2024-09-05',
  },
  // 2. 學生代表 (護理系)
  {
    id: 'usr_stu_2',
    username: '11112045',
    name: '林季蓁',
    email: 'lin.jz@ntunhs.edu.tw',
    role: 'student',
    department: '護理系 四年級B班',
    studentId: '11112045',
    phone: '0928-876-543',
    status: 'active',
    lastLogin: '2026-10-01 20:15',
    createdAt: '2024-09-05',
  },
  // 3. 學生代表 (生死系)
  {
    id: 'usr_stu_3',
    username: '11135012',
    name: '葛欣妤',
    email: 'ko.hy@ntunhs.edu.tw',
    role: 'student',
    department: '生死與健康心理諮商系 二年級A班',
    studentId: '11135012',
    phone: '0933-210-987',
    status: 'active',
    lastLogin: '2026-09-30 11:20',
    createdAt: '2024-09-05',
  },
  // 4. 學生代表 (健管系)
  {
    id: 'usr_stu_4',
    username: '11141088',
    name: '吳晉全',
    email: 'wu.cc@ntunhs.edu.tw',
    role: 'student',
    department: '健康事業管理系 三年級B班',
    studentId: '11141088',
    phone: '0955-443-322',
    status: 'active',
    lastLogin: '2026-09-15 14:02',
    createdAt: '2024-09-05',
  },
  // 5. 課程管理者：教務處課務組 劉組長
  {
    id: 'usr_admin_1',
    username: 'admin',
    name: '劉姿妤 組長',
    email: 'curriculum@ntunhs.edu.tw',
    role: 'admin',
    department: '教務處課務組',
    phone: '02-2822-7101 #2210',
    status: 'active',
    lastLogin: '2026-10-02 08:30',
    createdAt: '2024-08-01',
  },
  // 6. 課程管理者：資訊科技中心
  {
    id: 'usr_admin_2',
    username: 'admin_it',
    name: '張家恩 專員',
    email: 'it_system@ntunhs.edu.tw',
    role: 'admin',
    department: '資訊科技中心 系統管理組',
    phone: '02-2822-7101 #2840',
    status: 'active',
    lastLogin: '2026-10-01 16:45',
    createdAt: '2024-09-01',
  }
];

/**
 * 示範帳號共用密碼：不寫在原始碼，於建置時由環境變數 VITE_DEMO_PASSWORD 提供
 * （本機放在 .env.local；GitHub Pages 由 Repository secret DEMO_PASSWORD 帶入）。
 * 未設定時，示範帳號只能用「快速角色體驗」登入，無法用密碼登入。
 * 注意：這是純前端專題，驗證只在瀏覽器執行，正式上線必須改由後端驗證。
 */
export const DEMO_PASSWORD: string = (import.meta.env.VITE_DEMO_PASSWORD ?? '').trim();

const enc = new TextEncoder();
const toHex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const fromHex = (hex: string) => Uint8Array.from(hex.match(/.{2}/g) ?? [], h => parseInt(h, 16));

/** 舊版（2026-12 以前）註冊的帳號用的是未加鹽的 SHA-256，仍可登入 */
const legacySha256Hex = async (text: string): Promise<string> =>
  toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(text))));

const PBKDF2_ITERATIONS = 210_000;

const pbkdf2 = async (password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) => {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
  return toHex(new Uint8Array(bits));
};

/**
 * 產生密碼雜湊：PBKDF2-SHA256、每個帳號各自 16 bytes 隨機鹽、210,000 次迭代（OWASP 建議值）。
 * 存下的格式為 pbkdf2$迭代次數$鹽$雜湊，不保存密碼本身。
 */
export const hashPassword = async (password: string): Promise<string> => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${await pbkdf2(password, salt, PBKDF2_ITERATIONS)}`;
};

/** 固定時間比較兩個字串，避免從比對時間推測雜湊內容 */
const sameText = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

const matchesHash = async (password: string, stored: string): Promise<boolean> => {
  const parts = stored.split('$');
  if (parts.length === 4 && parts[0] === 'pbkdf2') {
    const iterations = Number(parts[1]);
    if (!Number.isInteger(iterations) || iterations < 1) return false;
    return sameText(await pbkdf2(password, fromHex(parts[2]), iterations), parts[3]);
  }
  return sameText(await legacySha256Hex(password), stored);
};

/**
 * 驗證帳號密碼：自行註冊或改過密碼的帳號比對自己的雜湊；
 * 示範帳號比對 VITE_DEMO_PASSWORD（未設定時一律不通過）。
 */
export const verifyPassword = async (user: UserAccount, password: string): Promise<boolean> => {
  if (user.passwordHash) return matchesHash(password, user.passwordHash);
  return DEMO_PASSWORD !== '' && sameText(password, DEMO_PASSWORD);
};

export const DEFAULT_STUDENT_USER = INITIAL_USERS[0];

/** 修改密碼：先驗證原密碼，通過後只回傳新密碼的加鹽雜湊（不回傳密碼本身）；失敗回傳錯誤訊息 */
export const verifyAndHashNewPassword = async (
  user: UserAccount,
  oldPassword: string,
  newPassword: string
): Promise<{ ok: true; passwordHash: string } | { ok: false; message: string }> => {
  if (!(await verifyPassword(user, oldPassword))) {
    return { ok: false, message: '原密碼不正確，請重新輸入' };
  }
  if (newPassword.length < 8) return { ok: false, message: '新密碼至少需要 8 個字元' };
  if (newPassword === oldPassword) return { ok: false, message: '新密碼不能和原密碼相同' };
  return { ok: true, passwordHash: await hashPassword(newPassword) };
};
