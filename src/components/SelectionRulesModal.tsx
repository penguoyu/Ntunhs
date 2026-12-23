import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import { CREDIT_LIMIT } from '../lib/schedule';
import { useEscape } from '../lib/useEscape';

const RULES: [title: string, text: string][] = [
  ['學分上限', `每學期最多 ${CREDIT_LIMIT} 學分，超過的課不會分發。`],
  ['衝堂與先修', '和已選上的課衝堂，或還沒修過先修科目，都不會分發。預選清單可以先放進來比較。'],
  ['志願分發', '依志願序逐一處理。登記人數超過名額時由電腦隨機抽籤，每個人機會相同，不看登記先後，也沒有加權。'],
  ['額滿候補', '有人退選時依候補順位遞補。輪到你時會再檢查一次衝堂、先修和學分，不符合就讓給下一位。'],
  ['退選', '退選後名額馬上釋出，想再選回來不一定有名額。'],
  ['模擬資料', '名額、登記人數、評價、平均分數和及格率是推估或模擬的數字。你送出的登記只存在這台裝置，不會傳到學校。'],
];

/** 頁尾「選課須知」：說明本站模擬採用的規則 */
export const SelectionRulesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  useEscape(onClose);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="selection-rules-title"
    >
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-surface-card shadow-2xl p-5 sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 p-1.5 rounded-lg text-text-muted hover:bg-surface-container-low"
          aria-label="關閉"
        >
          <X size={18} />
        </button>
        <h2 id="selection-rules-title" className="text-lg font-semibold text-on-surface">選課須知</h2>
        <p className="mt-1 text-xs text-text-muted">這是本站模擬採用的規則，正式規定以學校教務處公告為準。</p>
        <dl className="mt-4 space-y-3">
          {RULES.map(([title, text]) => (
            <div key={title}>
              <dt className="text-sm font-semibold text-on-surface">{title}</dt>
              <dd className="text-sm text-text-secondary leading-relaxed">{text}</dd>
            </div>
          ))}
        </dl>
        <a
          href="https://www.ntunhs.edu.tw/"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          前往學校官網 <ExternalLink size={14} />
        </a>
      </div>
    </div>
  );
};
