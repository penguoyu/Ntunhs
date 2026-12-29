# 原始碼檢測與弱點掃描報告

- 專案：北護課程通 NTUNHS Course Master（第 5 組）
- 儲存庫：<https://github.com/penguoyu/Ntunhs>
- 檢測日期：2026-12-29 重新檢測（初次檢測 2026-12-14，之後 2026-12-21、2026-12-23、2026-12-24、2026-12-25 各重新檢測一次）
- 證明文件（含截圖）：[docs/第5組_原始碼檢測與弱點掃描證明.pdf](docs/第5組_原始碼檢測與弱點掃描證明.pdf)
- 結論：**無 Critical、High、Medium 風險 issue；原始碼中無硬編碼金鑰或憑證**

## 1. 結果總覽

| 工具 | 類型 | 修正前 | 修正後 |
|---|---|---|---|
| npm audit（npm 10.9） | 相依套件弱點（SCA） | 3 High、1 Moderate | **0** |
| Semgrep 1.189（483 條規則） | 原始碼與設定檔（SAST） | 1 ERROR、16 WARNING | **0** |
| GitHub CodeQL（security-extended） | 原始碼（SAST），JS/TS、Python、Actions | 4 High | **0** |
| OWASP ZAP 2.17.1（本機部署） | 網站弱點掃描（DAST） | 2 Medium、1 Low | **0**（僅 1 筆資訊類） |
| gitleaks 8.28（目前檔案） | 硬編碼金鑰 | 1 筆 | **0** |
| gitleaks 8.28（完整 git 歷史） | 硬編碼金鑰 | 1 筆 | **0**（1 筆已修正的歷史紀錄列入例外，見 3.2） |

嚴重度對照：Semgrep 的 ERROR = 高、WARNING = 中、INFO = 低；npm audit 的 moderate = 中。

## 2. 掃描方式

```bash
# 相依套件弱點
npm ci --legacy-peer-deps
npm audit

# 原始碼（規則取自 github.com/semgrep/semgrep-rules：
#   javascript、typescript、html、dockerfile、yaml/github-actions、generic/secrets）
semgrep scan --metrics=off --config <規則資料夾> --exclude node_modules --exclude dist .

# 網站弱點：先用 Docker 映像相同的設定在本機啟動，再掃 localhost
npm run build && npx serve@14.2.8 -s dist -l 3000 -c ../serve.json
mkdir -p scripts/zap-report   # 報告寫在計畫檔旁邊；資料夾要先建立，ZAP 不會自動建
# 計畫檔要給完整路徑，因為 zap.sh 會切換到自己的資料夾；DOM XSS 規則需要瀏覽器
zap.sh -cmd -config rules.domxss.browserid=chrome-headless -autorun "$PWD/scripts/zap-plan.yaml"

# 硬編碼金鑰：目前檔案與完整歷史
gitleaks dir . --redact
gitleaks git . --redact
```

GitHub 上的自動掃描，有中風險以上的問題就失敗：

- `.github/workflows/codeql.yml`：CodeQL security-extended 查詢組（每次 push、PR 與每週一）
- `.github/workflows/security-scan.yml`：npm audit、Semgrep、OWASP ZAP（只掃 CI 主機上的 localhost）、gitleaks（含完整歷史），另外也跑型別檢查、測試與打包（PR 與每週一）
- `.github/workflows/deploy-pages.yml`：`main` 更新時先執行上面兩個檢查，全部通過才部署到 GitHub Pages；沒過就停止，線上維持前一個版本
- `.github/dependabot.yml`：npm、GitHub Actions、Docker 每週安全更新

## 3. 發現的問題與修正

### 3.1 相依套件（npm audit）

| 套件 | 嚴重度 | 問題 | 修正 |
|---|---|---|---|
| vite 8.3.0 | High | launch-editor 指令注入、`server.fs` 繞過等（GHSA-9jrq-w75r-8gcw 等） | 升級到 8.4.2 |
| ws 8.x | High | pong 回應造成記憶體耗盡（GHSA-37g9-w4hg-h9qr） | 隨 Vite 升級更新 |
| body-parser（express 相依） | High | 壓縮請求尾端位元組造成 DoS（GHSA-27r3-jxmh-p828） | 移除沒有用到的 express |
| qs（express 相依） | Moderate | DoS（GHSA-6pq8-jhm2-2vcw） | 移除沒有用到的 express |

同時移除其他沒有用到的套件：`@google/genai`、`dotenv`、`tsx`、`esbuild`、`autoprefixer`、`@types/express`，相依套件由 199 個降為 118 個。

### 3.2 硬編碼金鑰與憑證

| 位置 | 問題 | 修正 |
|---|---|---|
| `src/lib/mockOAuth.ts` | 模擬 SSO 的 JWT（HS256）簽章金鑰寫死在程式中 | 改為每個瀏覽器第一次使用時以 `crypto.getRandomValues` 產生 256-bit 隨機金鑰 |
| `src/data/users.ts` | 示範帳號密碼的 SHA-256 雜湊寫在程式中（gitleaks `generic-api-key`） | 改由環境變數 `VITE_DEMO_PASSWORD` 在建置時提供；GitHub Pages 使用 repository secret `DEMO_PASSWORD` |
| `.env.example` | 留有 AI Studio 的 `GEMINI_API_KEY` 範例 | 移除（系統沒有使用 Gemini API） |

git 歷史：初版 commit `0fdf640` 仍含上述示範密碼雜湊。該密碼原本就公開顯示在登入畫面，屬示範資料而非真實憑證，目前程式已不使用寫死的值。為保留完整的團隊 commit 紀錄，不改寫 git 歷史，只在 `.gitleaksignore` 列出這一筆並註明原因。舊版的示範簽章金鑰已停用（現在每個瀏覽器各自隨機產生），留在歷史中也無法用來偽造新的權杖。

### 3.3 原始碼（CodeQL 完整掃描）

CodeQL 在 Pull Request 上只回報「這次改動到的程式碼」，所以 PR #16 顯示 0；合併後對 main 的完整掃描找到 4 個既有的 High，已全部修正：

| 規則 | 嚴重度 | 位置 | 修正 |
|---|---|---|---|
| `js/clear-text-storage-of-sensitive-data` | High ×3 | `src/App.tsx`（帳號資料存入 localStorage） | 密碼原本以未加鹽的 SHA-256 存放；改為 PBKDF2-SHA256、每個帳號 16 bytes 隨機鹽、210,000 次迭代，修改密碼的函式只回傳加鹽雜湊；比對改用固定時間比較。舊格式的雜湊仍可登入 |
| `js/insecure-randomness` | High | `src/components/AdminUserManagement.tsx`（新帳號的預設帳號名稱） | 帳號、課號與紀錄 ID 改用 `crypto.getRandomValues`（`src/lib/random.ts`），不再使用 `Math.random` |

為避免再發生，CodeQL 改為「所有分支的 push 都做完整掃描」，且有中風險以上就讓檢查失敗並標出檔案與行號。

### 3.4 原始碼與設定檔（Semgrep）

| 規則 | 嚴重度 | 位置 | 修正 |
|---|---|---|---|
| `dockerfile.security.missing-user` | ERROR | Dockerfile | 執行階段改用非 root 的 `node` 帳號 |
| `html-in-template-string`、`unknown-value-with-script-tag` | WARNING ×11 | `GraduationAudit.tsx` 學分核算單 | 不再用 `document.write` 拼接 HTML，改以 DOM API 與 `textContent` 寫入，移除內嵌 `<script>` 與 `onclick` |
| `github-actions-mutable-action-tag` | WARNING ×4 | `deploy-pages.yml` | 所有 Actions 改釘 commit SHA，並設定 `persist-credentials: false` |
| `dockerfile-source-not-pinned` | INFO ×2 | Dockerfile | 基底映像釘選 digest |

另外修正 `vite.config.ts` 開發伺服器的 `cors: true` 與 `allowedHosts: true`（會關閉 Vite 的 DNS rebinding 防護），改回 Vite 預設值。

說明：`typescript/react/portability/i18next`（介面文字未國際化）屬多語系建議而非資安規則，未納入掃描。

### 3.5 2026-12-21 重新檢測（Semgrep）

12/14 之後合併了 PR #30～#34。在 main（8d41db2）以相同規則重新掃描，找到 2 個新問題並修正：

| 規則 | 嚴重度 | 位置 | 修正 |
|---|---|---|---|
| `javascript.lang.security.audit.unsafe-dynamic-method` | WARNING | `src/data/pastCourses.ts` | 載入函式改放進 `Map`，先檢查學期代碼是 4 位數字，`__proto__` 等字串不會碰到物件原型；新增單元測試 |
| `javascript.lang.security.audit.unsafe-formatstring` | INFO | `src/lib/storage.ts` | `console.warn` 改用固定格式字串 |

原因是 CI 原本沒有跑 Semgrep。現在 `security-scan.yml` 會用同一套規則（semgrep-rules `42b26ef`）掃描，WARNING 以上即失敗。

### 3.6 網站弱點掃描（OWASP ZAP）

掃描對象是本機部署環境：`npm run build` 後用 Docker 映像相同的 `serve -s dist -c ../serve.json` 在 localhost:3000 啟動，計畫檔為 [`scripts/zap-plan.yaml`](scripts/zap-plan.yaml)（spider＋被動掃描＋主動掃描）。不對 GitHub Pages 做主動掃描，因為那是 GitHub 的主機。

| ZAP 規則 | 風險 | 修正 |
|---|---|---|
| 10038 Content Security Policy (CSP) Header Not Set | Medium | 加上 CSP：只允許同網域資源，不允許 inline script／style；學分核算單的 inline `<style>` 改為打包後的 CSS 檔 |
| 10020 Missing Anti-clickjacking Header | Medium | `X-Frame-Options: DENY`、CSP `frame-ancestors 'none'` |
| 10021 X-Content-Type-Options Header Missing | Low | `X-Content-Type-Options: nosniff` |

另加上 Referrer-Policy、Permissions-Policy、Cross-Origin-Opener-Policy；CI 上較新版 ZAP 規則提出的 2 項 Low（Cross-Origin-Resource-Policy、Cross-Origin-Embedder-Policy）也一併補上。標頭統一寫在 [`serve.json`](serve.json)，Docker 與 `npm run preview` 共用；CI 的 `security-scan.yml` 每次都會在 runner 的 localhost 跑 ZAP baseline，中風險以上即失敗。

GitHub Pages 不能自訂標頭，打包時把 CSP 寫進 `index.html` 的 `<meta>`。`<meta>` 無法設定 `frame-ancestors`、也不能送出 `X-Frame-Options`，所以直接掃 GitHub Pages 網址仍會看到兩項中風險（Anti-clickjacking、CSP 缺 frame-ancestors），這是平台限制；正式上線應使用 Docker 映像或能自訂標頭的主機。

### 3.7 2026-12-23 重新檢測

12/21 之後合併了 PR #36～#40（系所與學程、一鍵自動排課、README）。main（646a62e）以相同的 483 條規則重新掃描為 0 筆。

ZAP 在本機部署環境重新掃描為 High 0、Medium 0、Low 0。這次的主動掃描多跑了 DOM XSS 規則（40026，以 headless Chromium 執行）：它會逐一點擊頁面上的元件，跑滿計畫設定的 15 分鐘上限，沒有發現；原始碼端的 DOM XSS 另由 CodeQL 檢查，同樣為 0。

同一天修改總檢查找到的問題時，新寫的程式在合併前掃到 15 筆，已修正後才送出：

| 規則 | 嚴重度 | 位置 | 修正 |
|---|---|---|---|
| `javascript.lang.security.audit.detect-non-literal-regexp` | WARNING | `src/__tests__/App.test.tsx`（測試程式） | 改用寫死的正規表示式 |
| `typescript.react.best-practice.react-props-spreading` | INFO ×14 | `src/components/CourseFormModal.tsx` | 表單欄位改為逐一指定 `value` 與 `onChange` |

人工檢視另外調整兩處（掃描工具沒有回報）：

- 登入失敗時，帳號不存在與密碼錯誤改用同一句訊息，避免用錯誤訊息試出哪些帳號存在；停權訊息只在密碼正確後才顯示。
- 部署流程改成等本文件列出的掃描與測試都通過才發布，之前掃描與部署是各自執行。

### 3.8 2026-12-24 重新檢測

12/23 之後合併了三個改到程式的 PR：#42 修正電腦上「手機版」預覽框的版面，#43 把教室地圖改成新版樣式，#45 調整學思樓、教學大樓、親仁樓之間的步行路線。PR #43 合併後以相同的工具與規則掃描 main（ffb9c5b），中、高風險為 0，另有 2 筆低風險，已在 PR #45 修正：

| 規則 | 嚴重度 | 位置 | 修正 |
|---|---|---|---|
| `typescript.react.best-practice.react-props-spreading` | INFO ×2 | `src/components/CampusMapSvg.tsx` | 大樓圖形的 `fill`、`stroke`、`strokeWidth` 改為逐一指定，畫面不變 |

PR #45 合併後的 main（b2f0278）重新掃描為 0 筆。ZAP 同樣加上 DOM XSS 規則，跑滿計畫設定的 15 分鐘上限，沒有發現。

另外更正第 2 節的 ZAP 指令：原本用相對路徑指定計畫檔，照做會找不到檔案。

### 3.9 2026-12-25 重新檢測

12/24 的檢測之後，儲存庫只更新了檢測文件，網站程式、套件與設定檔都沒有改動。繳交前在最新的 main（f2d58bf）以相同的工具與規則把全部檢測重新執行一次，結果與前一次相同，沒有新的發現。ZAP 同樣加上 DOM XSS 規則，跑滿計畫設定的 15 分鐘上限，沒有發現。

### 3.10 2026-12-29 重新檢測

12/25 的檢測之後，儲存庫只更新了檢測文件，網站程式、套件與設定檔都沒有改動。繳交前在最新的 main（315a059）以相同的工具與規則把全部檢測重新執行一次，結果與前一次相同，沒有新的發現，結果見第 4 節。ZAP 同樣加上 DOM XSS 規則，跑滿計畫設定的 15 分鐘上限，沒有發現。

## 4. 修正後的掃描紀錄

```text
$ npm audit
found 0 vulnerabilities

$ semgrep scan --metrics=off --config <規則> --exclude node_modules --exclude dist .
Ran 483 rules on 134 files: 0 findings.

$ zap.sh -cmd -config rules.domxss.browserid=chrome-headless -autorun "$PWD/scripts/zap-plan.yaml"   # 目標 http://localhost:3000/
High 0、Medium 0、Low 0、Informational 1（Modern Web Application）

$ gitleaks dir . --redact
INF no leaks found

$ gitleaks git . --redact
INF 93 commits scanned.
INF no leaks found
```

GitHub Actions：CodeQL 完整掃描（javascript-typescript、python、actions）critical=0、high=0、medium=0、low=0；型別檢查、測試與建置、npm audit、Semgrep、OWASP ZAP、gitleaks 全部通過。

## 5. 仍需注意的設計限制

本系統是純前端的課堂模擬，以下不是掃描工具的 issue，但正式上線前必須改成後端處理：

- 登入、角色權限與密碼驗證都在瀏覽器端執行，使用者可修改自己瀏覽器中的 localStorage。
- 模擬 SSO 的授權伺服器與簽章金鑰都在瀏覽器中，只用於展示 OAuth 2.0 + PKCE + JWT 流程。
- 示範密碼會被打包進網站並顯示在登入畫面，僅供展示，不可用於任何真實帳號。
