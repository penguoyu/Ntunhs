import React, { useState } from 'react';
import { UserAccount } from '../types';
import { DEMO_PASSWORD, hashPassword, verifyPassword } from '../data/users';
import { MockSsoLogin } from './MockSsoLogin';
import { clearToken, decodeJwt, loadToken } from '../lib/mockOAuth';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount | null;
  users: UserAccount[];
  onLogin: (user: UserAccount) => void;
  onRegister: (newUser: UserAccount) => void;
  onLogout?: () => void;
  showToast: (msg: string) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  users,
  onLogin,
  onRegister,
  onLogout,
  showToast,
}) => {
  const [tab, setTab] = useState<'sso' | 'quick' | 'password' | 'register'>('sso');
  
  // Password login form
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  
  // Register form
  const [regName, setRegName] = useState('');
  const [regStudentId, setRegStudentId] = useState('');
  const [regDepartment, setRegDepartment] = useState('資訊管理系 四技三年級');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  // 自行註冊一律為學生；管理者帳號只能由現有管理者在「帳號管理」建立
  const regRole = 'student' as const;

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
      showToast('查無此帳號。請確認學號、工號或 Email 是否正確');
      return;
    }

    if (matched.status === 'suspended') {
      showToast('此帳號目前已停用，請聯繫教務處管理員 (分機 2210)');
      return;
    }

    if (!window.crypto?.subtle) {
      showToast('瀏覽器無法進行密碼驗證，請改用 localhost 或 HTTPS 網址開啟');
      return;
    }
    if (!(await verifyPassword(matched, passwordInput))) {
      showToast('帳號或密碼錯誤');
      setPasswordInput('');
      return;
    }
    setPasswordInput('');

    clearToken();
    onLogin(matched);
    showToast(`歡迎回來，${matched.name} (${matched.role === 'admin' ? '課程管理員' : '學生'})`);
    onClose();
  };

  const handleQuickLogin = (user: UserAccount) => {
    if (user.status === 'suspended') {
      showToast('此帳號已停用，無法登入');
      return;
    }
    clearToken();
    onLogin(user);
    showToast(`已切換身分為：${user.name} (${user.role === 'admin' ? '課程管理員' : '學生'})`);
    onClose();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim()) {
      showToast('請填寫完整姓名與 Email');
      return;
    }
    if (regPassword.length < 8) {
      showToast('密碼至少需要 8 個字元');
      return;
    }
    if (!window.crypto?.subtle) {
      showToast('瀏覽器無法進行密碼加密，請改用 localhost 或 HTTPS 網址開啟');
      return;
    }
    const username = regStudentId.trim() || `user_${Date.now().toString().slice(-4)}`;
    if (users.some(u => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === regEmail.trim().toLowerCase())) {
      showToast('此學號或 Email 已被註冊');
      return;
    }
    const passwordHash = await hashPassword(regPassword);

    const newId = `usr_${Date.now()}`;
    const newUser: UserAccount = {
      id: newId,
      username,
      passwordHash,
      name: regName.trim(),
      email: regEmail.trim(),
      role: regRole,
      department: regDepartment,
      studentId: regRole === 'student' ? regStudentId.trim() || undefined : undefined,
      phone: '0900-000-000',
      status: 'active',
      lastLogin: '剛剛',
      createdAt: new Date().toISOString().split('T')[0],
    };

    onRegister(newUser);
    clearToken();
    onLogin(newUser);
    showToast(`註冊成功。歡迎加入北護課程系統，${newUser.name}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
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
              <h3 className="font-semibold text-lg text-white">北護單一入口認證登入</h3>
              <p className="text-xs text-primary-fixed-dim mt-0.5">
                國立臺北護理健康大學 • 課程管理與選課系統
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors relative z-10"
          >
            <span className="material-symbols-outlined text-[1.125rem]">close</span>
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-border-subtle bg-surface-container-low px-4 pt-2">
          <button
            onClick={() => setTab('sso')}
            className={`flex-1 py-2.5 text-xs sm:text-sm font-medium border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'sso'
                ? 'border-primary text-primary bg-surface-card rounded-t-xl shadow-xs'
                : 'border-transparent text-text-muted hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[1.125rem]">shield_person</span>
            <span>SSO 登入</span>
          </button>
          <button
            onClick={() => setTab('quick')}
            className={`flex-1 py-2.5 text-xs sm:text-sm font-medium border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'quick'
                ? 'border-primary text-primary bg-surface-card rounded-t-xl shadow-xs'
                : 'border-transparent text-text-muted hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[1.125rem]">bolt</span>
            <span>快速角色體驗</span>
          </button>
          <button
            onClick={() => setTab('password')}
            className={`flex-1 py-2.5 text-xs sm:text-sm font-medium border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'password'
                ? 'border-primary text-primary bg-surface-card rounded-t-xl shadow-xs'
                : 'border-transparent text-text-muted hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[1.125rem]">key</span>
            <span>帳號密碼登入</span>
          </button>
          <button
            onClick={() => setTab('register')}
            className={`flex-1 py-2.5 text-xs sm:text-sm font-medium border-b-2 flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'register'
                ? 'border-primary text-primary bg-surface-card rounded-t-xl shadow-xs'
                : 'border-transparent text-text-muted hover:text-on-surface'
            }`}
          >
            <span className="material-symbols-outlined text-[1.125rem]">person_add</span>
            <span>註冊新帳號</span>
          </button>
        </div>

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
                點擊下方預設角色即可瞬間登入，立即體驗「課程管理者」全功能或「學生」選課模擬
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
              <div>
                <label className="block text-xs font-medium text-on-surface mb-1.5">
                  校園帳號 / 學號 / 教職員工號 / Email
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[1.125rem] text-text-muted">
                    account_circle
                  </span>
                  <input
                    type="text"
                    required
                    value={usernameInput}
                    onChange={e => setUsernameInput(e.target.value)}
                    placeholder="例如: admin 或 11124026 或 Email"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
                <p className="text-[0.6875rem] text-text-muted mt-1">
                  管理者預設帳號: <code className="bg-surface-container px-1 py-0.5 rounded font-mono">admin</code>，學生帳號: <code className="bg-surface-container px-1 py-0.5 rounded font-mono">11124026</code>
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-on-surface mb-1.5">
                  密碼
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[1.125rem] text-text-muted">
                    lock
                  </span>
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={e => setPasswordInput(e.target.value)}
                    required
                    placeholder={DEMO_PASSWORD ? `示範帳號密碼：${DEMO_PASSWORD}` : '請輸入密碼'}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-1">
                <label className="flex items-center gap-1.5 text-text-muted cursor-pointer">
                  <input type="checkbox" defaultChecked className="rounded accent-primary" />
                  <span>記住此裝置登入狀態</span>
                </label>
                <button
                  type="button"
                  onClick={() => showToast('請洽教務處資訊組重設密碼')}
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
                自行註冊的帳號為學生身分；課程管理者帳號需由教務處於「帳號管理」建立。
              </p>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-on-surface mb-1">姓名</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={e => setRegName(e.target.value)}
                    placeholder="例如: 陳怡君"
                    className="w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-on-surface mb-1">
                    {regRole === 'student' ? '學號' : '教職員編號'}
                  </label>
                  <input
                    type="text"
                    value={regStudentId}
                    onChange={e => setRegStudentId(e.target.value)}
                    placeholder={regRole === 'student' ? '11124099' : 'EMP9901'}
                    className="w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">所屬院系 / 單位</label>
                <select
                  value={regDepartment}
                  onChange={e => setRegDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm"
                >
                  <option value="資訊管理系 四技三年級">資訊管理系 (IM)</option>
                  <option value="護理系 四年級">護理系 (NUR)</option>
                  <option value="健康事業管理系 三年級">健康事業管理系 (HA)</option>
                  <option value="高齡健康照護系 二年級">高齡健康照護系 (LTC)</option>
                  <option value="生死與健康心理諮商系 三年級">生死與健康心理諮商系 (DPC)</option>
                  <option value="語言治療與聽力學系 二年級">語言治療與聽力學系 (SLPA)</option>
                  <option value="運動保健系 三年級">運動保健系 (SPE/EX)</option>
                  <option value="助產及婦女健康照護系">助產及婦女健康照護系 (NMW)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">電子郵件 (Email)</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={e => setRegEmail(e.target.value)}
                  placeholder="name@ntunhs.edu.tw 或 個人信箱"
                  className="w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-on-surface mb-1">設定密碼（至少 8 字元）</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={regPassword}
                  onChange={e => setRegPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm"
                />
              </div>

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
