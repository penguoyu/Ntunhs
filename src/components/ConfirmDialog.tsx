import React from 'react';
import { useEscape } from '../lib/useEscape';

interface ConfirmDialogProps {
  /** Material Symbols 圖示名稱 */
  icon: string;
  title: string;
  confirmLabel: string;
  /** 無法復原的動作用紅色按鈕 */
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}

/** 管理端的確認視窗（刪除課程、刪除帳號、重設密碼） */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  icon,
  title,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
  children,
}) => {
  useEscape(onCancel);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="w-full max-w-md bg-surface-card rounded-3xl p-6 shadow-2xl border border-border-subtle"
      >
        <div
          className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 ${
            danger ? 'bg-rose-100 text-rose-600' : 'bg-primary/10 text-primary'
          }`}
        >
          <span className="material-symbols-outlined text-[1.75rem]">{icon}</span>
        </div>
        <h2 id="confirm-dialog-title" className="font-semibold text-lg text-on-surface">{title}</h2>
        <div className="text-xs text-text-secondary mt-2 leading-relaxed">{children}</div>
        <div className="mt-6 flex justify-end gap-3">
          {/* 預設焦點放在「取消」，避免按 Enter 就直接執行 */}
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-border-subtle text-xs font-medium hover:bg-surface-container"
          >
            取消
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-5 py-2 rounded-xl text-white text-xs font-medium shadow-sm ${
              danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-primary hover:bg-primary-container'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
