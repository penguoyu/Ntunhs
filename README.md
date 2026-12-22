# 北護課程通 NTUNHS Course Master

國立臺北護理健康大學「課程查詢與智慧選課系統」，第 5 組期末專題。

- 線上展示：<https://penguoyu.github.io/Ntunhs/>
- 技術：React 19、TypeScript、Vite 8、Tailwind CSS 4（純前端，資料存在瀏覽器 localStorage）
- 部署：GitHub Actions 自動打包，發布到 GitHub Pages
- 資安：CodeQL、Semgrep、npm audit、OWASP ZAP、gitleaks、Dependabot 自動掃描，網站送出 CSP 等安全標頭，結果見 [SECURITY_AUDIT.md](SECURITY_AUDIT.md)

> 本系統是課堂專題的模擬展示，不是學校正式選課系統。登入、權限與選課分發都在瀏覽器裡模擬；課程清單來自學校公開的全校修課資料表，評價、名額、分發機率等欄位為模擬資料，畫面上都有標示。

## 目錄

- [系統架構圖](#系統架構圖)
- [系統分析與設計文件](#系統分析與設計文件)（DFD、ERD、API 規格書）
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

整個系統在使用者的瀏覽器裡執行，不需要後端伺服器。

```mermaid
flowchart LR
    User(["學生 / 教務管理者"])

    subgraph Browser["使用者瀏覽器"]
        direction TB
        subgraph UI["介面層 React 元件 src/components"]
            Login["登入視窗<br/>模擬 SSO / 快速登入 / 密碼登入"]
            Select["選課工作區<br/>篩選、課程列表、課表、志願序"]
            Detail["課程詳情<br/>歷年開課、每週進度、教室地圖"]
            Audit["畢業審查<br/>學分核算、SDGs"]
            Admin["管理端<br/>開課維護、CSV 匯入、帳號、儀表板"]
        end
        subgraph Logic["邏輯層 src/lib"]
            Schedule["schedule.ts<br/>衝堂、先修、學分上限、志願分發"]
            Waitlist["waitlist.ts<br/>額滿候補與遞補"]
            AuditLib["audit.ts<br/>畢業學分審查"]
            Campus["campus.ts<br/>教室位置與步行時間"]
            OAuth["mockOAuth.ts<br/>模擬 OAuth 2.0 + PKCE + JWT"]
            Csv["courseCsv.ts<br/>課程 CSV 匯入匯出"]
            Store["storage.ts<br/>本機儲存存取層<br/>（例外處理、格式驗證）"]
        end
        subgraph Data["資料層"]
            Static["src/data<br/>115-1 課程、110-114 歷年紀錄（JSON）<br/>示範帳號、畢業門檻"]
            LS[("localStorage<br/>課表、預選、候補、通知、帳號")]
        end
    end

    User --> UI
    UI --> Logic
    Logic --> Static
    Logic --> Store
    Store <--> LS
    Detail -. 外部連結 .-> GMaps["Google 地圖<br/>（只開啟網址，不用 API 金鑰）"]
```

完整版系統架構圖（含規劃中的 REST API 與四個外部系統）見 [docs/系統分析/系統架構圖.png](docs/系統分析/系統架構圖.png)。

### 開發、資安檢測與部署流程

```mermaid
flowchart LR
    XLS["學校全校修課資料表<br/>110-115 學年 .xls"] -->|scripts/convert_courses.py| JSON["src/data/generated/*.json"]
    Dev["組員本機開發<br/>npm run dev"] -->|git push / Pull Request| Repo["GitHub 儲存庫"]
    JSON --> Repo
    Repo --> CI{"GitHub Actions"}
    CI --> CodeQL["CodeQL<br/>原始碼掃描"]
    CI --> Audit["npm audit<br/>套件弱點"]
    CI --> Semgrep["Semgrep<br/>原始碼規則掃描"]
    CI --> ZAP["OWASP ZAP<br/>網站弱點掃描（本機部署）"]
    CI --> Leaks["gitleaks<br/>金鑰外洩（含歷史）"]
    CI -->|push 到 main| Build["npm ci → npm run build<br/>帶入 secret DEMO_PASSWORD"]
    Build --> Pages["GitHub Pages<br/>penguoyu.github.io/Ntunhs"]
    Dependabot["Dependabot<br/>每週檢查套件更新"] -->|自動開 PR| Repo
```

## 系統分析與設計文件

| 文件 | 檔案 | 說明 |
|---|---|---|
| 系統架構圖 | [系統架構圖.png](docs/系統分析/系統架構圖.png) | 前端三層架構、規劃的 API 閘道、外部系統、CI/CD 與 SAST |
| DFD 環境圖 | [DFD_環境圖.png](docs/系統分析/DFD_環境圖.png) | 系統與 6 個外部實體之間的資料流（Gane & Sarson 符號） |
| DFD 0 階圖 | [DFD_0階圖.png](docs/系統分析/DFD_0階圖.png) | 8 個處理程序、5 個資料儲存，與環境圖平衡 |
| ERD | [ERD.png](docs/系統分析/ERD.png) | 15 個實體、主鍵／外鍵與基數（鴨掌符號） |
| API 規格書 | [docs/api/openapi.yaml](docs/api/openapi.yaml)、[API規格書.md](docs/api/API規格書.md) | OpenAPI 3.0，24 支端點，標示原型中對應的程式 |

說明與資料字典見 [docs/系統分析/README.md](docs/系統分析/README.md)。

## 主要功能

### 學生端
- **單頁式選課工作區（查詢 + 預選 + 課表 同一畫面）**：
  - 左側篩選（系所、修別、星期、時段、學分、有餘額、不衝堂、符合先修、EMI、收藏），中間為精簡課程列表，右側為即時週課表與預選清單。
  - 滑過課程即在課表上預覽時段；衝堂課程直接以紅色標示並列出衝突科目。
  - 預選清單可拖曳或用上下按鈕調整志願序，即時計算學分（已選上 + 預選 / 上限）。
  - 「送出登記並分發（模擬）」依志願序處理：衝堂、額滿、未符先修或超過學分上限的課不分發；其餘若登記人數超過餘額，依北護規則電腦隨機分發，不分等級、不加權（邏輯見 `src/lib/schedule.ts` 的 `allocate`）。
  - 頁首顯示選課階段（初選登記 → 公告 → 加退選），日期設定於 `src/data/semester.ts`。
  - 手機版改為底部摘要列，點開即可查看課表與預選清單。
- **最近搜尋紀錄一鍵還原**：搜尋框右側的時鐘按鈕（或點進空白搜尋框）列出最近 5 組「關鍵字＋篩選條件」，按「還原」即套用全部條件。紀錄存在本機瀏覽器（localStorage），每位使用者各自一份（`src/components/RecentSearches.tsx`）。
- **教室位置地圖與步行時間（FR-08）**：點課程列或課程詳情中的教室代碼，開啟依學校「校本部地圖」（2024.10.15）描繪的平面圖，標出 14 棟建築、校門、前後堂課的步行路線，並判斷下課時間是否來得及；右側面板的「換教室步行檢查」列出很趕或會遲到的連堂。教室代碼對應（依資管系網站校本部平面圖）：B＝親仁樓、G＝教學大樓、S＝科技大樓、L＝圖書館、F＝學思樓、I＝樂育樓；C＝城區部文教大樓（不在校本部）。步道與距離為估算（`src/lib/campus.ts`），正式版應改接校園 GIS API。地圖下方有「在 Google 地圖開啟」按鈕（不需 API 金鑰，手機會直接開 Google 地圖 App 導航到該棟大樓）；城區部的課也能直接導航到城區部。
- **額滿候補與自動遞補（FR-07，模擬）**：額滿課程的按鈕變成「候補」，候補清單顯示順位；按「模擬有同學退選」會釋出名額，輪到候補第 1 位時自動檢查衝堂、學分上限與先修，通過就直接加入課表，不通過則跳過（`src/lib/waitlist.ts`）。示範用：`src/data/courses.ts` 把兩門資管系課程設為額滿。
- **先修檢核**：依學生已及格科目（`passedCourses`）與課程先修條件（`requires`）即時計算，邏輯集中於 `src/lib/schedule.ts`。
- **學程進度與畢業審查**：
  - 帳號中心顯示學生修讀的學程與學分進度。學程名稱用學校實際開設的（資管系「醫療資訊學程」、生諮系「殯葬學程」），學分進度為示範資料。
  - 自動勾稽學生已修學分、必修缺修項目與通識向度認列狀態。
  - 推薦本學期「修了可補足畢業缺額」的最佳推薦課程清單。
- **SAGS 永續發展與核心能力指標體系**：
  - 課程清單全面整合標記校級 SAGS 永續素養指標（對應聯合國 17 項 SDGs）與系所核心能力。真實課程沒有 SDGs 欄位，依課名與摘要自動對應（模擬，`src/lib/sdgs.ts`），詳情頁標示「模擬」。
  - 畢業審查的共同必修、通識缺額與 SDGs 項數會隨課表加選更新；「下載學分核算單」開啟可列印成 PDF 的頁面。
- **每週上課進度（模擬）**：課程詳情點上課時間旁的「每週進度」或「查看每週進度」，打開仿學校教學大綱格式的 18 週週次表（上課日期、課程進度、教學活動、時數／節次、備註、授課教師）。學校公開資料沒有週次，進度依課程簡介列出的單元自動排定，日期以 115/09/07 開學推算（`src/lib/weeklyPlan.ts`）。
- **通知中心**：登記分發、加入候補、候補順位更新、遞補成功或失敗、退選時都會產生通知，未讀數即時顯示（每位學生各自保存在本裝置，最多 20 則）。
- **一鍵自動排課**：課表上方的「一鍵自動排課」以已選上的課為底，先排入想修的課（衝堂時自動改排同名的其他班），再依畢業審查還缺的學分補空堂，一次列出「補畢業缺額」「少跑學校」「容易選上」幾種不衝堂的課表。可設定不排課的星期、不要早八、不排晚上、是否排外系選修與學分上限；排不進去的課會說明原因。選好後套用到預選清單，並可還原。候選課會檢查先修、名額與課表備註的修課限制，不含實習與需書面加選的課（`src/lib/autoSchedule.ts`，結果沒有亂數）。
- **分享課表（連結與 QR code）**：課表上方的「分享課表」產生連結與 QR code，可選擇是否包含預選中的課。同學打開連結會看到課表與課程清單，並標出「你已選上」「與你的某課衝堂」「你這個時段有空」，有空的課可一鍵加入自己的預選。課程代碼放在網址 `#share=…`，不需要後端，也不含學號（`src/lib/shareSchedule.ts`）。
- **深色模式與字級放大**：頁首的太陽／月亮按鈕（手機版在頭像選單的「顯示」）可切換淺色、深色、跟隨系統，字級可選標準、大（112.5%）、特大（125%），課表格子會跟著放大。設定保存在本裝置（`src/lib/display.ts`），深色配色集中在 `src/index.css`。

### 教務管理端
- **課程維護管理 (CRUD)**：新增、編輯、刪除開課班級，即時調整名額上限、時段與任課教師。星期支援週一到週日，節次可填「2-4」或「3,4,6,7」，一週多時段的課可在「其他時段」填「四 1-2 F301；五 3-4 F302」；課程清單每次載入 60 門。
- **課查系統結果匯入**：可上傳或貼上 CSV（第一列為欄位名稱，課程代碼／課程名稱／授課教師必填，星期、節次、上課教室等欄位自動對應）或 JSON；「匯出 CSV」的檔案可直接再匯入（`src/lib/courseCsv.ts`）。
- **全校帳號管理**：檢視與維護學生與管理員權限角色。
- **選課監控儀表板**：全校選課熱度趨勢、爆滿課程預警、各學系選課負荷即時可視化圖表。

---

## 專案結構

```text
.
├── .github/
│   ├── workflows/
│   │   ├── deploy-pages.yml    # push 到 main 時自動部署到 GitHub Pages
│   │   ├── codeql.yml          # CodeQL 原始碼安全掃描
│   │   └── security-scan.yml   # 打包測試、npm audit、Semgrep、ZAP、gitleaks
│   └── dependabot.yml          # 每週檢查套件與 Actions 的安全更新
├── scripts/convert_courses.py  # 學校 .xls 轉成 JSON
├── scripts/subset_icons.py     # 把圖示字型縮成只含用到的圖示
├── src/
│   ├── components/             # 介面層：畫面元件（選課、詳情、地圖、登入、管理端…）
│   │   └── ErrorBoundary.tsx   # 全站錯誤邊界，畫面出錯時顯示復原選項
│   ├── lib/                    # 邏輯層：衝堂、分發、候補、審查、SSO 模擬…
│   │   ├── storage.ts          # 本機儲存存取層（所有 localStorage 讀寫都經過這裡）
│   │   └── __tests__/          # 單元測試（Vitest）
│   ├── data/                   # 課程資料、示範帳號、學期設定
│   ├── App.tsx                 # 主畫面與狀態管理
│   └── main.tsx                # 程式進入點
├── docs/
│   ├── 系統分析/               # 系統架構圖、DFD、ERD
│   └── api/                    # API 規格書（OpenAPI 3.0）
├── .env.example                # 環境變數範例（不含真實值）
├── .oxlintrc.json              # 程式碼檢查規則
├── Dockerfile                  # 選用：以容器執行
├── SECURITY_AUDIT.md           # 資安檢測報告
└── vite.config.ts
```

## 部署說明

### 1. 本機開發

需要 [Node.js](https://nodejs.org/) 20 以上（建議 22 LTS）與 Git。

```bash
# 下載專案
git clone https://github.com/penguoyu/Ntunhs.git
cd Ntunhs

# 安裝套件（本專案需要加 --legacy-peer-deps）
npm ci --legacy-peer-deps

# 設定示範帳號密碼（選用，不設定也能用「快速登入」）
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
| `npm test` | 單元測試（Vitest，涵蓋衝堂、先修、分發、候補、畢審、CSV、教室路線、儲存層、OAuth） |
| `npm run build` | 打包到 `dist/` |
| `npm run preview` | 在本機預覽打包後的網站 |
| `npm audit` | 檢查套件弱點 |

### 2. 部署到 GitHub Pages（目前使用的方式）

已設定好自動部署，流程如下：

1. 第一次設定（已完成）：儲存庫 **Settings → Pages → Source** 選 **GitHub Actions**。
2. 設定示範密碼：**Settings → Secrets and variables → Actions → New repository secret**，名稱填 `DEMO_PASSWORD`，值填示範密碼。沒設定時網站照常運作，只是示範帳號不能用密碼登入（快速登入仍可用）。
3. 之後每次有程式合併進 `main`，`.github/workflows/deploy-pages.yml` 會自動執行 `npm ci`、`npm run build`，約 1 分鐘後更新 <https://penguoyu.github.io/Ntunhs/>。
4. 部署進度可在儲存庫的 **Actions** 分頁查看；想手動重新部署，選「部署到 GitHub Pages」→ **Run workflow**。

`vite.config.ts` 的 `base: './'` 讓網站放在 `/Ntunhs/` 子路徑也能正確載入。

### 3. 用 Docker 執行（選用）

```bash
docker build --build-arg VITE_DEMO_PASSWORD=你的示範密碼 -t ntunhs-course-master .
docker run -p 3000:3000 ntunhs-course-master
```

容器以非 root 帳號執行，只提供打包好的靜態檔案。

## 示範帳號

登入視窗的「快速登入」可以直接選帳號登入，不需要密碼。用「密碼登入」或「SSO 登入」時，密碼為部署時設定的 `DEMO_PASSWORD`（登入畫面會顯示）。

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
| npm audit | 相依套件已知弱點（SCA），中風險以上即失敗 | 每次 push、PR、每週一 |
| gitleaks | 硬編碼金鑰與憑證，掃描目前檔案與完整 git 歷史 | 每次 push、PR、每週一 |
| Semgrep（483 條規則） | 原始碼與設定檔規則掃描（JS/TS、React、HTML、Dockerfile、Actions、secrets），中風險以上即失敗 | 每次 push 到 main、PR、每週一 |
| OWASP ZAP | 網站弱點掃描（DAST），只掃 CI 主機上以 Docker 相同設定啟動的 localhost 網站，中風險以上即失敗 | 每次 push 到 main、PR、每週一 |
| Dependabot | 套件與 Actions 的安全更新，自動開 PR | 每週 |

最新結果：無 Critical、High、Medium 風險 issue。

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
- **例外處理**：全站 `ErrorBoundary` 避免整頁變白；儲存層處理無痕模式、容量已滿與資料損毀，失敗時回傳預設值並提示；CSV／JSON 匯入逐列檢查並列出錯誤欄位；OAuth 權杖驗證失敗會說明原因。
- **自動檢查**：每次 push 與 PR 都跑型別檢查、oxlint、單元測試與打包，任一失敗就無法合併。

## 團隊分工

第 5 組共 6 人，報告書分工如下（詳見需求分析報告書「表 9-1 分工狀況」）。程式與文件的實際貢獻可在 [Commits](https://github.com/penguoyu/Ntunhs/commits/main) 與 [Contributors](https://github.com/penguoyu/Ntunhs/graphs/contributors) 查看。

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

畫面上的圖示使用 Google Material Symbols。完整字型有 4 MB，手機還沒下載完時會先顯示成英文字（例如 `check_circle`），所以專案只打包實際用到的圖示（`src/assets/fonts/material-symbols-subset.woff2`，約 19 KB），並在字型載入完成前先隱藏圖示文字。

新增或更換圖示名稱後，請重新產生字型檔：

```bash
pip install fonttools brotli
python scripts/subset_icons.py
```

## 授權

[MIT License](LICENSE)
