import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

/**
 * 安全標頭只寫在 serve.json 一個地方：
 * - Docker（serve）與 npm run preview 直接送出這些 HTTP 標頭
 * - GitHub Pages 不能自訂標頭，打包時把 CSP 寫成 <meta>（meta 不支援 frame-ancestors，所以拿掉）
 */
type HeaderRule = {headers: {key: string; value: string}[]};
const securityHeaders: Record<string, string> = Object.fromEntries(
  (JSON.parse(fs.readFileSync(path.resolve('serve.json'), 'utf8')).headers as HeaderRule[])
    .flatMap(rule => rule.headers)
    .map(h => [h.key, h.value]),
);
const metaCsp = securityHeaders['Content-Security-Policy']
  .split(';')
  .map(d => d.trim())
  .filter(d => d && !d.startsWith('frame-ancestors'))
  .join('; ');

const cspMeta = (): Plugin => ({
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: () => [
    {tag: 'meta', attrs: {'http-equiv': 'Content-Security-Policy', content: metaCsp}, injectTo: 'head-prepend'},
    {tag: 'meta', attrs: {name: 'referrer', content: 'strict-origin-when-cross-origin'}, injectTo: 'head-prepend'},
  ],
});

export default defineConfig(() => {
  return {
    // 用相對路徑，網站放在 GitHub Pages 的子路徑（/Ntunhs/）也能正常載入
    base: './',
    plugins: [react(), tailwindcss(), cspMeta()],
    resolve: {
      alias: {
        '@': path.resolve('.'),
      },
    },
    server: {
      // 0.0.0.0：同一個 Wi-Fi 的手機可用「電腦 IP:3000」開啟，方便現場展示 RWD
      host: '0.0.0.0',
      port: 3000,
      // 不開放跨來源請求、只接受 localhost 與 IP 位址的 Host，避免 DNS rebinding
      // （Vite 預設值；如需用其他網域名稱開啟，再把網域加到 allowedHosts）
    },
    preview: {
      // npm run preview 與正式部署送出相同的安全標頭
      headers: securityHeaders,
    },
  };
});
