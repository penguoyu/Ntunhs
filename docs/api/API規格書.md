# API 規格書

完整機器可讀版本：[openapi.yaml](openapi.yaml)（OpenAPI 3.0.3，可貼到 <https://editor.swagger.io> 檢視，已通過格式驗證）。

## 1. 總覽

| 項目 | 內容 |
|---|---|
| 基底網址 | `https://course.ntunhs.edu.tw/api/v1`（規劃） |
| 認證 | OAuth 2.0 授權碼流程 + PKCE，取得 JWT 後放在 `Authorization: Bearer <JWT>` |
| 權限 | 學生可呼叫 `/courses`、`/me/*`；`/admin/*` 需要 `role=admin` |
| 格式 | JSON（UTF-8），時間為 ISO 8601，學期代碼 4 碼（`1151` = 115 學年度第 1 學期） |
| 實作狀態 | 原型為純前端，每支 API 的邏輯已在瀏覽器內實作（表中「原型程式」欄），正式上線改由伺服器提供 |

## 2. 端點一覽

| 分類 | 方法 | 路徑 | 用途 | 需求 | 原型程式 |
|---|---|---|---|---|---|
| 認證 | GET | `/oauth2/authorize` | 取得授權碼（PKCE） | FR-02 | `mockOAuth.ts authorize()` |
| 認證 | POST | `/oauth2/token` | 授權碼換 JWT | FR-02 | `mockOAuth.ts exchangeToken()` |
| 課程查詢 | GET | `/courses` | 關鍵字搜尋與篩選，回傳衝堂／先修標示 | FR-01 | `CourseSelection.tsx`、`schedule.ts` |
| 課程查詢 | GET | `/courses/{courseId}` | 課程詳情 | FR-01 | `CourseDetailModal.tsx` |
| 課程查詢 | GET | `/courses/{courseCode}/history` | 110～114 歷年開課 | FR-01 | `pastCourses.ts` |
| 預選與志願 | GET | `/me/plan` | 我的預選課表 | FR-05 | `studentPlans.ts` |
| 預選與志願 | POST | `/me/plan/items` | 加入預選（檢查衝堂、先修、25 學分） | FR-05 | `schedule.ts` |
| 預選與志願 | DELETE | `/me/plan/items/{courseId}` | 移除預選／退選 | FR-05 | `App.tsx` |
| 預選與志願 | PUT | `/me/plan/priorities` | 調整志願序 | FR-06 | `App.tsx` |
| 預選與志願 | POST | `/me/plan/submit` | 送出志願、轉送校方分發 | FR-06 | `schedule.ts allocate()` |
| 候補 | POST | `/courses/{courseId}/waitlist` | 登記候補 | FR-07 | `waitlist.ts` |
| 候補 | DELETE | `/courses/{courseId}/waitlist` | 取消候補 | FR-07 | `App.tsx` |
| 候補 | GET | `/me/waitlist` | 我的候補順位 | FR-07 | `App.tsx` |
| 候補 | POST | `/internal/seat-released` | 校方通知名額釋出，自動遞補 | FR-07 | `waitlist.ts backfillBlock()` |
| 畢業審查 | GET | `/me/graduation-audit` | 各類學分缺額 | FR-03、FR-04 | `audit.ts buildAudit()` |
| 教室與路線 | GET | `/rooms/{roomCode}` | 教室大樓、樓層、座標 | FR-08 | `campus.ts parseRoom()` |
| 教室與路線 | GET | `/routes/walking` | 兩教室步行時間與路線 | FR-08 | `campus.ts walkRoute()` |
| 個人紀錄 | GET／DELETE | `/me/search-history` | 最近 5 筆搜尋 | FR-01 | `RecentSearches.tsx` |
| 個人紀錄 | GET | `/me/notifications` | 通知中心 | FR-07 | `NotificationModal.tsx` |
| 個人紀錄 | PATCH | `/me/notifications/{id}` | 標示已讀 | FR-07 | `App.tsx` |
| 管理端 | POST | `/admin/courses/import` | CSV／JSON 批次匯入（先預覽差異） | ADM-01 | `courseCsv.ts`、`AdminCourseImport.tsx` |
| 管理端 | POST | `/admin/courses` | 新增課程 | ADM-02 | `AdminCourseManagement.tsx` |
| 管理端 | PUT／DELETE | `/admin/courses/{courseId}` | 修改／刪除課程 | ADM-02 | `AdminCourseManagement.tsx` |
| 管理端 | GET | `/admin/users` | 帳號列表 | ADM-03 | `AdminUserManagement.tsx` |
| 管理端 | PATCH | `/admin/users/{userId}` | 停用／啟用、變更角色 | ADM-03 | `AdminUserManagement.tsx` |

## 3. 範例：加入預選

```http
POST /api/v1/me/plan/items
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9...
Content-Type: application/json

{ "courseId": "1151-IM301" }
```

成功（201）回傳更新後的課表；與已排課程衝堂時：

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "code": "SCHEDULE_CONFLICT",
  "message": "與「資料結構」週二 3-4 節衝堂",
  "details": { "conflictsWith": ["1151-IM205"] }
}
```

## 4. 錯誤格式與狀態碼

所有錯誤都回傳 `{ code, message, details? }`。

| HTTP | code | 何時發生 |
|---|---|---|
| 400 | `VALIDATION_ERROR`、`INVALID_FILE` | 參數或上傳檔案格式錯誤 |
| 401 | `UNAUTHORIZED` | 未帶權杖、權杖過期、簽章不符 |
| 403 | `FORBIDDEN` | 學生呼叫管理端 API |
| 404 | `NOT_FOUND` | 課程、教室或帳號不存在 |
| 409 | `SCHEDULE_CONFLICT`、`NOT_FULL`、`ALREADY_WAITLISTED`、`DUPLICATE_COURSE`、`HAS_ENROLLMENT` | 與現有資料衝突 |
| 422 | `PREREQUISITE_NOT_MET`、`CREDIT_LIMIT_EXCEEDED`、`OFF_CAMPUS` | 不符合選課規則 |
| 423 | `STAGE_CLOSED` | 選課階段已截止 |
| 429 | `RATE_LIMITED` | 尖峰時段請求過多（NFR 效能需求） |
| 500 | `INTERNAL_ERROR` | 伺服器錯誤，不回傳內部細節 |
