import React from 'react';

const TONE = {
  primary: { icon: 'bg-primary/10', text: 'text-primary' },
  secondary: { icon: 'bg-secondary/10', text: 'text-secondary' },
  amber: { icon: 'bg-amber-500/10', text: 'text-amber-700' },
  emerald: { icon: 'bg-emerald-500/10', text: 'text-emerald-700' },
  indigo: { icon: 'bg-indigo-500/10', text: 'text-indigo-700' },
} as const;

interface StatCardProps {
  icon: string;
  label: string;
  /** 已經加上單位的文字，例如「771 門」 */
  value: string;
  tone: keyof typeof TONE;
}

/** 管理端頁面上方的統計數字 */
export const StatCard: React.FC<StatCardProps> = ({ icon, label, value, tone }) => (
  <div className="p-3 sm:p-4 rounded-2xl bg-surface-card border border-border-subtle shadow-xs flex items-center gap-2.5 sm:gap-3.5">
    <div
      className={`w-9 h-9 sm:w-12 sm:h-12 rounded-xl shrink-0 flex items-center justify-center ${TONE[tone].icon} ${TONE[tone].text}`}
      aria-hidden
    >
      <span className="material-symbols-outlined text-[1.25rem] sm:text-[1.625rem]">{icon}</span>
    </div>
    <div className="min-w-0">
      <div className="text-xs text-text-muted">{label}</div>
      <div className={`text-lg sm:text-2xl font-semibold ${TONE[tone].text}`}>{value}</div>
    </div>
  </div>
);
