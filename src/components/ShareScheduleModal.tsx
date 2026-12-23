import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, Share2, X } from 'lucide-react';
import { Course, ShowToast } from '../types';
import { buildShareUrl } from '../lib/shareSchedule';
import { useEscape } from '../lib/useEscape';

interface Props {
  defaultName: string;
  scheduleCourses: Course[];
  cartCourses: Course[];
  onClose: () => void;
  showToast: ShowToast;
}

/** 分享我的課表：產生連結與 QR code，同學打開就能看到課表 */
export const ShareScheduleModal: React.FC<Props> = ({ defaultName, scheduleCourses, cartCourses, onClose, showToast }) => {
  useEscape(onClose);
  const [name, setName] = useState(defaultName);
  const [includeCart, setIncludeCart] = useState(cartCourses.length > 0 && scheduleCourses.length === 0);
  const [qr, setQr] = useState('');

  const url = useMemo(
    () =>
      buildShareUrl({
        name,
        scheduleIds: scheduleCourses.map(c => c.id),
        cartIds: includeCart ? cartCourses.map(c => c.id) : [],
      }),
    [name, includeCart, scheduleCourses, cartCourses]
  );
  const count = scheduleCourses.length + (includeCart ? cartCourses.length : 0);
  const isLocal = ['localhost', '127.0.0.1'].includes(window.location.hostname);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { margin: 1, width: 360, errorCorrectionLevel: 'M' })
      .then(data => alive && setQr(data))
      .catch(() => alive && setQr(''));
    return () => {
      alive = false;
    };
  }, [url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showToast('已複製分享連結');
    } catch {
      showToast('無法自動複製，請手動選取連結複製', 'error');
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title: '我的 115-1 課表', text: `${name || '同學'}的課表`, url });
    } catch {
      /* 使用者取消分享 */
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="分享課表">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-2xl bg-surface-card shadow-2xl p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 p-1.5 rounded-lg text-text-muted hover:bg-surface-container-low"
          aria-label="關閉"
        >
          <X size={18} />
        </button>
        <h2 className="text-lg font-semibold text-on-surface flex items-center gap-2">
          <Share2 size={18} className="text-primary" />
          分享課表
        </h2>
        <p className="mt-1 text-xs text-text-muted">同學掃描 QR code 或打開連結，就能看到你的課表，並把想一起修的課加進自己的預選。</p>

        <label className="block mt-4 text-xs font-medium text-text-secondary">
          顯示名稱（可留空）
          <input
            value={name}
            maxLength={20}
            onChange={e => setName(e.target.value)}
            placeholder="例如：國瑜"
            className="mt-1 w-full px-3 py-2 rounded-xl border border-border-subtle bg-surface-bg text-sm text-on-surface"
          />
        </label>

        <label className="mt-3 flex items-center gap-2 text-sm text-on-surface">
          <input
            type="checkbox"
            checked={includeCart}
            onChange={e => setIncludeCart(e.target.checked)}
            disabled={cartCourses.length === 0}
            className="w-4 h-4 accent-primary"
          />
          一起分享預選中的課（{cartCourses.length} 門）
        </label>
        <p className="mt-1 text-[0.6875rem] text-text-muted">
          共分享 {count} 門課。連結只包含課程代碼與顯示名稱，不含學號等個人資料。
        </p>

        <div className="mt-4 flex flex-col items-center">
          {count === 0 ? (
            <p className="py-10 text-sm text-text-muted">課表目前是空的，先加入課程再分享</p>
          ) : qr ? (
            <img src={qr} alt="分享課表的 QR code" className="w-48 h-48 rounded-xl border border-border-subtle bg-white p-2" />
          ) : (
            <div className="w-48 h-48 rounded-xl bg-surface-container-low animate-pulse" />
          )}
          {isLocal && count > 0 && (
            <p className="mt-2 text-[0.6875rem] text-amber-800 text-center">
              目前是本機網址（localhost），手機掃描打不開；請改用線上版網站分享
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2">
          <input
            readOnly
            value={url}
            onFocus={e => e.currentTarget.select()}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-border-subtle bg-surface-container-low text-[0.6875rem] text-text-secondary font-mono"
            aria-label="分享連結"
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={copy}
            disabled={count === 0}
            className="py-2.5 rounded-xl bg-primary text-white text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40"
          >
            <Copy size={15} />
            複製連結
          </button>
          {typeof navigator.share === 'function' ? (
            <button
              type="button"
              onClick={nativeShare}
              disabled={count === 0}
              className="py-2.5 rounded-xl border border-border-strong text-sm font-semibold text-on-surface flex items-center justify-center gap-1.5 disabled:opacity-40"
            >
              <Share2 size={15} />
              傳送給同學
            </button>
          ) : (
            <a
              href={qr || undefined}
              download="我的課表_QRcode.png"
              aria-disabled={!qr || count === 0}
              className={`py-2.5 rounded-xl border border-border-strong text-sm font-semibold text-on-surface flex items-center justify-center gap-1.5 ${
                !qr || count === 0 ? 'opacity-40 pointer-events-none' : ''
              }`}
            >
              <Download size={15} />
              下載 QR code
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
