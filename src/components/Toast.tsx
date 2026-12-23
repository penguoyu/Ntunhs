import React from 'react';
import { ToastKind } from '../types';

export interface ToastMessage {
  text: string;
  kind: ToastKind;
}

/* 提示條的底色和頁面相反（淺色模式是深底、深色模式是淺底），所以圖示顏色要各自指定 */
const STYLE: Record<ToastKind, { icon: string; color: string }> = {
  success: { icon: 'check_circle', color: 'text-[#71f8e4] dark:text-[#006b5f]' },
  error: { icon: 'error', color: 'text-[#ffb4ab] dark:text-[#ba1a1a]' },
  info: { icon: 'info', color: 'text-[#a0c9ff] dark:text-[#00355f]' },
};

/** 畫面上方的短暫提示；外層一直存在，報讀軟體才會念出新的內容 */
export const Toast: React.FC<{ toast: ToastMessage | null }> = ({ toast }) => (
  <div
    role="status"
    aria-live="polite"
    className="fixed top-20 left-1/2 -translate-x-1/2 z-[70] w-max max-w-[calc(100vw-2rem)] pointer-events-none"
  >
    {toast && (
      <div className="bg-inverse-surface text-inverse-on-surface px-5 py-2.5 rounded-3xl shadow-lg font-medium text-xs sm:text-sm flex items-center gap-2 animate-in fade-in slide-in-from-top-2 border border-white/10">
        <span className={`material-symbols-outlined text-[1.125rem] shrink-0 ${STYLE[toast.kind].color}`}>
          {STYLE[toast.kind].icon}
        </span>
        <span>{toast.text}</span>
      </div>
    )}
  </div>
);
