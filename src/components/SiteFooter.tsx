import React from 'react';
import { UserAccount } from '../types';

const ISSUES_URL = 'https://github.com/penguoyu/Ntunhs/issues';

interface SiteFooterProps {
  currentUser: UserAccount | null;
  /** 展示用的「手機版」預覽：視窗很寬但畫面很窄，不能用螢幕寬度判斷排版 */
  compact: boolean;
  /** 選課頁在手機上，導覽列上方還有一條固定的「課表與預選」 */
  hasSummaryBar: boolean;
  onOpenRules: () => void;
  onOpenAccount: () => void;
  onOpenPrograms: () => void;
  onLogout: () => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  currentUser,
  compact,
  hasSummaryBar,
  onOpenRules,
  onOpenAccount,
  onOpenPrograms,
  onLogout,
}) => {
  const link = 'hover:text-primary hover:underline transition-colors font-medium';
  return (
    <footer
      className={`w-full bg-surface-card border-t border-border-subtle pt-5 text-xs text-text-muted ${
        // 平板以下的畫面底部有固定的導覽列，要多留空間，連結才不會被蓋住
        compact ? 'px-4 pb-6' : `px-4 sm:px-6 xl:px-10 xl:pb-6 ${hasSummaryBar ? 'pb-36 lg:pb-24' : 'pb-24'}`
      }`}
    >
      <div
        className={`max-w-[1680px] mx-auto flex flex-col justify-between gap-3 ${
          compact ? '' : 'md:flex-row md:items-center'
        }`}
      >
        <p className="leading-relaxed">
          <span className="font-semibold text-on-surface">北護課程通</span>
          <span className="ml-2">第 5 組期末專題的模擬系統，不是學校的官方網站，選課結果不會傳到學校。</span>
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-text-secondary shrink-0">
          <button type="button" onClick={onOpenAccount} className={link}>
            {currentUser ? '個人帳號' : '登入'}
          </button>
          {currentUser?.role === 'student' && (
            <button type="button" onClick={onOpenPrograms} className={link}>學程進度</button>
          )}
          <button type="button" onClick={onOpenRules} className={link}>選課須知</button>
          <a href={ISSUES_URL} target="_blank" rel="noopener noreferrer" className={link}>問題回報</a>
          {currentUser && (
            <button type="button" onClick={onLogout} className={link}>登出</button>
          )}
        </div>
      </div>
    </footer>
  );
};
