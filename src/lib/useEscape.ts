import { useEffect, useRef } from 'react';

type Close = () => void;

/** 目前打開的視窗，最後打開的排在最後面 */
const openLayers: { current: Close }[] = [];

const onKey = (e: KeyboardEvent) => {
  // 中文輸入法選字時按 Esc 是取消選字，不要把視窗關掉
  if (e.key === 'Escape' && !e.isComposing) openLayers[openLayers.length - 1]?.current();
};

/**
 * 按 Esc 關閉視窗。好幾個視窗疊在一起時（例如自動排課 → 課程詳情 → 教室地圖），
 * 只會關掉最上面的那一個。
 * @param active 視窗元件一直掛著、只切換顯示時，傳入目前是否打開
 */
export const useEscape = (onClose: Close, active = true) => {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!active) return;
    if (openLayers.length === 0) window.addEventListener('keydown', onKey);
    openLayers.push(latest);
    return () => {
      openLayers.splice(openLayers.indexOf(latest), 1);
      if (openLayers.length === 0) window.removeEventListener('keydown', onKey);
    };
  }, [active]);
};
