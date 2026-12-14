/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 示範帳號共用密碼（建置時由 .env.local 或 GitHub secret 提供） */
  readonly VITE_DEMO_PASSWORD?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
