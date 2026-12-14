import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    // 用相對路徑，網站放在 GitHub Pages 的子路徑（/Ntunhs/）也能正常載入
    base: './',
    plugins: [react(), tailwindcss()],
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
  };
});
