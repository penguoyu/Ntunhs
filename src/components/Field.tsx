import React from 'react';

/** 表單欄位：標題和輸入框包在同一個 label 裡，點標題或使用報讀軟體時才對得上 */
export const Field: React.FC<{
  label: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ label, hint, className = '', children }) => (
  <label className={`block ${className}`}>
    <span className="block text-xs font-medium text-on-surface mb-1">{label}</span>
    {children}
    {hint && <span className="block text-[0.6875rem] text-text-muted mt-1 leading-snug">{hint}</span>}
  </label>
);
