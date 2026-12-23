import React, { useState, useMemo } from 'react';
import { hashPassword } from '../data/users';
import { randomPassword } from '../lib/random';
import { useEscape } from '../lib/useEscape';
import { ShowToast, UserAccount } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { StatCard } from './StatCard';
import { UserFormModal } from './UserFormModal';

/** 臨時密碼只在產生的當下顯示一次；系統只保存雜湊，之後查不到原文 */
const TempPasswordModal: React.FC<{ user: UserAccount; password: string; onClose: () => void }> = ({ user, password, onClose }) => {
  useEscape(onClose);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="temp-password-title"
        className="w-full max-w-md bg-surface-card rounded-3xl p-6 shadow-2xl border border-border-subtle"
      >
        <h2 id="temp-password-title" className="font-semibold text-lg text-on-surface">{user.name} 的臨時密碼</h2>
        <p className="mt-4 py-3 rounded-xl bg-surface-container-low border border-border-subtle text-center text-xl font-mono font-semibold text-primary tracking-widest select-all">
          {password}
        </p>
        <p className="mt-3 text-xs text-text-secondary leading-relaxed">
          這組密碼只顯示這一次。請交給使用者，用帳號 <span className="font-mono">{user.username}</span> 登入後到「帳號安全與密碼」改成自己的密碼。
        </p>
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            autoFocus
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-primary text-white text-xs font-medium hover:bg-primary-container shadow-sm"
          >
            我記下來了
          </button>
        </div>
      </div>
    </div>
  );
};

interface AdminUserManagementProps {
  users: UserAccount[];
  currentUser: UserAccount | null;
  onAddUser: (user: UserAccount) => void;
  onUpdateUser: (user: UserAccount) => void;
  onDeleteUser: (userId: string) => void;
  showToast: ShowToast;
}

export const AdminUserManagement: React.FC<AdminUserManagementProps> = ({
  users,
  currentUser,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  showToast,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'admin' | 'student'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'suspended'>('ALL');
  const [viewLayout, setViewLayout] = useState<'table' | 'cards'>('cards');

  // Modal states
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [deletingUser, setDeletingUser] = useState<UserAccount | null>(null);

  const [resettingUser, setResettingUser] = useState<UserAccount | null>(null);
  const [tempPassword, setTempPassword] = useState<{ user: UserAccount; password: string } | null>(null);

  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          u.name.toLowerCase().includes(q) ||
          u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.department.toLowerCase().includes(q) ||
          (u.studentId && u.studentId.toLowerCase().includes(q));
        if (!match) return false;
      }
      if (roleFilter !== 'ALL' && u.role !== roleFilter) {
        return false;
      }
      if (statusFilter !== 'ALL' && u.status !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  /** 產生臨時密碼並存下雜湊；save 決定是新增還是更新帳號 */
  const issueTempPassword = async (user: UserAccount, save: (user: UserAccount) => void) => {
    if (!window.crypto?.subtle) {
      showToast('瀏覽器無法進行密碼加密，請改用 localhost 或 HTTPS 網址開啟', 'error');
      return;
    }
    const password = randomPassword();
    save({ ...user, passwordHash: await hashPassword(password) });
    setTempPassword({ user, password });
  };

  const handleSaveUser = (user: UserAccount) => {
    if (editingUser) {
      onUpdateUser(user);
      showToast(`已儲存 ${user.name} 的帳號資料`);
    } else {
      void issueTempPassword(user, onAddUser);
    }
    setIsAddUserModalOpen(false);
    setEditingUser(null);
  };

  const handleToggleStatus = (user: UserAccount) => {
    const nextStatus = user.status === 'active' ? 'suspended' : 'active';
    const updated: UserAccount = {
      ...user,
      status: nextStatus,
    };
    onUpdateUser(updated);
    showToast(`已${nextStatus === 'active' ? '啟用' : '停用'} ${user.name} 的帳號`);
  };

  const confirmDelete = () => {
    if (!deletingUser) return;
    onDeleteUser(deletingUser.id);
    showToast(`已刪除 ${deletingUser.name} 的帳號`);
    setDeletingUser(null);
  };

  return (
    <div className="flex flex-col w-full max-w-[1680px] mx-auto">
      {/* Top Banner */}
      <section className="w-full bg-surface-card shadow-xs px-6 py-5 mb-6 rounded-2xl border border-border-subtle flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 text-xs font-medium flex items-center gap-1">
              <span className="material-symbols-outlined text-[1rem]">manage_accounts</span>
              <span>角色與權限</span>
            </span>
            <span className="text-text-muted text-xs">•</span>
            <span className="text-xs text-text-muted">帳號存在這台裝置</span>
          </div>
          <h1 className="text-2xl font-semibold text-primary tracking-tight mt-1">帳號管理</h1>
          <p className="text-xs text-text-muted mt-0.5">維護學生與課程管理者的帳號、角色、狀態和密碼</p>
        </div>

        <button
          onClick={() => setIsAddUserModalOpen(true)}
          className="px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm shadow-md hover:bg-primary-container active:scale-95 transition flex items-center gap-2 self-start md:self-auto"
        >
          <span className="material-symbols-outlined text-[1.25rem]">person_add</span>
          <span>新增帳號</span>
        </button>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <StatCard icon="group" label="帳號總數" value={`${users.length} 位`} tone="primary" />
        <StatCard icon="school" label="學生" value={`${users.filter(u => u.role === 'student').length} 位`} tone="secondary" />
        <StatCard icon="shield_person" label="課程管理者" value={`${users.filter(u => u.role === 'admin').length} 位`} tone="amber" />
        <StatCard icon="verified_user" label="啟用中" value={`${users.filter(u => u.status === 'active').length} 位`} tone="emerald" />
      </div>

      {/* Toolbar / Search */}
      <div className="bg-surface-card rounded-2xl p-4 shadow-xs border border-border-subtle mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-96">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[1.25rem] text-text-muted">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            aria-label="搜尋帳號"
            placeholder="搜尋姓名、學號、工號、系所或 Email"
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            aria-label="角色"
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value as typeof roleFilter)}
            className="px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-xs font-medium"
          >
            <option value="ALL">全部角色</option>
            <option value="admin">課程管理者</option>
            <option value="student">學生</option>
          </select>

          <select
            aria-label="狀態"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-xs font-medium"
          >
            <option value="ALL">全部狀態</option>
            <option value="active">啟用</option>
            <option value="suspended">停用</option>
          </select>

          {/* View Mode Switcher */}
          <div className="flex items-center bg-surface-container-low p-1 rounded-xl shrink-0">
            <button
              onClick={() => setViewLayout('cards')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1 ${
                viewLayout === 'cards'
                  ? 'bg-surface-card text-primary shadow-xs'
                  : 'text-text-muted hover:text-on-surface'
              }`}
              title="卡片檢視 (適合手機)"
            >
              <span className="material-symbols-outlined text-[1rem]">grid_view</span>
              <span>卡片</span>
            </button>
            <button
              onClick={() => setViewLayout('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1 ${
                viewLayout === 'table'
                  ? 'bg-surface-card text-primary shadow-xs'
                  : 'text-text-muted hover:text-on-surface'
              }`}
              title="表格檢視"
            >
              <span className="material-symbols-outlined text-[1rem]">table_rows</span>
              <span>表格</span>
            </button>
          </div>
        </div>
      </div>

      {/* Users Master View: Cards or Table */}
      {viewLayout === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredUsers.map(user => {
            const isCurrent = currentUser ? user.id === currentUser.id : false;
            return (
              <div
                key={user.id}
                className="bg-surface-card rounded-2xl p-4 sm:p-5 shadow-xs border border-border-subtle flex flex-col justify-between gap-3 hover:shadow-md transition-shadow relative overflow-hidden"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-2xl flex items-center justify-center font-semibold text-base shrink-0 shadow-xs ${
                      user.role === 'admin'
                        ? 'bg-amber-100 text-amber-900 border border-amber-300'
                        : 'bg-primary/10 text-primary border border-primary/20'
                    }`}>
                      {user.name.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-base text-on-surface flex items-center gap-1.5">
                        <span className="truncate">{user.name}</span>
                        {isCurrent && (
                          <span className="px-1.5 py-0.2 rounded text-[0.6875rem] bg-primary text-white font-semibold shrink-0">
                            您
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-text-muted font-mono truncate">
                        {user.username} {user.studentId ? `(${user.studentId})` : ''}
                      </div>
                    </div>
                  </div>

                  <span className={`px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold shrink-0 ${
                    user.role === 'admin'
                      ? 'bg-amber-100 text-amber-900 border border-amber-200'
                      : 'bg-emerald-100 text-emerald-900 border border-emerald-200'
                  }`}>
                    {user.role === 'admin' ? '管理者' : '學生'}
                  </span>
                </div>

                <div className="bg-surface-container-low p-2.5 rounded-xl space-y-1 text-xs text-on-surface-variant">
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">系所處室：</span>
                    <span className="font-semibold truncate max-w-[180px]">{user.department}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">電子信箱：</span>
                    <span className="font-mono text-text-muted truncate max-w-[180px]">{user.email}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-text-muted">聯絡電話：</span>
                    <span className="font-mono text-text-muted">{user.phone || '—'}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-border-subtle">
                  <button
                    onClick={() => handleToggleStatus(user)}
                    disabled={isCurrent}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition ${
                      user.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                    } ${isCurrent ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <span className={`w-2 h-2 rounded-full ${user.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                    <span>{user.status === 'active' ? '啟用中' : '已停用'}</span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setResettingUser(user)}
                      className="w-8 h-8 rounded-lg bg-surface-container hover:bg-surface-container-high text-text-muted hover:text-primary flex items-center justify-center transition-colors"
                      title="重設密碼"
                      aria-label={`重設 ${user.name} 的密碼`}
                    >
                      <span className="material-symbols-outlined text-[1.0625rem]">key</span>
                    </button>
                    <button
                      onClick={() => setEditingUser(user)}
                      className="w-8 h-8 rounded-lg bg-surface-container hover:bg-primary/10 text-primary flex items-center justify-center transition-colors"
                      title="編輯帳號"
                      aria-label={`編輯 ${user.name} 的帳號`}
                    >
                      <span className="material-symbols-outlined text-[1.0625rem]">edit</span>
                    </button>
                    <button
                      onClick={() => setDeletingUser(user)}
                      disabled={isCurrent}
                      className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                        isCurrent
                          ? 'text-border-subtle cursor-not-allowed'
                          : 'bg-surface-container hover:bg-rose-100 text-rose-600'
                      }`}
                      title={isCurrent ? '不能刪除自己的帳號' : '刪除此帳號'}
                      aria-label={`刪除 ${user.name} 的帳號`}
                    >
                      <span className="material-symbols-outlined text-[1.0625rem]">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-surface-card rounded-2xl shadow-sm border border-border-subtle overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-container-low text-text-muted font-semibold">
                  <th className="py-3 px-4">使用者名稱 / 帳號</th>
                  <th className="py-3 px-4">角色權限</th>
                  <th className="py-3 px-4">所屬系所 / 處室單位</th>
                  <th className="py-3 px-4">聯絡 Email</th>
                  <th className="py-3 px-4">電話</th>
                  <th className="py-3 px-4">狀態</th>
                  <th className="py-3 px-4">最近登入</th>
                  <th className="py-3 px-4 text-center">帳號維護</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredUsers.map(user => {
                  const isCurrent = currentUser ? user.id === currentUser.id : false;
                  return (
                    <tr key={user.id} className="hover:bg-surface-container-low transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-semibold text-sm ${
                            user.role === 'admin'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-primary/10 text-primary'
                          }`}>
                            {user.name.slice(0, 1)}
                          </div>
                          <div>
                            <div className="font-semibold text-sm text-on-surface flex items-center gap-1.5">
                              <span>{user.name}</span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.2 rounded text-[0.6875rem] bg-primary text-white font-semibold">
                                  您
                                </span>
                              )}
                            </div>
                            <div className="text-[0.6875rem] text-text-muted font-mono">
                              {user.username} {user.studentId ? `(${user.studentId})` : ''}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[0.6875rem] font-semibold ${
                          user.role === 'admin'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                        }`}>
                          {user.role === 'admin' ? '課程管理者' : '學生'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 min-w-36 font-semibold text-on-surface whitespace-normal">
                        {user.department}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-text-muted">
                        {user.email}
                      </td>

                      <td className="py-3.5 px-4 font-mono text-text-muted">
                        {user.phone || '—'}
                      </td>

                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => handleToggleStatus(user)}
                          disabled={isCurrent}
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[0.6875rem] font-semibold transition ${
                            user.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          } ${isCurrent ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${user.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                          <span>{user.status === 'active' ? '啟用中' : '已停用'}</span>
                        </button>
                      </td>

                      <td className="py-3.5 px-4 text-text-muted font-mono text-[0.6875rem]">
                        {/* 日期與時間各佔一行，避免日期被從中間折斷 */}
                        {(user.lastLogin || '從未登入').split(' ').map(part => (
                          <div key={part}>{part}</div>
                        ))}
                      </td>

                      <td className="py-3.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => setResettingUser(user)}
                            className="p-1.5 rounded-lg hover:bg-surface-container text-text-muted hover:text-primary transition-colors"
                            title="重設密碼"
                            aria-label={`重設 ${user.name} 的密碼`}
                          >
                            <span className="material-symbols-outlined text-[1.125rem]">key</span>
                          </button>
                          <button
                            onClick={() => setEditingUser(user)}
                            className="p-1.5 rounded-lg hover:bg-primary/10 text-primary transition-colors"
                            title="編輯帳號"
                            aria-label={`編輯 ${user.name} 的帳號`}
                          >
                            <span className="material-symbols-outlined text-[1.125rem]">edit</span>
                          </button>
                          <button
                            onClick={() => setDeletingUser(user)}
                            disabled={isCurrent}
                            className={`p-1.5 rounded-lg transition-colors ${
                              isCurrent
                                ? 'text-border-subtle cursor-not-allowed'
                                : 'hover:bg-rose-100 text-rose-600'
                            }`}
                            title={isCurrent ? '不能刪除自己的帳號' : '刪除此帳號'}
                            aria-label={`刪除 ${user.name} 的帳號`}
                          >
                            <span className="material-symbols-outlined text-[1.125rem]">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(isAddUserModalOpen || editingUser) && (
        <UserFormModal
          user={editingUser ?? undefined}
          users={users}
          isSelf={!!editingUser && editingUser.id === currentUser?.id}
          onSave={handleSaveUser}
          onClose={() => {
            setIsAddUserModalOpen(false);
            setEditingUser(null);
          }}
        />
      )}

      {resettingUser && (
        <ConfirmDialog
          icon="key"
          title={`要重設 ${resettingUser.name} 的密碼嗎？`}
          confirmLabel="產生臨時密碼"
          onConfirm={() => {
            void issueTempPassword(resettingUser, onUpdateUser);
            setResettingUser(null);
          }}
          onCancel={() => setResettingUser(null)}
        >
          原本的密碼會馬上失效，系統會產生一組臨時密碼讓使用者登入。
        </ConfirmDialog>
      )}

      {tempPassword && (
        <TempPasswordModal user={tempPassword.user} password={tempPassword.password} onClose={() => setTempPassword(null)} />
      )}

      {deletingUser && (
        <ConfirmDialog
          danger
          icon="person_remove"
          title="要刪除這個帳號嗎？"
          confirmLabel="刪除帳號"
          onConfirm={confirmDelete}
          onCancel={() => setDeletingUser(null)}
        >
          刪除 <strong className="text-primary font-semibold">{deletingUser.name}</strong>（{deletingUser.username}）後，
          這個帳號的課表、預選和個人資料也會一起刪掉，無法復原。
        </ConfirmDialog>
      )}
    </div>
  );
};
