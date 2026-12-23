import React, { useState } from 'react';
import { ShowToast, UserAccount } from '../types';
import { DEMO_PASSWORD, hashPassword, verifyPassword } from '../data/users';
import { Field } from './Field';
import { MockSsoLogin } from './MockSsoLogin';
import { clearToken, decodeJwt, loadToken } from '../lib/mockOAuth';
import { DEPARTMENTS_BY_COLLEGE } from '../data/departments';
import { useEscape } from '../lib/useEscape';

const TABS = [
  { key: 'sso', label: 'SSO 登入', icon: 'shield_person' },
  { key: 'quick', label: '快速角色體驗', icon: 'bolt' },
  { key: 'password', label: '帳號密碼登入', icon: 'key' },
  { key: 'register', label: '註冊新帳號', icon: 'person_add' },
] as const;

const INPUT = 'w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm';

interface LoginModalProps {
  isOpen: boolean;
  /** 需要登入才能繼續的原因，例如「登入學生帳號後才能送出登記」 */
  reason?: string;
  onClose: () => void;
  currentUser: UserAccount | null;
  users: UserAccount[];
  /** message 是登入成功後要顯示的提示 */
  onLogin: (user: UserAccount, message: string) => void;
  onRegister: (newUser: UserAccount) => void;
  onLogout?: () => void;
  showToast: ShowToast;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  reason,
  onClose,
  currentUser,
  users,
  onLogin,
  onRegister,
  onLogout,
  showToast,
}) => {
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('sso');
  
  // Password login form
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  
  // Register form
  const [regName, setRegName] = useState('');
  const [regStudentId, setRegStudentId] = useState('');
  const [regDepartment, setRegDepartment] = useState('資訊管理系');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  useEscape(onClose, isOpen);
  if (!isOpen) return null;

  // 目前帳號若是透過模擬 SSO 登入，顯示權杖到期時間
  const ssoExp = (() => {
    const t = loadToken();
    if (!t || !currentUser) return null;
    try {
      const { payload } = decodeJwt(t);
      return payload.sub === currentUser.id ? payload.exp : null;
    } catch {
      return null;
    }
  })();

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = usernameInput.trim().toLowerCase();
    const matched = users.find(
      u => u.username.toLowerCase() === query || u.email.toLowerCase() === query || (u.studentId && u.studentId === query)
    );

    if (!matched) {
      showToast('查無此帳號，請確認學號、工號或 Email', 'error');
      return;
    }

    if (matched.status === 'suspended') {
      showToast('此帳號已停用，請聯絡課程管理者', 'error');
      return;
    }

    if (!window.crypto?.subtle) {
      showToast('瀏覽器無法進行密碼驗證，請改用 localhost 或 HTTPS 網址開啟', 'error');
      return;
    }
    if (!(await verifyPassword(matched, passwordInput))) {
      showToast('帳號或密碼錯誤', 'error');
      setPasswordInput('');
      return;
    }
    setPasswordInput('');

    clearToken();
    onLogin(matched, `歡迎回來，${matched.name}（${matched.role === 'admin' ? '課程管理者' : '學生'}）`);
    onClose();
  };

  const handleQuickLogin = (user: UserAccount) => {
    if (user.status === 'suspended') {
      showToast('此帳號已停用，無法登入', 'error');
      return;
    }
    clearToken();
    onLogin(user, `已登入：${user.name}（${user.role === 'admin' ? '課程管理者' : '學生'}）`);
    onClose();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const username = regStudentId.trim();
    const email = regEmail.trim();
    if (!regName.trim() || !username || !email) {
      showToast('請填寫姓名、學號和 Email', 'error');
      return;
    }
    if (regPassword.length < 8) {
      showToast('密碼至少需要 8 個字元', 'error');
      return;
    }
    if (users.some(u => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === email.toLowerCase())) {
      showToast('此學號或 Email 已被註冊', 'error');
      return;
    }
    if (!window.crypto?.subtle) {
      showToast('瀏覽器無法進行密碼加密，請改用 localhost 或 HTTPS 網址開啟', 'error');
      return;
    }
    // 自行註冊一律為學生；管理者帳號只能由現有管理者在「帳號管理」建立
    const newUser: UserAccount = {
      id: `usr_${Date.now()}`,
      username,
      passwordHash: await hashPassword(regPassword),
      name: regName.trim(),
      email,
      role: 'student',
      department: regDepartment,
      studentId: username,
      status: 'active',
      createdAt: new Date().toISOString().split('T')[0],
    };

    onRegister(newUser);
    clearToken();
    onLogin(newUser, `註冊成功，歡迎 ${newUser.name}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        className={`relative w-full ${tab === 'sso' ? 'max-w-2xl' : 'max-w-lg'} bg-surface-card rounded-3xl shadow-2xl border border-border-subtle overflow-hidden flex flex-col max-h-[90vh]`}
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="p-6 pb-4 bg-primary text-white flex items-start justify-between relative overflow-hidden">
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-white border border-white/20">
              <span className="material-symbols-outlined text-[1.75rem]">lock_person</span>
            </div>
            <div>
              <h2 id="login-title" className="font-semibold text-lg text-white">北護單一入口登入（模擬）</h2>
              <p className="text-xs text-primary-fixed-dim mt-0.5">
                這是期末專題，不是學校的官方網站，請不要輸入學校的真實密碼
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="關閉"
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors relative z-10"
          >
            <span className="material-symbols-outlined text-[1.125rem]">close</span>
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-border-subtle bg-surface-container-low px-4 pt-2">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-pressed={tab === t.key}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-medium border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
                tab === t.key
                  ? 'border-primary text-primary bg-surface-card rounded-t-xl shadow-xs'
                  : 'border-transparent text-text-muted hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[1.125rem]">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {reason && (
          <p className="mx-4 sm:mx-6 mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900 flex items-center gap-2">
            <span className="material-symbols-outlined text-[1.125rem]">info</span>
            <span>{reason}</span>
          </p>
        )}

        {/* Current Logged-in Account Banner */}
        {currentUser && (
          <div className="mx-4 sm:mx-6 mt-3 p-3 rounded-2xl bg-surface-container border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
              <span className="text-text-muted">目前登入：</span>
              <span className="font-semibold text-on-surface">{currentUser.name}</span>
              <span className={`px-2 py-0.2 rounded-full text-[0.6875rem] font-semibold ${
                currentUser.role === 'admin' ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
              }`}>
                {currentUser.role === 'admin' ? '管理者' : '學生'}
              </span>
              {ssoExp && (
                <span className="text-[0.6875rem] text-text-muted">
                  · SSO 權杖到期 {new Date(ssoExp * 1000).toLocaleTimeString('zh-TW', { hour12: false, hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="px-3 py-1 rounded-lg text-rose-600 hover:bg-rose-50 text-xs font-medium border border-rose-200 transition-colors flex items-center justify-center gap-1 shrink-0"
              >
                <span className="material-symbols-outlined text-[0.9375rem]">logout</span>
                <span>登出目前帳號</span>
              </button>
            )}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1">
          {tab === 'sso' && (
            <MockSsoLogin users={users} onLogin={onLogin} onClose={onClose} showToast={showToast} />
          )}

          {tab === 'quick' && (
            <div className="space-y-4">
              <div className="bg-primary/5 border border-primary/15 rounded-xl p-3 text-xs text-primary">
                <span className="font-semibold">展示用：</span>
                選一個示範帳號就能直接登入，不用輸入密碼
              </div>

              {/* Course Administrators section */}
              <div>
                <div className="text-xs font-medium text-text-muted mb-2 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[1rem] text-tertiary">admin_panel_settings</span>
                  <span>課程管理者權限 (Admin)</span>
                </div>
                <div className="space-y-2">
                  {users
                    .filter(u => u.role === 'admin')
                    .map(u => (
                      <button
                        key={u.id}
                        onClick={() => handleQuickLogin(u)}
                        className="w-full text-left p-3.5 rounded-2xl bg-surface-container-low hover:bg-surface-container border border-border-subtle hover:border-primary/40 transition flex items-center justify-between group active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-semibold text-sm shadow-xs">
                            <span className="material-symbols-outlined text-[1.25rem]">manage_accounts</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-on-surface group-hover:text-primary transition-colors">
                                {u.name}
                              </span>
                              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[0.6875rem] font-semibold">
                                課程管理者
                              </span>
                            </div>
                            <div className="text-xs text-text-muted mt-0.5">
                              {u.department} • 具備匯入、新增、修改、刪除、帳號管理權限
                            </div>
                          </div>
                        </div>
                        <span className="material-symbols-outlined text-text-muted group-hover:text-primary transition-transform group-hover:translate-x-0.5">
                          arrow_forward
                        </span>
                      </button>
                    ))}
                </div>
              </div>

              {/* Students section */}
              <div className="pt-2">
                <div className="text-xs font-medium text-text-muted mb-2 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[1rem] text-secondary">school</span>
                  <span>學生選課身分 (Student)</span>
                </div>
                <div className="space-y-2">
                  {users
                    .filter(u => u.role === 'student' && u.status === 'active')
                    .map(u => (
                      <button
                        key={u.id}
                        onClick={() => handleQuickLogin(u)}
                        className="w-full text-left p-3 rounded-2xl bg-surface-container-low hover:bg-surface-container border border-border-subtle hover:border-secondary/40 transition flex items-center justify-between group active:scale-[0.99]"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-secondary/15 text-secondary flex items-center justify-center font-semibold text-sm">
                            <span className="material-symbols-outlined text-[1.25rem]">person</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-on-surface group-hover:text-secondary transition-colors">
                                {u.name}
                              </span>
                              <span className="text-xs text-text-muted font-mono">
                                ({u.studentId})
                              </span>
                            </div>
                            <div className="text-xs text-text-muted mt-0.5">
                              {u.department} • 課程查詢、志願排程、預選課模擬
                            </div>
                          </div>
                        </div>
                        <span className="material-symbols-outlined text-text-muted group-hover:text-secondary transition-transform group-hover:translate-x-0.5">
                          arrow_forward
                        </span>
                      </button>
                    ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'password' && (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <Field
                label="學號、工號或 Email"
                hint={
                  <>
                    示範帳號：管理者 <code className="bg-surface-container px-1 py-0.5 rounded font-mono">admin</code>，學生{' '}
                    <code className="bg-surface-container px-1 py-0.5 rounded font-mono">11124026</code>
                  </>
                }
              >
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={usernameInput}
                  onChange={e => setUsernameInput(e.target.value)}
                  className={INPUT}
                />
              </Field>

              <Field label="密碼">
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={e => setPasswordInput(e.target.value)}
                  placeholder={DEMO_PASSWORD ? `示範帳號密碼：${DEMO_PASSWORD}` : ''}
                  className={INPUT}
                />
              </Field>

              <div className="text-right text-xs">
                <button
                  type="button"
                  onClick={() => showToast('請課程管理者到「帳號管理」重設密碼', 'info')}
                  className="text-primary hover:underline"
                >
                  忘記密碼？
                </button>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-primary text-white font-semibold text-sm shadow-md hover:bg-primary-container active:scale-[0.99] transition flex items-center justify-center gap-2 mt-2"
              >
                <span className="material-symbols-outlined text-[1.125rem]">login</span>
                <span>驗證並登入系統</span>
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <p className="text-[0.6875rem] text-text-muted bg-surface-container-low rounded-xl px-3 py-2">
                自行註冊的帳號是學生身分，資料只存在這台裝置。課程管理者帳號要由現有管理者在「帳號管理」建立。
              </p>

              <div className="grid grid-cols-2 gap-3">
                <Field label="姓名">
                  <input type="text" required value={regName} onChange={e => setRegName(e.target.value)} className={INPUT} />
                </Field>
                <Field label="學號">
                  <input
                    type="text"
                    required
                    value={regStudentId}
                    onChange={e => setRegStudentId(e.target.value)}
                    className={`${INPUT} font-mono`}
                  />
                </Field>
              </div>

              <Field label="系所">
                <select value={regDepartment} onChange={e => setRegDepartment(e.target.value)} className={INPUT}>
                  {DEPARTMENTS_BY_COLLEGE.map(([college, depts]) => (
                    <optgroup key={college} label={college}>
                      {depts.map(d => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Field>

              <Field label="Email">
                <input type="email" required value={regEmail} onChange={e => setRegEmail(e.target.value)} className={INPUT} />
              </Field>

              <Field label="設定密碼（至少 8 個字元，請不要用學校的密碼）">
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  className={INPUT}
                />
              </Field>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-secondary text-white font-semibold text-sm shadow-md hover:bg-secondary/90 active:scale-[0.99] transition flex items-center justify-center gap-1.5 mt-2"
              >
                <span className="material-symbols-outlined text-[1.125rem]">how_to_reg</span>
                <span>完成註冊並直接登入</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
