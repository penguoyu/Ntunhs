# 北護課程通 NTUNHS Course Master

第 5 組期末專題：國立臺北護理健康大學「課程查詢與智慧選課系統」的模擬網站，**不是學校的官方網站**。

- 線上展示：<https://penguoyu.github.io/Ntunhs/>
- 技術：React 19、TypeScript 7、Vite 8、Tailwind CSS 4（純前端，資料存在瀏覽器 localStorage）
- 部署：GitHub Actions 先跑完測試與掃描，全部通過才打包發布到 GitHub Pages
- 資安：CodeQL、Semgrep、npm audit、OWASP ZAP、gitleaks、Dependabot 自動掃描，網站送出 CSP 等安全標頭，結果見 [SECURITY_AUDIT.md](SECURITY_AUDIT.md)

> 登入、權限與選課分發都在瀏覽器裡模擬，選課結果不會傳到學校。課程清單來自學校公開的全校修課資料表；評價、名額、登記人數等欄位是推估或模擬的數字，畫面上都有標示。

## 目錄

- [系統架構圖](#系統架構圖)
- [系統分析與設計文件](#系統分析與設計文件)（使用案例圖、DFD、ERD、API 規格書）
- [主要功能](#主要功能)
- [專案結構](#專案結構)
- [部署說明](#部署說明)
- [示範帳號](#示範帳號)
- [環境變數](#環境變數)
- [資安檢測](#資安檢測)
- [團隊分工](#團隊分工)
- [課程資料來源與更新方式](#課程資料來源與更新方式)

## 系統架構圖

### 執行架構

![系統架構圖](docs/系統分析/系統架構圖.png)

整個系統在使用者的瀏覽器裡執行，目前不需要後端伺服器。圖中虛線是規劃中的後端與學校系統，原型用模擬資料代替。

| 層 | 位置 | 負責內容 |
|---|---|---|
| 介面層 | `src/App.tsx`、`src/components` | 畫面與操作：選課、自動排課、課程詳情、畢業審查、教室地圖、登入與帳號、管理端 |
| 邏輯層 | `src/lib` | 規則與計算：搜尋、衝堂與先修、志願分發、自動排課、候補遞補、畢業審查、步行路線、匯入檢查、模擬 OAuth |
| 資料層 | `src/data`、`src/lib/storage.ts` | 課程與歷年開課紀錄（JSON）、示範帳號與畢業門檻；使用者的課表、志願、候補、收藏與通知存在 localStorage |

### 開發、資安檢測與部署流程

```mermaid
flowchart LR
    XLS["學校全校修課資料表<br/>110-115 學年 .xls"] -->|scripts/convert_courses.py| JSON["src/data/generated/*.json"]
    JSON --> Repo["GitHub 儲存庫"]
    Dev["本機開發<br/>npm run dev"] -->|Pull Request| Repo
    Dependabot["Dependabot<br/>每週檢查套件更新"] -->|自動開 PR| Repo
    Repo -->|"PR、main 更新、每週一"| Checks

    subgraph Checks["GitHub Actions 檢查"]
        direction TB
        Test["型別檢查、oxlint、<br/>單元測試、打包"]
        Sast["CodeQL、Semgrep<br/>原始碼掃描（SAST）"]
        Sca["npm audit<br/>套件弱點（SCA）"]
        Dast["OWASP ZAP<br/>網站弱點掃描（DAST，本機部署）"]
        Leaks["gitleaks<br/>金鑰外洩（含完整歷史）"]
    end

    Checks -->|"main：全部通過"| Build["npm run build<br/>帶入 secret DEMO_PASSWORD"]
    Checks -->|"有一項沒過"| Stop["不部署，<br/>線上維持前一版"]
    Build --> Pages["GitHub Pages<br/>penguoyu.github.io/Ntunhs"]
```

## 系統分析與設計文件

| 文件 | 檔案 | 說明 |
|---|---|---|
| 使用案例圖 | [使用案例圖.png](docs/系統分析/使用案例圖.png) | UC-01～UC-06、7 個參與者，標示 include 與 extend |
| 系統架構圖 | [系統架構圖.png](docs/系統分析/系統架構圖.png) | 前端三層、規劃的後端、外部系統、檢測與部署流程 |
| DFD 環境圖 | [DFD_環境圖.png](docs/系統分析/DFD_環境圖.png) | 系統與 6 個外部實體之間的 28 條資料流（Gane & Sarson 符號） |
| DFD 0 階圖 | [DFD_0階圖.png](docs/系統分析/DFD_0階圖.png) | 8 個處理程序、6 個資料儲存，與環境圖平衡 |
| ERD | [ERD.png](docs/系統分析/ERD.png) | 18 個實體、21 條關係（鴨掌符號），主鍵、外鍵與型態 |
| 資料字典 | [資料字典.md](docs/系統分析/資料字典.md) | 97 個欄位的型態、鍵、可空值與說明 |
| API 規格書 | [API規格書.md](docs/api/API規格書.md)、[openapi.yaml](docs/api/openapi.yaml) | OpenAPI 3.0，43 支 API，標示對應的需求與原型程式 |

各張圖的說明、設計重點與需求追溯表見 [docs/系統分析/README.md](docs/系統分析/README.md)。

## 主要功能

### 學生端

**查課與選課**（查詢、課表、預選清單在同一個畫面）

- **關鍵字搜尋**：比對課名、英文課名、課號、教師、教室與標籤，可以用空白分成多個詞（每個詞都要符合）。預設只列本系的課，其他系所也有符合的課時會提示還有幾門，可以一鍵改查全部系所（`src/lib/courseSearch.ts`）。
- **篩選**：學年度與學期、開課系所、學制、年級、修別、星期、時段、有餘額、不衝堂、符合先修、全英語授課、收藏。110～114 學年度的課僅供查詢，不能預選。
- **課表預覽與衝堂檢查**：滑過課程即在課表上預覽時段；衝堂的課直接用紅字列出和哪一門課衝堂。
- **先修檢核**：依學生已及格科目（`passedCourses`）與課程先修條件（`requires`）即時計算（`src/lib/schedule.ts`）。
- **志願序與分發（模擬）**：預選清單可拖曳或用上下按鈕調整志願序，並即時計算學分（已選上＋預選／25 學分）。按「送出登記並分發（模擬）」依志願序處理：衝堂、額滿、未符先修或超過學分上限的課不分發；登記人數超過餘額時依北護規則電腦隨機分發，不分等級、不加權（`allocate`）。訪客需要先登入，已經預選的課會帶進登入後的帳號。
- **一鍵自動排課**：以已選上的課為底，先排入想修的課（衝堂時自動改排同名的其他班），再依畢業審查還缺的學分補空堂，一次列出「補畢業缺額」「少跑學校」「容易選上」幾種不衝堂的課表。可設定不排課的星期、不要早八、不排晚上、是否排外系選修與學分上限；排不進去的課會說明原因。選好後套用到預選清單，並可還原。候選課會檢查先修、名額與課表備註的修課限制，不含實習與需書面加選的課（`src/lib/autoSchedule.ts`，結果沒有亂數）。
- **額滿候補與自動遞補（FR-07，模擬）**：額滿課程的按鈕變成「候補」，候補清單顯示順位；按「模擬有同學退選」會釋出名額，輪到候補第 1 位時自動檢查衝堂、學分上限與先修，通過就直接加入課表，不通過則讓給下一位（`src/lib/waitlist.ts`）。示範用：`src/data/courses.ts` 把兩門資管系課程設為額滿。
- **最近搜尋紀錄一鍵還原**：搜尋框右側的時鐘按鈕列出最近 5 組「關鍵字＋篩選條件」，按「還原」即套用全部條件。紀錄存在本機，每位使用者各自一份（`src/components/RecentSearches.tsx`）。
- **分享課表（連結與 QR code）**：可選擇是否包含預選中的課。同學打開連結會看到課表與課程清單，並標出「你已選上」「與你的某課衝堂」「你這個時段有空」，有空的課可一鍵加入自己的預選。課程代碼放在網址 `#share=…`，不需要後端，也不含學號（`src/lib/shareSchedule.ts`）。
- **選課階段**：頁首顯示初選登記、公告、加退選等階段，日期設定於 `src/data/semester.ts`。

**課程資訊**

- **課程詳情**：上課時段、先修條件、歷年開課紀錄（110～114 學年度的實際修課人數），以及標示「模擬」的評價與修課心得。
- **每週上課進度（模擬）**：仿學校教學大綱格式的 18 週週次表。學校公開資料沒有週次，進度依課程簡介列出的單元自動排定，日期以 115/09/07 開學推算（`src/lib/weeklyPlan.ts`）。
- **教室位置地圖與步行時間（FR-08）**：點教室代碼開啟依學校「校本部地圖」（2024.10.15）描繪的平面圖，標出 14 棟建築、校門與前後堂課的步行路線，並判斷下課時間是否來得及；右側面板的「換教室步行檢查」列出很趕或會遲到的連堂。教室代碼對應：B＝親仁樓、G＝教學大樓、S＝科技大樓、L＝圖書館、F＝學思樓、I＝樂育樓、C＝城區部文教大樓（不在校本部）。步道與距離為估算（`src/lib/campus.ts`），正式版應改接校園 GIS API。「在 Google 地圖開啟」可以直接導航到該棟大樓，不需要 API 金鑰。

**畢業審查與個人帳號**

- **畢業審查（FR-04）**：依已修學分與目前課表計算共同必修、專業必修、專業選修與通識的缺額，課表加退選後馬上更新；「查看可補足通識缺額的課程」會帶著篩選條件回到選課頁，「下載學分核算單（PDF）」開啟可列印的頁面。
- **SDGs 永續發展指標**：課程標示對應的聯合國 SDGs，畢業審查統計已涵蓋幾項。學校資料沒有 SDGs 欄位，依課名與摘要自動對應，畫面標示「模擬」（`src/lib/sdgs.ts`）。
- **帳號中心**：基本資料、學籍與選課權益、修改密碼，以及所屬學程的學分進度。學程名稱用學校實際開設的（例如資管系「人工智慧應用學程」、生諮系「殯葬學程」），資料來源見 `src/data/programs.ts`。
- **通知中心**：登記分發、加入候補、候補順位更新、遞補成功或失敗、退選時都會產生通知，每位學生各自保存在本裝置，最多 20 則。
- **深色模式與字級放大**：淺色、深色、跟隨系統，字級可選標準、大（112.5%）、特大（125%），課表格子會跟著放大（`src/lib/display.ts`）。

### 管理端

- **開課維護**：新增、編輯、刪除開課班級，包含名額、時段、教室、授課教師與先修（擋修）科目。教室代碼會顯示對應的大樓與樓層；一週上多次的課可在「其他時段」填「四 1-2 F301；五 3-4 F302」。
- **匯入課查**：上傳或貼上 CSV（第一列為欄位名稱）或 JSON，先檢查整份檔案並列出新增、更新與沒有變動的門數。有任何一筆缺欄位或格式錯誤，就列出「匯入失敗明細表」（位置、課程代碼、原因），整份檔案都不寫入（`src/lib/courseImport.ts`）。「匯出 CSV」的檔案可以用 Excel 修改後再匯入。
- **帳號管理**：新增、編輯、停用、刪除帳號，設定學生或課程管理者角色；重設密碼會產生一組只顯示一次的臨時密碼。
- **選課監控**：各學院開課規模與滿額率、額滿課程數、滿額率最高的 8 門課，數字都由目前的課程資料計算。

---

## 專案結構

```text
.
├── .github/
│   ├── workflows/
│   │   ├── deploy-pages.yml    # main 更新時先跑下面兩個檢查，全部通過才部署
│   │   ├── security-scan.yml   # 型別檢查、測試、打包、npm audit、Semgrep、ZAP、gitleaks
│   │   └── codeql.yml          # CodeQL 原始碼安全掃描
│   └── dependabot.yml          # 每週檢查套件與 Actions 的安全更新
├── scripts/
│   ├── convert_courses.py      # 學校 .xls 轉成 JSON
│   ├── subset_icons.py         # 把圖示字型縮成只含用到的圖示
│   ├── diagrams/               # 產生使用案例圖、架構圖、DFD、ERD 與資料字典
│   ├── api_table.py            # 依 openapi.yaml 更新 API 規格書的端點表
│   └── zap-plan.yaml           # OWASP ZAP 的掃描計畫（只掃本機）
├── src/
│   ├── components/             # 介面層：畫面元件（選課、詳情、地圖、登入、管理端…）
│   │   └── ErrorBoundary.tsx   # 全站錯誤邊界，畫面出錯時顯示復原選項
│   ├── lib/                    # 邏輯層：衝堂、分發、自動排課、候補、審查、匯入檢查、SSO 模擬…
│   │   ├── storage.ts          # 本機儲存存取層（所有 localStorage 讀寫都經過這裡）
│   │   └── __tests__/          # 邏輯層的單元測試（Vitest）
│   ├── data/                   # 課程資料、系所與學程、示範帳號、學期設定
│   ├── __tests__/              # 整個網站的操作流程測試（Vitest + jsdom）
│   ├── App.tsx                 # 主畫面與狀態管理
│   └── main.tsx                # 程式進入點
├── docs/
│   ├── 系統分析/               # 使用案例圖、系統架構圖、DFD、ERD、資料字典
│   └── api/                    # API 規格書（OpenAPI 3.0）
├── .env.example                # 環境變數範例（不含真實值）
├── .oxlintrc.json              # 程式碼檢查規則
├── Dockerfile                  # 選用：以容器執行
├── SECURITY_AUDIT.md           # 資安檢測報告
├── serve.json                  # CSP 等安全標頭（Docker、npm run preview 與打包時共用）
└── vite.config.ts
```

## 部署說明

### 1. 本機開發

需要 [Node.js](https://nodejs.org/) 22 或 24 LTS（請安裝最新的小版本）與 Git。

```bash
# 下載專案
git clone https://github.com/penguoyu/Ntunhs.git
cd Ntunhs

# 安裝套件（本專案需要加 --legacy-peer-deps）
npm ci --legacy-peer-deps

# 設定示範帳號密碼（選用，不設定也能用「快速角色體驗」登入）
cp .env.example .env.local      # Windows PowerShell：copy .env.example .env.local
# 用記事本打開 .env.local，在 VITE_DEMO_PASSWORD= 後面填入組內約定的示範密碼

# 啟動開發伺服器
npm run dev
```

打開瀏覽器到 <http://localhost:3000>。同一個 Wi-Fi 的手機可以用「電腦 IP:3000」開啟，測試手機版畫面。

其他指令：

| 指令 | 用途 |
|---|---|
| `npm run typecheck` | TypeScript 型別檢查 |
| `npm run lint` | 程式碼檢查（oxlint：TypeScript、React Hooks 規則） |
| `npm test` | 95 個自動測試（Vitest）：搜尋、衝堂、先修、分發、自動排課、候補、畢審、學程、匯入匯出、教室路線、儲存層、OAuth，以及登入、預選、匯入等操作流程 |
| `npm run build` | 打包到 `dist/` |
| `npm run preview` | 在本機預覽打包後的網站 |
| `npm audit` | 檢查套件弱點 |

### 2. 部署到 GitHub Pages（目前使用的方式）

已設定好自動部署，流程如下：

1. 第一次設定（已完成）：儲存庫 **Settings → Pages → Source** 選 **GitHub Actions**。
2. 設定示範密碼：**Settings → Secrets and variables → Actions → New repository secret**，名稱填 `DEMO_PASSWORD`，值填示範密碼。沒設定時網站照常運作，只是示範帳號不能用密碼登入（「快速角色體驗」仍可用）。
3. 之後每次有程式合併進 `main`，`.github/workflows/deploy-pages.yml` 會先跑型別檢查、測試、CodeQL、Semgrep、npm audit、OWASP ZAP 與 gitleaks。全部通過才打包發布，約 5 分鐘後更新 <https://penguoyu.github.io/Ntunhs/>；有任何一項沒過就不部署，線上維持前一個版本。
4. 部署進度可在儲存庫的 **Actions** 分頁查看；想手動重新部署，選「檢查並部署到 GitHub Pages」→ **Run workflow**。

`vite.config.ts` 的 `base: './'` 讓網站放在 `/Ntunhs/` 子路徑也能正確載入。

### 3. 用 Docker 執行（選用）

```bash
docker build --build-arg VITE_DEMO_PASSWORD=你的示範密碼 -t ntunhs-course-master .
docker run -p 3000:3000 ntunhs-course-master
```

容器以非 root 帳號執行，只提供打包好的靜態檔案。

## 示範帳號

登入視窗的「快速角色體驗」可以直接選帳號登入，不需要密碼。用「帳號密碼登入」或「SSO 登入」時，密碼為部署時設定的 `DEMO_PASSWORD`（登入畫面會顯示）。

| 帳號 | 姓名 | 身分 |
|---|---|---|
| `11124026` | 彭國瑜 | 資管系學生（預設登入、候補示範） |
| `11112045` | 林季蓁 | 護理系學生 |
| `11135012` | 葛欣妤 | 生死系學生 |
| `11141088` | 吳晉全 | 健管系學生 |
| `admin` | 劉姿妤 組長 | 教務處課務組（管理者） |
| `admin_it` | 張家恩 專員 | 資訊科技中心（管理者） |

- 示範帳號的人名使用第 5 組組員；學號為虛構。自行註冊的帳號一律為學生身分。
- 修改 `src/data` 預設資料後，請同步更新 `src/App.tsx` 的 `DATA_VERSION`，瀏覽器中的舊快取才會被清除。

## 環境變數

| 變數 | 必填 | 用途 | 設定位置 |
|---|---|---|---|
| `VITE_DEMO_PASSWORD` | 否 | 示範帳號共用密碼 | 本機：`.env.local`；GitHub Pages：secret `DEMO_PASSWORD`；Docker：`--build-arg` |

- 原始碼中沒有任何寫死的金鑰或密碼。`.env*`（`.env.example` 除外）已列入 `.gitignore`，不會被上傳。
- 模擬 SSO 的 JWT 簽章金鑰在每個瀏覽器第一次使用時以 `crypto.getRandomValues` 隨機產生，不在原始碼中。
- 本系統不呼叫任何需要 API 金鑰的外部服務（Google 地圖只開啟一般網址）。

## 資安檢測

| 工具 | 檢查內容 | 執行時機 |
|---|---|---|
| GitHub CodeQL（security-extended） | 原始碼漏洞（SAST）：JavaScript/TypeScript、Python、GitHub Actions | 每次 push、PR、每週一 |
| npm audit | 相依套件已知弱點（SCA），中風險以上即失敗 | PR、main 更新、每週一 |
| gitleaks | 硬編碼金鑰與憑證，掃描目前檔案與完整 git 歷史 | PR、main 更新、每週一 |
| Semgrep（483 條規則） | 原始碼與設定檔規則掃描（JS/TS、React、HTML、Dockerfile、Actions、secrets），中風險以上即失敗 | PR、main 更新、每週一 |
| OWASP ZAP | 網站弱點掃描（DAST），只掃 CI 主機上以 Docker 相同設定啟動的 localhost 網站，中風險以上即失敗 | PR、main 更新、每週一 |
| Dependabot | 套件與 Actions 的安全更新，自動開 PR | 每週 |

`main` 更新時，這些檢查全部通過才會部署。最新結果：無 Critical、High、Medium 風險 issue。

安全標頭（CSP、X-Frame-Options、X-Content-Type-Options 等）統一寫在 `serve.json`：Docker 與 `npm run preview` 會送出這些 HTTP 標頭；GitHub Pages 不能自訂標頭，打包時會把 CSP 寫進 `index.html` 的 `<meta>`（meta 無法設定 frame-ancestors 與 X-Frame-Options，這是 GitHub Pages 的平台限制）。詳細紀錄與修正內容見 [SECURITY_AUDIT.md](SECURITY_AUDIT.md)；即時結果在儲存庫的 **Security** 與 **Actions** 分頁。

自行檢查：

```bash
npm audit --audit-level=moderate
npm run typecheck
npm run lint
npm test
```

## 程式碼品質

- **分層**：介面層 `src/components` 只負責畫面；衝堂、分發、候補、畢審等規則都在邏輯層 `src/lib`，是不依賴 React 的純函式；資料讀寫集中在 `src/lib/storage.ts`。正式上線改接後端時，只需替換儲存層與資料來源。
- **例外處理**：全站 `ErrorBoundary` 避免整頁變白；儲存層處理無痕模式、容量已滿與資料損毀，失敗時回傳預設值並提示；CSV／JSON 匯入先檢查整份檔案，有錯誤就列出明細而且不寫入；OAuth 權杖驗證失敗會說明原因。
- **自動測試**：95 個 Vitest 測試，包含邏輯層的單元測試，以及用 jsdom 操作整個網站的流程測試（登入、登出、預選、匯入、重設密碼等）。
- **自動檢查**：每個 PR 都跑型別檢查、oxlint、測試、打包與弱點掃描，結果顯示在 PR 上；合併到 `main` 後再跑一次，全部通過才部署。

## 團隊分工

第 5 組共 6 人。分工以報告書表 9-1 為準，程式與儲存庫由彭國瑜維護，並使用 Claude 協助開發。

| 組員 | 負責內容 |
|---|---|
| 張家恩 | 專案進度統籌、專案背景與 5 大系統痛點、魚骨圖、系統角色與 Persona、API 整合架構圖、報告書最後檢查 |
| 劉姿妤 | 專有名詞詞彙表、新舊系統差異對照表、系統核心事件描述、功能性需求清單 |
| 彭國瑜 | 非功能性需求規格、系統事件列表、網站程式開發與 GitHub 儲存庫維護 |
| 葛欣妤 | 操作介面建議總覽、流程改善前後對比表、分工表與目錄 |
| 林季蓁 | 使用案例圖、UC-01 至 UC-05 使用案例規格 |
| 吳晉全 | UC-01 至 UC-05 活動圖與決策節點分析、系統類別圖 |

## 課程資料來源與更新方式

選課頁的課程來自學校「全校修課資料表」（目前為 115 學年度第 1 學期，共 771 門），課程詳情的「歷年開課紀錄」來自 110～114 學年度的資料。

要更新資料時：

1. 從學校網站下載各學年度的 `.xls`，放在同一個資料夾。
2. 執行 `pip install xlrd`，再執行 `python scripts/convert_courses.py <xls 資料夾>`。
3. 程式會重新產生 `src/data/generated/` 內的三個 JSON 檔，並以最新學期作為選課頁的課程；其餘學期另存到 `src/data/generated/past/<學期>.json`，選課頁切換「學年度」時才載入（僅供查詢）。
4. 更新 `src/App.tsx` 的 `DATA_VERSION`，瀏覽器裡的舊資料才會被換掉。

學校資料沒有的欄位以示範值補上，畫面上都有標示：名額上限（依歷年修課人數推估）、先修條件（「…(二)」需先修「…(一)」等簡單規則）、評價星數／平均分數／當率／修課心得（固定的模擬值，心得只描述課程負擔，不是真實評語）、登記人數與分發機率。

## 圖示字型

畫面上的圖示使用 Google Material Symbols。完整字型有 4 MB，手機還沒下載完時會先顯示成英文字（例如 `check_circle`），所以專案只打包實際用到的圖示（`src/assets/fonts/material-symbols-subset.woff2`，約 20 KB），並在字型載入完成前先隱藏圖示文字。

新增或更換圖示名稱後，請重新產生字型檔：

```bash
pip install fonttools brotli
python scripts/subset_icons.py
```

## 授權

[MIT License](LICENSE)
