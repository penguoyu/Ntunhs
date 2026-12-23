import React from 'react';
import { Monitor, Moon, Sun, X } from 'lucide-react';
import { DisplayPrefs, FONT_SCALE_PERCENT, FontScale, ThemeMode } from '../lib/display';
import { useEscape } from '../lib/useEscape';

interface Props {
  prefs: DisplayPrefs;
  onChange: (prefs: DisplayPrefs) => void;
  onClose: () => void;
}

const THEMES: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
  { value: 'light', label: '淺色', icon: <Sun size={18} /> },
  { value: 'dark', label: '深色', icon: <Moon size={18} /> },
  { value: 'system', label: '跟隨系統', icon: <Monitor size={18} /> },
];

const SCALES: { value: FontScale; label: string }[] = [
  { value: 'md', label: '標準' },
  { value: 'lg', label: '大' },
  { value: 'xl', label: '特大' },
];

/** 顯示設定：深色模式與字級放大（NFR 易用性／無障礙） */
export const DisplaySettingsModal: React.FC<Props> = ({ prefs, onChange, onClose }) => {
  useEscape(onClose);
  const option = (active: boolean) =>
    `flex-1 py-3 rounded-xl border text-sm font-medium flex flex-col items-center gap-1 transition-colors ${
      active
        ? 'border-primary bg-primary/10 text-primary'
        : 'border-border-subtle text-text-secondary hover:bg-surface-container-low'
    }`;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="顯示設定">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-sm rounded-2xl bg-surface-card shadow-2xl p-5 sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 p-1.5 rounded-lg text-text-muted hover:bg-surface-container-low"
          aria-label="關閉"
        >
          <X size={18} />
        </button>
        <h2 className="text-lg font-semibold text-on-surface">顯示設定</h2>
        <p className="mt-1 text-xs text-text-muted">設定會保存在這台裝置上。</p>

        <p className="mt-5 text-sm font-semibold text-on-surface">主題</p>
        <div className="mt-2 flex gap-2" role="radiogroup" aria-label="主題">
          {THEMES.map(t => (
            <button
              key={t.value}
              type="button"
              role="radio"
              aria-checked={prefs.theme === t.value}
              onClick={() => onChange({ ...prefs, theme: t.value })}
              className={option(prefs.theme === t.value)}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>

        <p className="mt-5 text-sm font-semibold text-on-surface">字級</p>
        <div className="mt-2 flex gap-2" role="radiogroup" aria-label="字級">
          {SCALES.map(s => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={prefs.scale === s.value}
              onClick={() => onChange({ ...prefs, scale: s.value })}
              className={option(prefs.scale === s.value)}
            >
              <span style={{ fontSize: `${FONT_SCALE_PERCENT[s.value] / 100}em` }} className="font-semibold leading-none">
                字
              </span>
              {s.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-[0.6875rem] text-text-muted">字級會放大介面文字、按鈕與課表格子，適合長輩或視力不佳的使用者。</p>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl bg-primary text-white text-sm font-semibold"
        >
          完成
        </button>
      </div>
    </div>
  );
};
