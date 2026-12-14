import { UserAccount } from '../types';

export const INITIAL_USERS: UserAccount[] = [
  // 1. 預設登入身分：在校學生代表 (彭國瑜)
  {
    id: 'usr_stu_1',
    username: '11124026',
    name: '彭國瑜',
    email: 'peng.gy@ntunhs.edu.tw',
    role: 'student',
    department: '資訊管理系 四技三年級甲班',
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
    department: '護理系 四年級乙班',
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
    department: '生死與健康心理諮商系 二年級',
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
    department: '健康事業管理系 三年級',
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
 * 未設定時，示範帳號只能用「快速登入」，無法用密碼登入。
 * 注意：這是純前端專題，驗證只在瀏覽器執行，正式上線必須改由後端驗證。
 */
export const DEMO_PASSWORD: string = (import.meta.env.VITE_DEMO_PASSWORD ?? '').trim();

export const sha256Hex = async (text: string): Promise<string> => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};

/**
 * 驗證帳號密碼：自行註冊或改過密碼的帳號比對自己的雜湊；
 * 示範帳號比對 VITE_DEMO_PASSWORD（未設定時一律不通過）。
 */
export const verifyPassword = async (user: UserAccount, password: string): Promise<boolean> => {
  if (user.passwordHash) return (await sha256Hex(password)) === user.passwordHash;
  return DEMO_PASSWORD !== '' && password === DEMO_PASSWORD;
};

export const DEFAULT_STUDENT_USER = INITIAL_USERS[0];

/** 修改密碼：先驗證原密碼，通過後回傳新密碼的雜湊；失敗回傳錯誤訊息 */
export const changePassword = async (
  user: UserAccount,
  oldPassword: string,
  newPassword: string
): Promise<{ ok: true; passwordHash: string } | { ok: false; message: string }> => {
  if (!(await verifyPassword(user, oldPassword))) {
    return { ok: false, message: '原密碼不正確，請重新輸入' };
  }
  if (newPassword.length < 8) return { ok: false, message: '新密碼至少需要 8 個字元' };
  if (newPassword === oldPassword) return { ok: false, message: '新密碼不能和原密碼相同' };
  return { ok: true, passwordHash: await sha256Hex(newPassword) };
};
