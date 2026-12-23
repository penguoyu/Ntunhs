import React, { useState } from 'react';
import { ShowToast, UserAccount } from '../types';
import { useEscape } from '../lib/useEscape';
import { ChangePasswordForm, LoginRecord } from './AccountSecurity';
import { Field } from './Field';

const TABS = [
  { key: 'profile', label: '基本資料', icon: 'person' },
  { key: 'security', label: '修改密碼', icon: 'security' },
  { key: 'history', label: '登入紀錄', icon: 'history' },
] as const;

const INPUT = 'w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm disabled:bg-surface-container-low disabled:text-text-muted';

interface UserProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserAccount;
  onUpdateUser: (updatedUser: UserAccount) => void;
  onLogout?: () => void;
  showToast: ShowToast;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onUpdateUser,
  onLogout,
  showToast,
}) => {
  const [name, setName] = useState(currentUser.name);
  const [email, setEmail] = useState(currentUser.email);
  const [phone, setPhone] = useState(currentUser.phone ?? '');
  const [department, setDepartment] = useState(currentUser.department);
  const [activeSubTab, setActiveSubTab] = useState<(typeof TABS)[number]['key']>('profile');
  const isStudent = currentUser.role === 'student';

  useEscape(onClose, isOpen);
  if (!isOpen) return null;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser({
      ...currentUser,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      department: department.trim(),
    });
    showToast('個人資料已儲存');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div 
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-profile-title"
        className="relative w-full max-w-xl bg-surface-card rounded-3xl shadow-2xl border border-border-subtle overflow-hidden flex flex-col max-h-[90vh]"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header Card */}
        <div className="p-6 pb-5 bg-primary-container text-white flex items-start justify-between relative overflow-hidden">
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white border border-white/30 text-2xl font-semibold shadow-md">
              {currentUser.name.slice(0, 1)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="user-profile-title" className="font-semibold text-xl text-white">{currentUser.name}</h2>
                <span className={`px-2.5 py-0.5 rounded-full text-[0.6875rem] font-semibold shadow-xs ${
                  currentUser.role === 'admin'
                    ? 'bg-amber-400 text-[#461901]'
                    : 'bg-emerald-400 text-[#002c22]'
                }`}>
                  {currentUser.role === 'admin' ? '系統/課程管理者' : '在校學生'}
                </span>
              </div>
              <p className="text-xs text-primary-fixed-dim mt-1 font-mono">
                {currentUser.role === 'student' ? `學號：${currentUser.studentId || currentUser.username}` : `工號帳號：${currentUser.username}`} • {currentUser.department}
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

        {/* Navigation Tabs */}
        <div className="flex border-b border-border-subtle bg-surface-container-low px-6 gap-6">
          {TABS.map(t => (
            <button
              key={t.key}
              onClick={() => setActiveSubTab(t.key)}
              aria-pressed={activeSubTab === t.key}
              className={`py-3 text-xs sm:text-sm font-medium border-b-2 flex items-center gap-1.5 transition-colors ${
                activeSubTab === t.key
                  ? 'border-primary text-primary'
                  : 'border-transparent text-text-muted hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[1.125rem]">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Body content */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {activeSubTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="姓名">
                  <input type="text" required value={name} onChange={e => setName(e.target.value)} className={INPUT} />
                </Field>
                <Field label="登入帳號">
                  <input type="text" disabled value={currentUser.username} className={`${INPUT} font-mono`} />
                </Field>
              </div>

              <Field
                label={isStudent ? '系所與班級' : '單位'}
                hint={isStudent && '由學籍資料帶入，不能自行修改'}
              >
                <input
                  type="text"
                  disabled={isStudent}
                  value={department}
                  onChange={e => setDepartment(e.target.value)}
                  className={INPUT}
                />
              </Field>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Email">
                  <input type="email" required value={email} onChange={e => setEmail(e.target.value)} className={INPUT} />
                </Field>
                <Field label="電話">
                  <input type="tel" value={phone} onChange={e => setPhone(e.target.value)} className={`${INPUT} font-mono`} />
                </Field>
              </div>

              {/* Status Ribbon */}
              <div className="p-3.5 rounded-2xl bg-surface-container-low border border-border-subtle flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-secondary"></span>
                  <span className="font-semibold text-on-surface">帳號狀態：</span>
                  <span className="text-secondary font-semibold">
                    {currentUser.status === 'active' ? '使用中' : '已停用'}
                  </span>
                </div>
                <div className="text-text-muted">
                  註冊日期：{currentUser.createdAt}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between gap-2">
                {onLogout ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLogout();
                    }}
                    className="px-3.5 py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-medium transition flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[1rem]">logout</span>
                    <span>登出此帳號</span>
                  </button>
                ) : (
                  <div></div>
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2.5 rounded-xl border border-border-subtle hover:bg-surface-container text-xs font-medium transition-colors"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-primary text-white font-medium text-xs shadow-sm hover:bg-primary-container active:scale-95 transition flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[1rem]">save</span>
                    <span>儲存個人設定</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {activeSubTab === 'security' && (
            <ChangePasswordForm user={currentUser} onUpdateUser={onUpdateUser} showToast={showToast} />
          )}

          {activeSubTab === 'history' && <LoginRecord user={currentUser} />}
        </div>
      </div>
    </div>
  );
};
