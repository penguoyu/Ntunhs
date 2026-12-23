import React, { useState } from 'react';
import { DEPARTMENTS_BY_COLLEGE } from '../data/departments';
import { useEscape } from '../lib/useEscape';
import { UserAccount } from '../types';
import { Field } from './Field';

const INPUT = 'w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm disabled:bg-surface-container-low disabled:text-text-muted';
const DEPARTMENTS = DEPARTMENTS_BY_COLLEGE.flatMap(([, departments]) => departments);

interface UserFormModalProps {
  /** 要編輯的帳號；沒有傳入就是新增 */
  user?: UserAccount;
  users: UserAccount[];
  /** 正在編輯自己的帳號：不能改角色和狀態，避免把自己鎖在外面 */
  isSelf: boolean;
  onSave: (user: UserAccount) => void;
  onClose: () => void;
}

export const UserFormModal: React.FC<UserFormModalProps> = ({ user, users, isSelf, onSave, onClose }) => {
  const [form, setForm] = useState({
    username: user?.username ?? '',
    name: user?.name ?? '',
    email: user?.email ?? '',
    role: user?.role ?? ('student' as UserAccount['role']),
    department: user?.department ?? '',
    phone: user?.phone ?? '',
    status: user?.status ?? ('active' as UserAccount['status']),
  });
  const [error, setError] = useState('');
  useEscape(onClose);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    setError('');
  };
  const isStudent = form.role === 'student';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const username = form.username.trim();
    const email = form.email.trim();
    const department = form.department.trim();
    const others = users.filter(u => u.id !== user?.id);
    if (others.some(u => u.username.toLowerCase() === username.toLowerCase())) return setError(`帳號 ${username} 已經有人使用`);
    if (others.some(u => u.email.toLowerCase() === email.toLowerCase())) return setError(`Email ${email} 已經有人使用`);
    // 選課頁依系所名稱自動篩選，寫錯會找不到自己系上的課
    if (isStudent && !DEPARTMENTS.some(d => department.startsWith(d))) return setError('學生的系所請以系所全名開頭，例如：資訊管理系 四技三年級A班');
    onSave({
      createdAt: new Date().toISOString().slice(0, 10),
      ...user,
      id: user?.id ?? `usr_${Date.now()}`,
      username,
      name: form.name.trim(),
      email,
      role: form.role,
      department,
      studentId: isStudent ? username : undefined,
      phone: form.phone.trim(),
      status: form.status,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-form-title"
        className="relative w-full max-w-lg bg-surface-card rounded-3xl shadow-2xl border border-border-subtle overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-5 bg-primary text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-[1.5rem]">{user ? 'manage_accounts' : 'person_add'}</span>
            <h2 id="user-form-title" className="font-semibold text-lg truncate">
              {user ? `編輯帳號：${user.name}` : '新增帳號'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0"
          >
            <span className="material-symbols-outlined text-[1.125rem]">close</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="角色" hint={isSelf && '不能更改自己的角色'}>
              <select
                value={form.role}
                disabled={isSelf}
                onChange={e => set('role', e.target.value as typeof form.role)}
                className={INPUT}
              >
                <option value="student">學生</option>
                <option value="admin">課程管理者</option>
              </select>
            </Field>
            <Field label="狀態" hint={isSelf && '不能停用自己的帳號'}>
              <select
                value={form.status}
                disabled={isSelf}
                onChange={e => set('status', e.target.value as typeof form.status)}
                className={INPUT}
              >
                <option value="active">啟用</option>
                <option value="suspended">停用</option>
              </select>
            </Field>
            <Field label={isStudent ? '學號（登入帳號）' : '工號（登入帳號）'}>
              <input
                type="text"
                required
                value={form.username}
                onChange={e => set('username', e.target.value)}
                className={`${INPUT} font-mono`}
              />
            </Field>
            <Field label="姓名">
              <input type="text" required value={form.name} onChange={e => set('name', e.target.value)} className={INPUT} />
            </Field>
          </div>

          <Field label={isStudent ? '系所與班級' : '單位'}>
            <input
              type="text"
              required
              value={form.department}
              onChange={e => set('department', e.target.value)}
              placeholder={isStudent ? '資訊管理系 四技三年級A班' : '教務處課務組'}
              className={INPUT}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Email">
              <input type="email" required value={form.email} onChange={e => set('email', e.target.value)} className={INPUT} />
            </Field>
            <Field label="電話（可留空）">
              <input type="tel" value={form.phone} onChange={e => set('phone', e.target.value)} className={`${INPUT} font-mono`} />
            </Field>
          </div>

          {!user && (
            <p className="text-[0.6875rem] text-text-muted">建立後會產生一組臨時密碼，請交給使用者第一次登入時使用。</p>
          )}

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-border-subtle">
            <p role="alert" className="flex-1 text-xs text-rose-700">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-medium hover:bg-surface-container shrink-0"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-primary text-white font-medium text-xs shadow-md hover:bg-primary-container active:scale-95 transition flex items-center gap-1.5 shrink-0"
            >
              <span className="material-symbols-outlined text-[1.125rem]">save</span>
              <span>{user ? '儲存變更' : '建立帳號'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
