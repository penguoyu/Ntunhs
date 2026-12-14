# 北護課程通 NTUNHS Course Master
### 國立臺北護理健康大學 智慧課程查詢、排程模擬與資安合規系統

[![Security Audit: Passed](https://img.shields.io/badge/Security_Audit-0_Vulnerabilities-emerald?style=flat-square&logo=shield)](SECURITY_AUDIT.md)
[![Vulnerabilities: 0](https://img.shields.io/badge/Medium%2FHigh_Issues-0-brightgreen?style=flat-square)](SECURITY_AUDIT.md)
[![TypeScript: Strict](https://img.shields.io/badge/TypeScript-Strict_Checked-blue?style=flat-square&logo=typescript)](tsconfig.json)
[![React: 19](https://img.shields.io/badge/React-19.0.1-61DAFB?style=flat-square&logo=react)](package.json)
[![Vite: 8.3](https://img.shields.io/badge/Vite-8.3.0-646CFF?style=flat-square&logo=vite)](vite.config.ts)
[![License: MIT](https://img.shields.io/badge/License-MIT-gray?style=flat-square)](LICENSE)

---

## 📌 專題背景與目標

國立臺北護理健康大學（NTUNHS）原有的學校課程查詢系統面臨以下痛點：
1. **介面老舊無 RWD**：傳統表格在手機及行動裝置不易閱讀，查課體驗割裂。
2. **缺乏即時防呆與衝突檢核**：學生排課時無法即時偵測「原班衝堂節次」與「先修科目及格門檻」，常於初選送出後才被系統擋修。
3. **欠缺修業進度整合**：查課時無法連動學生「微學程認列路徑」與「畢業學分審查」，需要頻繁切換多個校務系統。
4. **校園跨棟趕課無指引**：護理、健管、語言治療跨院選修時，各棟大樓（學思樓、親仁樓、樂育樓等）教室分散，無路徑與步程估算。

**本專題重構與優化目標**：
- 打造現代化、高效能且具備安全防呆的**「智慧課程查詢與排課模擬平台」**。
- 落實軟體工程與資安合規規範（**0 Medium / 0 High / 0 Critical 弱點**，無任何硬編碼敏感憑證）。
- 支援一鍵部署與期末現場雙視角展示（學生端 / 教務管理者端）。

---

## 🏛️ 系統架構圖 (System Architecture)

```mermaid
flowchart TB
    subgraph Client ["前端用戶端 (Client Layer - React 19 + TypeScript + Vite)"]
        UI["使用者介面 (UI View Layer)<br/>Tailwind CSS v4 + Motion"]
        Router["角色視角路由 (Role-Adaptive Switch)<br/>學生端 / 教務管理者端"]
    end

    subgraph CoreEngines ["核心業務邏輯與智慧演算法 (Core Engine Layer)"]
        SearchEngine["多維度智慧檢索引擎<br/>教師 / 修別 / 年級 / 星期節次 / EMI"]
        ConflictEngine["即時衝堂碰撞演算法<br/>原班必修 vs 預選時段矩陣運算"]
        PrereqEngine["先修科目及格檢核防呆<br/>學生修業歷程自動連動"]
        SagsEngine["SAGS 永續與核心素養引擎<br/>UN 17 SDGs 對應與科系核心能力矩陣"]
        GraduationEngine["微學程與畢業學分審查<br/>必修 / 選修 / 通識向度自動勾稽"]
    end

    subgraph StateSecurity ["狀態管理與資安防護層 (Security & State Layer)"]
        RBAC["角色權限控制 (RBAC Isolation)"]
        Sanitizer["XSS / 注入攻擊輸入消毒"]
        LocalCache["快取持久化 (localStorage Persistence)"]
        EnvConfig["環境變數隔離 (.env.example / 無硬編碼)"]
    end

    subgraph CloudLayer ["部署與雲端基礎設施 (Deployment Layer)"]
        Docker["Docker 容器化"]
        CloudRun["Google Cloud Run Serverless"]
        LocalHost["Vite Local Dev Server (:3000)"]
    end

    UI --> Router
    Router --> SearchEngine
    Router --> ConflictEngine
    Router --> PrereqEngine
    Router --> SagsEngine
    Router --> GraduationEngine

    CoreEngines --> StateSecurity
    StateSecurity --> CloudLayer
```

---

## 🌟 核心功能模組

### 1. 學生端功能 (Student Features)
- **單頁式選課工作區（查詢 + 預選 + 課表 同一畫面）**：
  - 左側篩選（系所、修別、星期、時段、學分、有餘額、不衝堂、符合先修、EMI、收藏），中間為精簡課程列表，右側為即時週課表與預選清單。
  - 滑過課程即在課表上預覽時段；衝堂課程直接以紅色標示並列出衝突科目。
  - 預選清單可拖曳或用上下按鈕調整志願序，即時計算學分（已選上 + 預選 / 上限）。
  - 「送出登記並分發（模擬）」依志願序處理：衝堂、額滿、未符先修或超過學分上限的課不分發；其餘若登記人數超過餘額，依志願序加權抽籤（邏輯見 `src/lib/schedule.ts` 的 `allocate`）。
  - 頁首顯示選課階段（預選 → 初選登記 → 分發公告 → 加退選），日期設定於 `src/data/semester.ts`。
  - 手機版改為底部摘要列，點開即可查看課表與預選清單。
- **最近搜尋紀錄一鍵還原**：搜尋框右側的時鐘按鈕（或點進空白搜尋框）列出最近 5 組「關鍵字＋篩選條件」，按「還原」即套用全部條件。紀錄存在本機瀏覽器（localStorage），每位使用者各自一份（`src/components/RecentSearches.tsx`）。
- **教室位置地圖與步行時間（FR-08）**：點課程列或課程詳情中的教室代碼，開啟依學校「校本部地圖」（2024.10.15）描繪的平面圖，標出 14 棟建築、校門、前後堂課的步行路線，並判斷下課時間是否來得及；右側面板的「換教室步行檢查」列出很趕或會遲到的連堂。教室代碼對應（依資管系網站校本部平面圖）：B＝親仁樓、G＝教學大樓、S＝科技大樓、L＝圖書館、F＝學思樓、I＝樂育樓；C＝城區部文教大樓（不在校本部）。步道與距離為估算（`src/lib/campus.ts`），正式版應改接校園 GIS API。地圖下方有「在 Google 地圖開啟」按鈕（不需 API 金鑰，手機會直接開 Google 地圖 App 導航到該棟大樓）；城區部的課也能直接導航到城區部。
- **額滿候補與自動遞補（FR-07，模擬）**：額滿課程的按鈕變成「候補」，候補清單顯示順位；按「模擬有同學退選」會釋出名額，輪到候補第 1 位時自動檢查衝堂、學分上限與先修，通過就直接加入課表，不通過則跳過（`src/lib/waitlist.ts`）。示範用：`src/data/courses.ts` 把兩門資管系課程設為額滿。
- **先修檢核**：依學生已及格科目（`passedCourses`）與課程先修條件（`requires`）即時計算，邏輯集中於 `src/lib/schedule.ts`。
- **微學程認列與畢業審查**：
  - 自動勾稽學生已修學分、必修缺修項目與通識向度認列狀態。
  - 推薦本學期「修了可補足畢業缺額」的最佳推薦課程清單。
- **SAGS 永續發展與核心能力指標體系**：
  - 課程清單全面整合標記校級 SAGS 永續素養指標（對應聯合國 17 項 SDGs）與系所核心能力。真實課程沒有 SDGs 欄位，依課名與摘要自動對應（模擬，`src/lib/sdgs.ts`），詳情頁標示「模擬」。
  - 畢業審查的共同必修、通識缺額與 SDGs 項數會隨課表加選更新；「下載學分核算單」開啟可列印成 PDF 的頁面。
- **每週上課進度（模擬）**：課程詳情點上課時間旁的「每週進度」或「查看每週進度」，打開仿學校教學大綱格式的 18 週週次表（上課日期、課程進度、教學活動、時數／節次、備註、授課教師）。學校公開資料沒有週次，進度依課程簡介列出的單元自動排定，日期以 115/09/07 開學推算（`src/lib/weeklyPlan.ts`）。
- **通知中心**：登記分發、加入候補、候補順位更新、遞補成功或失敗、退選時都會產生通知，未讀數即時顯示（每位學生各自保存在本裝置，最多 20 則）。

### 2. 教務管理端功能 (Admin Features)
- **課程維護管理 (CRUD)**：新增、編輯、刪除開課班級，即時調整名額上限、時段與任課教師。星期支援週一到週日，節次可填「2-4」或「3,4,6,7」，一週多時段的課可在「其他時段」填「四 1-2 F301；五 3-4 F302」；課程清單每次載入 60 門。
- **課查系統結果匯入**：可上傳或貼上 CSV（第一列為欄位名稱，課程代碼／課程名稱／授課教師必填，星期、節次、上課教室等欄位自動對應）或 JSON；「匯出 CSV」的檔案可直接再匯入（`src/lib/courseCsv.ts`）。
- **全校帳號管理**：檢視與維護學生與管理員權限角色。
- **選課監控儀表板**：全校選課熱度趨勢、爆滿課程預警、各學系選課負荷即時可視化圖表。

---

## 🔒 資安檢測門檻與合規性證明 (Security Compliance)

本專題經原始碼檢測（SAST）與第三方依賴套件弱點掃描（npm audit），**確認達成資安門檻合格標準**：

```
============================================================
           資 安 檢 測 門 檻 綜 合 結 果
============================================================
[✓] Critical 嚴重風險 issue: 0
[✓] High     高風險 issue:     0
[✓] Medium   中風險 issue:     0
[✓] Low      低風險 issue:     0
[✓] Hardcoded Secrets/Keys:   0 筆 (完全清查合格)
[✓] TypeScript Strict Audit:  0 錯誤 (Strict Passed)
[✓] 判定結論: 通過專題發布門檻 (All Passed)
============================================================
```

詳細資安檢測報告請參閱 [SECURITY_AUDIT.md](SECURITY_AUDIT.md)。

---

## 👥 團隊分工與責任矩陣 (Team Roles & Responsibilities)

本專案由專案團隊分工協作完成，各成員之核心執掌與貢獻模組如下表：

| 成員角色 | 核心執掌 | 負責模組與貢獻項目 | Git Commit 標籤 |
| :--- | :--- | :--- | :--- |
| **架構師 / 系統整合** | 全域架構規劃與型別設計 | SPA 架構建置、TypeScript 嚴格型別定義、Vite 打包配置、角色路由切換機制 | `feat(core)`, `refactor` |
| **前端工程師 (A)** | 課程查詢與排課介面 | 課程多維度搜尋、進階檢索面板、熱搜標籤、開課系所樹狀過濾、卡片響應式排版 | `feat(search)`, `feat(ui)` |
| **演算法 / 邏輯工程師** | 衝突偵測與防呆演算法 | 原班衝堂節次碰撞運算引擎、先修科目及格檢驗邏輯、預選志願工作台 | `feat(schedule)`, `feat(audit)` |
| **SAGS 與學程工程師** | 素養指標與學分審查 | SAGS 永續與核心素養指標體系、微學程認列進度條、畢業學分核心領域審查 | `feat(sags)`, `feat(graduation)` |
| **後台與資安工程師** | 後台管理、部署與資安合規 | 教務管理 CRUD、課查匯入、npm audit 弱點修復、零硬編碼安全檢測、Docker 部署配置 | `security`, `feat(admin)`, `docs` |

---

## 🌿 Git Commit 規範與版本紀錄 (Commit Conventions)

本專案嚴格遵循 [Conventional Commits](https://www.conventionalcommits.org/) 規範，提交歷史具備明確語意與分工指引：

- `feat(scope)`: 新增功能模組（例如 `feat(search)`, `feat(schedule)`）
- `fix(scope)`: 錯誤修復（例如 `fix(header)`, `fix(filter)`）
- `security(scope)`: 資安強化、弱點掃描修復與憑證隔離
- `docs(scope)`: 系統架構圖、部署文件與操作指南編寫
- `refactor(scope)`: 程式碼重構與架構效能優化
- `chore(scope)`: 建置腳本、依賴套件升級與版本鎖定

---

## 🚀 部署與本機建置指南 (Deployment Guide)

### 系統需求
- **Node.js**: >= 18.0.0 (建議 LTS 20.x 或 22.x)
- **npm**: >= 9.0.0

### 本地端安裝與啟動
```bash
# 1. 複製專案庫
git clone https://github.com/your-username/ntunhs-course-master.git
cd ntunhs-course-master

# 2. 安裝依賴項（使用鎖定檔確保版本一致性）
npm install --legacy-peer-deps

# 3. 複製環境變數範例檔（無任何真實機密憑證）
cp .env.example .env

# 4. 啟動本機開發伺服器（預設監聽 Port 3000）
npm run dev

# 5. 開啟瀏覽器訪問
http://localhost:3000
```

### 資安檢測與型別檢查驗證
```bash
# 執行一鍵資安與型別雙重檢核（確保無 Medium/High 弱點）
npm run security-check

# 獨立執行依賴套件弱點掃描
npm audit

# 獨立執行靜態程式碼型別驗證
npm run lint
```

### 生產環境打包與預覽
```bash
# 編譯打包靜態資源至 dist/
npm run build

# 本地預覽生產版本
npm run preview
```

### GitHub Pages 線上展示
- 網址：https://penguoyu.github.io/Ntunhs/
- `.github/workflows/deploy-pages.yml` 會在每次更新 `main` 時自動打包並發布，約 1～2 分鐘後網站更新。
- 第一次需要在 GitHub 的 **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。
- `vite.config.ts` 的 `base: './'` 讓網站在子路徑下也能正確載入。

### Docker 容器化部署
專案已內建最佳化 Dockerfile，支援標準容器化環境：
```bash
# 建置 Docker 映像檔
docker build -t ntunhs-course-master:latest .

# 啟動容器服務
docker run -d -p 3000:3000 --name ntunhs-app ntunhs-course-master:latest
```

### 示範帳號
- 學生：`11124026`，管理者：`admin`，密碼皆為 `ntunhs2026`（登入頁亦提供一鍵示範登入）。
- 示範帳號的人名使用第 5 組組員：

  | 帳號 | 姓名 | 身分 |
  |---|---|---|
  | `11124026` | 彭國瑜 | 資管系學生（預設登入、候補示範） |
  | `11112045` | 林季蓁 | 護理系學生 |
  | `11135012` | 葛欣妤 | 生死系學生 |
  | `11141088` | 吳晉全 | 健管系學生 |
  | `admin` | 劉姿妤 組長 | 教務處課務組（管理者） |
  | `admin_it` | 張家恩 專員 | 資訊科技中心（管理者） |
- 自行註冊的帳號一律為學生身分。
- ⚠️ 本專題為純前端系統，登入與角色權限只在瀏覽器端檢查，正式上線需改由後端驗證。
- 修改 `src/data` 預設資料後，請同步更新 `src/App.tsx` 的 `DATA_VERSION`，瀏覽器中的舊快取才會被清除。

---

## 🔑 環境變數規範說明 (Environment Variables)

為防止憑證洩漏，所有環境變數皆經由安全注入機制加載：

| 變數名稱 | 必要性 | 說明 | 範例設定值 |
| :--- | :--- | :--- | :--- |
| `GEMINI_API_KEY` | 選填 | 伺服器端 Gemini 智慧模型介接金鑰（由雲端平台安全注入，代碼庫無硬編碼） | `MY_GEMINI_API_KEY` |
| `APP_URL` | 選填 | 部署之網域名稱，用於回調與資源路徑解析 | `http://localhost:3000` |

> ⚠️ **資安承諾**：本專案程式碼絕無任何硬編碼 API 金鑰或私鑰；如需本機調用，請於 `.env` 中設定，該檔案已被 `.gitignore` 完全排除。

---

## 🎬 期末現場展示操作劇本 (Demo Walkthrough)

於期末現場展示評審時，請依照下列推薦劇本進行系統展示：

1. **情境一：單頁選課與即時課表**
   - 於「選課」頁左側篩選「資訊管理系」+「選修」+「週四」，列表即時更新。
   - 滑過任一課程，右側課表立即預覽該課時段。
2. **情境二：衝堂與先修提醒、志願序送出**
   - 預設預選清單中《社區高齡照護科技》與已選上的《智慧護理與臨床工作流程模擬》衝堂（紅色標示）；《醫療人工智慧與深度學習》因未修「線性代數」顯示未符先修。
   - 課程列表顯示「登記人數／餘額」與競爭程度，預選清單顯示各志願的預估分發機率。
   - 拖曳調整志願序後按「送出登記並分發（模擬）」，跳出分發結果；分發成功的課進入課表，其餘保留在清單。
3. **情境三：SAGS 永續與核心素養指標體系**
   - 於課程查詢中查看各門課程之「SAGS 指標專區」，即時呈現對應聯合國 SDGs 與科系核心能力權重。
   - 點擊「大綱與 SAGS」，查看北護校務規範 17 項永續指標與專業能力檢核表。
4. **情境四：一鍵切換管理者端與課查匯入**
   - 點擊頂部右上角「切換為管理者」，進入教務管理者視角。
   - 展示「課程維護管理 (CRUD)」、「選課監控儀表板」與「匯入課查系統結果」。
5. **情境五：弱點掃描現場檢驗**
   - 於終端機執行 `npm run security-check`，現場驗證 **found 0 vulnerabilities** 與型別檢查結果。
   - 詳細檢測紀錄見 [SECURITY_AUDIT.md](SECURITY_AUDIT.md)。

---

## 📄 授權條款 (License)

本專案採 [MIT License](LICENSE) 授權條款釋出。

## 課程資料來源與更新方式

選課頁的課程來自學校「全校修課資料表」（目前為 115 學年度第 1 學期，共 771 門），課程詳情的「歷年開課紀錄」來自 110～114 學年度的資料。

要更新資料時：

1. 從學校網站下載各學年度的 `.xls`，放在同一個資料夾。
2. 執行 `pip install xlrd`，再執行 `python scripts/convert_courses.py <xls 資料夾>`。
3. 程式會重新產生 `src/data/generated/` 內的三個 JSON 檔，並以最新學期作為選課頁的課程。
4. 更新 `src/App.tsx` 的 `DATA_VERSION`，瀏覽器裡的舊資料才會被換掉。

學校資料沒有的欄位以示範值補上，畫面上都有標示：名額上限（依歷年修課人數推估）、先修條件（「…(二)」需先修「…(一)」等簡單規則）、評價星數／平均分數／當率／修課心得（固定的模擬值，心得只描述課程負擔，不是真實評語）、登記人數與分發機率。
