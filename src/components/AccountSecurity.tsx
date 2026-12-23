import React, { useState } from 'react';
import { verifyAndHashNewPassword } from '../data/users';
import { ShowToast, UserAccount } from '../types';
import { Field } from './Field';

const INPUT = 'w-full px-3.5 py-2.5 rounded-xl border border-border-subtle bg-surface-bg text-sm';

/** 修改密碼（帳號中心和個人帳號視窗共用） */
export const ChangePasswordForm: React.FC<{
  user: UserAccount;
  onUpdateUser: (user: UserAccount) => void;
  showToast: ShowToast;
}> = ({ user, onUpdateUser, showToast }) => {
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      showToast('兩次輸入的新密碼不一樣，請重新檢查', 'error');
      return;
    }
    const result = await verifyAndHashNewPassword(user, oldPassword, newPassword);
    if (!result.ok) {
      showToast(result.message, 'error');
      return;
    }
    onUpdateUser({ ...user, passwordHash: result.passwordHash });
    showToast('密碼已更新，下次登入請使用新密碼');
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="目前的密碼">
        <input
          type="password"
          required
          autoComplete="current-password"
          value={oldPassword}
          onChange={e => setOldPassword(e.target.value)}
          className={INPUT}
        />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="新密碼" hint="至少 8 個字元，請不要用學校的密碼">
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            className={INPUT}
          />
        </Field>
        <Field label="再輸入一次新密碼">
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            className={INPUT}
          />
        </Field>
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-primary text-white font-medium text-xs shadow-sm hover:bg-primary-container active:scale-95 transition flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[1rem]">lock_reset</span>
          <span>更新密碼</span>
        </button>
      </div>
    </form>
  );
};

/** 登入紀錄：純前端專題只知道這台裝置上次登入的時間 */
export const LoginRecord: React.FC<{ user: UserAccount }> = ({ user }) => (
  <div className="p-3 rounded-xl bg-surface-container-low border border-border-subtle text-xs flex items-start gap-2.5">
    <span className="material-symbols-outlined text-secondary text-[1.125rem]">devices</span>
    <div>
      <p className="font-semibold text-on-surface">上次登入：{user.lastLogin ?? '沒有紀錄'}</p>
      <p className="text-text-muted text-[0.6875rem] mt-0.5">
        只記錄這台裝置（模擬）。正式系統會由伺服器記錄每次登入的時間、裝置和來源。
      </p>
    </div>
  </div>
);
