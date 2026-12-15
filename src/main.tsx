import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
// 字型與圖示打包在專案內，沒有網路也能正常顯示
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import './index.css';
import { applyDisplayPrefs, loadDisplayPrefs } from './lib/display';
import iconFontUrl from './assets/fonts/material-symbols-subset.woff2?url';

// 在畫面出現前先套用深色模式與字級，避免閃一下白底
applyDisplayPrefs(loadDisplayPrefs());

// 圖示字型：先預先下載；下載完成前 CSS 會把圖示名稱（英文字）藏起來，完成後才顯示
const preload = document.createElement('link');
preload.rel = 'preload';
preload.as = 'font';
preload.type = 'font/woff2';
preload.href = iconFontUrl;
preload.crossOrigin = 'anonymous';
document.head.appendChild(preload);
document.fonts
  ?.load('24px "Material Symbols Outlined"', 'home')
  .then(() => document.documentElement.classList.add('icons-ready'))
  .catch(() => {
    /* 字型載入失敗時維持隱藏，不顯示英文字 */
  });

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('找不到 #root 元素，請確認 index.html');

createRoot(rootEl).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
