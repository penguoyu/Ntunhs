# API 規格書

完整的機器可讀版本是 [openapi.yaml](openapi.yaml)（OpenAPI 3.0.3），可以貼到 <https://editor.swagger.io> 檢視，也可以匯入 Postman。
本頁的端點表由 openapi.yaml 產生（`scripts/api_table.py`），兩份內容一致；規格已通過 `openapi-spec-validator` 格式驗證。

## 1. 總覽

| 項目 | 內容 |
|---|---|
| 規模 | 34 個路徑、43 支 API（42 支的邏輯已在原型實作，1 支為規劃） |
| 基底網址 | `https://course.ntunhs.edu.tw/api/v1`（規劃） |
| 認證 | 學生用 OAuth 2.0 授權碼流程 + PKCE，課程管理者可用帳號密碼；換得的 JWT 放在 `Authorization: Bearer <JWT>` |
| 權限 | 登入後可呼叫 `/courses`、`/rooms`、`/routes`、`/me/*`；`/admin/*` 需要 `role=admin`；`/internal/*` 只給校方系統，用服務金鑰驗證 |
| 格式 | JSON（UTF-8），時間為 ISO 8601，學期代碼 4 碼（`1151` = 115 學年度第 1 學期） |
| 實作狀態 | 原型是純前端，資料存在瀏覽器；「原型程式」欄是目前實作這支 API 邏輯的程式，正式上線改由伺服器提供 |

資料欄位對應 [資料字典](../系統分析/資料字典.md)，端點與處理程序的對應見 [DFD 0 階圖](../系統分析/README.md#32-0-階圖level-0-diagram)。

## 2. 端點一覽

需求編號與報告書相同，`ADM-01` 是 `FR-ADM-01` 的簡寫。

<!-- 端點表開始：由 scripts/api_table.py 產生，請修改 openapi.yaml 後重新執行 -->

| 分類 | 方法 | 路徑 | 用途 | 需求 | 原型程式 |
|---|---|---|---|---|---|
| 認證 | GET | `/oauth2/authorize` | 取得授權碼（OAuth 2.0 Authorization Code + PKCE） | FR-02 | `mockOAuth.ts authorize()`、`MockSsoLogin.tsx` |
| 認證 | POST | `/oauth2/token` | 以授權碼換取存取權杖（JWT） | FR-02 | `mockOAuth.ts exchangeToken()`、`verifyJwt()` |
| 認證 | POST | `/auth/login` | 帳號密碼登入（課程管理者，或沒有使用 SSO 的學生） | FR-02 | `LoginModal.tsx`、`users.ts verifyPassword()` |
| 認證 | POST | `/auth/register` | 註冊學生帳號（角色固定為 student） | FR-02 | `LoginModal.tsx`、`users.ts hashPassword()` |
| 課程查詢 | GET | `/courses` | 關鍵字搜尋與篩選課程 | FR-03 | `courseSearch.ts matchesKeyword()`、`CourseSelection.tsx`、`schedule.ts findConflicts()`、`checkPrerequisite()` |
| 課程查詢 | GET | `/courses/seats/stream` | 即時推播剩餘名額與候補順位（Server-Sent Events） | FR-01 | 規劃，原型尚未實作 |
| 課程查詢 | GET | `/courses/{courseId}` | 課程詳情（含上課時段、教室、先修條件、每週進度） | FR-03 | `CourseDetailModal.tsx`、`weeklyPlan.ts` |
| 課程查詢 | GET | `/courses/{courseId}/history` | 同名課程在 110～114 學年度的開課紀錄 | FR-03 | `CourseDetailBody.tsx`、`pastCourses.ts loadPastCourses()` |
| 預選與志願 | GET | `/me/plan` | 取得我的預選課表與志願序 | FR-05 | `studentPlans.ts`、`App.tsx` |
| 預選與志願 | POST | `/me/plan/items` | 加入預選（檢查衝堂、先修與 25 學分上限） | FR-05 | `schedule.ts findConflicts()`、`checkPrerequisite()`、`CREDIT_LIMIT` |
| 預選與志願 | PUT | `/me/plan/items` | 整份換成指定的課程（套用自動排課方案、還原上一份清單） | FR-05 | `App.tsx handleApplyAutoSchedule()`、`handleUndoAutoSchedule()` |
| 預選與志願 | POST | `/me/plan/auto-schedule` | 一鍵自動排課，回傳至多 3 種不衝堂的方案（只計算、不寫入） | FR-05 | `autoSchedule.ts autoSchedule()`、`AutoScheduleModal.tsx` |
| 預選與志願 | DELETE | `/me/plan/items/{courseId}` | 移除預選／退選 | FR-05 | `App.tsx`、`ConfirmDropModal.tsx` |
| 預選與志願 | PUT | `/me/plan/priorities` | 調整志願順序 | FR-09 | `CourseSelection.tsx`、`App.tsx` |
| 預選與志願 | POST | `/me/plan/submit` | 送出志願登記，轉送校方選課系統分發 | FR-09 | `schedule.ts allocate()` |
| 候補 | POST | `/courses/{courseId}/waitlist` | 額滿課程登記候補 | FR-07 | `waitlist.ts initialAhead()` |
| 候補 | DELETE | `/courses/{courseId}/waitlist` | 取消候補 | FR-07 | `App.tsx` |
| 候補 | GET | `/me/waitlist` | 我的候補清單與目前順位 | FR-07 | `App.tsx`、`CourseSelection.tsx` |
| 候補 | POST | `/internal/seat-released` | 校方選課系統通知名額釋出（Webhook），系統依序遞補 | FR-07 | `waitlist.ts backfillBlock()`、`BackfillResultModal.tsx` |
| 畢業審查 | GET | `/me/graduation-audit` | 依已修課程與本學期課表計算各類學分缺額 | FR-04 | `audit.ts buildAudit()`、`graduation.ts` |
| 教室與路線 | GET | `/rooms/{roomCode}` | 教室所在大樓、樓層與地圖座標 | FR-08 | `campus.ts parseRoom()`、`CAMPUS_BUILDINGS` |
| 教室與路線 | GET | `/routes/walking` | 兩間教室間的步行路線與時間，判斷下課是否來得及 | FR-08 | `campus.ts walkRoute()`、`levelOf()` |
| 個人資料 | GET | `/me` | 目前登入者的帳號與學籍資料 | FR-02 | `StudentAccountCenter.tsx`、`UserProfileModal.tsx` |
| 個人資料 | PATCH | `/me` | 修改自己的聯絡資料（姓名、系所與角色不能自己改） | FR-02 | `StudentAccountCenter.tsx`、`UserProfileModal.tsx` |
| 個人資料 | PUT | `/me/password` | 修改密碼（要先輸入目前的密碼） | FR-02 | `AccountSecurity.tsx`、`users.ts verifyAndHashNewPassword()` |
| 個人資料 | GET | `/me/favorites` | 我的收藏 | FR-05 | `App.tsx`、`CourseSelection.tsx` |
| 個人資料 | PUT | `/me/favorites/{courseId}` | 加入收藏（重複加入結果相同） | FR-05 | `App.tsx` |
| 個人資料 | DELETE | `/me/favorites/{courseId}` | 取消收藏 | FR-05 | `App.tsx` |
| 個人資料 | GET | `/me/search-history` | 最近 5 筆搜尋條件 | FR-02 | `RecentSearches.tsx` |
| 個人資料 | DELETE | `/me/search-history` | 清除搜尋紀錄 | FR-02 | `RecentSearches.tsx` |
| 個人資料 | GET | `/me/notifications` | 通知中心（分發、遞補、退選等結果，最近 20 則） | FR-07 | `NotificationModal.tsx` |
| 個人資料 | PATCH | `/me/notifications` | 全部標示為已讀 | FR-07 | `App.tsx markAllNotificationsRead()` |
| 管理端 | POST | `/admin/courses/import` | 批次匯入開課資料（CSV／JSON），先檢查再寫入 | ADM-01 | `courseImport.ts parseCourseImport()`、`AdminCourseImport.tsx` |
| 管理端 | GET | `/admin/courses/export` | 匯出全部開課資料，修改後可以再匯入 | ADM-01 | `courseCsv.ts coursesToCsv()`、`AdminCourseImport.tsx` |
| 管理端 | POST | `/admin/courses` | 新增課程 | ADM-02 | `CourseFormModal.tsx`、`createCourse.ts` |
| 管理端 | PUT | `/admin/courses/{courseId}` | 修改課程（時間、教室、名額、先修條件等） | ADM-02、ADM-04 | `CourseFormModal.tsx`、`prerequisite.ts` |
| 管理端 | DELETE | `/admin/courses/{courseId}` | 刪除課程 | ADM-02 | `AdminCourseManagement.tsx` |
| 管理端 | GET | `/admin/statistics` | 選課監控（開課數、名額、滿額率與熱門課程） | ADM-02 | `AdminAnalytics.tsx` |
| 管理端 | GET | `/admin/users` | 帳號列表 | ADM-03 | `AdminUserManagement.tsx` |
| 管理端 | POST | `/admin/users` | 建立帳號，回傳只顯示一次的臨時密碼 | ADM-03 | `UserFormModal.tsx`、`random.ts randomPassword()` |
| 管理端 | PATCH | `/admin/users/{userId}` | 修改帳號資料、角色，停用或啟用帳號 | ADM-03 | `AdminUserManagement.tsx`、`UserFormModal.tsx` |
| 管理端 | DELETE | `/admin/users/{userId}` | 刪除帳號（連同選課資料，無法復原） | ADM-03 | `AdminUserManagement.tsx` |
| 管理端 | POST | `/admin/users/{userId}/reset-password` | 重設密碼，產生只顯示一次的臨時密碼 | ADM-03 | `AdminUserManagement.tsx`、`random.ts randomPassword()` |

<!-- 端點表結束 -->

分享課表把課程編在網址的 `#share=` 裡，資料不會傳到伺服器，所以沒有對應的 API。
FR-06（響應式介面）是畫面需求，不需要 API。

## 3. 範例：加入預選

```http
POST /api/v1/me/plan/items
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Content-Type: application/json

{ "courseId": "22140014801220" }
```

成功時回傳 201 和更新後的課表。這門「健康照護資料處理」和已選上的「系統分析與設計」時間重疊，所以回傳：

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "code": "SCHEDULE_CONFLICT",
  "message": "與《系統分析與設計》週二第 6-7 節衝堂",
  "details": { "conflictsWith": ["221400132013A0"] }
}
```

## 4. 範例：檢查匯入檔

```http
POST /api/v1/admin/courses/import?dryRun=true
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Content-Type: multipart/form-data; boundary=x
```

有任何一列不合格就整份不寫入，並回傳失敗明細表：

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "format": "CSV", "added": 0, "updated": 0, "same": 0,
  "issues": [
    { "line": 3, "id": "T2", "name": "", "reasons": ["缺少課程名稱"] }
  ],
  "ignoredHeaders": []
}
```

## 5. 錯誤格式與狀態碼

除了匯入檢查，錯誤都回傳 `{ code, message, details? }`。

| HTTP | code | 何時發生 |
|---|---|---|
| 400 | `VALIDATION_ERROR`、`INVALID_FILE` | 參數或上傳檔案格式錯誤 |
| 401 | `UNAUTHORIZED`、`INVALID_CREDENTIALS` | 未帶權杖、權杖過期、簽章不符；帳號或密碼錯誤 |
| 403 | `FORBIDDEN`、`ACCOUNT_SUSPENDED` | 學生呼叫管理端 API；帳號已停用 |
| 404 | `NOT_FOUND` | 課程、教室或帳號不存在 |
| 409 | `SCHEDULE_CONFLICT`、`NOT_FULL`、`ALREADY_WAITLISTED` | 衝堂；課程還有名額；已經登記過候補 |
| 409 | `DUPLICATE_COURSE`、`DUPLICATE_ACCOUNT`、`HAS_ENROLLMENT`、`SELF_CHANGE` | 課程或帳號重複；課程已有學生；管理者停用或刪除自己 |
| 422 | `PREREQUISITE_NOT_MET`、`CREDIT_LIMIT_EXCEEDED`、`OFF_CAMPUS` | 不符合選課規則；教室不在校本部，無法估算路線 |
| 423 | `STAGE_CLOSED` | 選課階段已截止 |
| 429 | `RATE_LIMITED` | 短時間內請求太多次 |
| 500 | `INTERNAL_ERROR` | 伺服器錯誤，不回傳內部細節 |
