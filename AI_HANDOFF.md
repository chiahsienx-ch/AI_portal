# AI_HANDOFF.md — 公司內網地端模型專用交接手冊（V2.0）

> **給接手這份專案的公司地端 AI 模型**：
> 請以**最小改動原則**作業。前端介面（`portal/`）已經全部完工，你**不需要、也不應該修改任何前端程式碼**。
> 你的任務只有一件事：**依照下方 Phase 1 → Phase 4 逐步接上公司內網的真實資料來源，並輸出符合 `schemas/*.schema.json` 的標準 UTF-8 JSON 檔案至 `data/`。**

---

## 一、資安紅線與不可違反規則（DO NOT TOUCH）

1. **嚴格純內網運行**：
   - `scripts/serve.ps1` 僅允許綁定 `127.0.0.1`，嚴禁改為 `0.0.0.0` 或對外開放。
   - `aiBrain.endpoint` **僅允許本機或公司內網私有位址**（`127.0.0.1`、`localhost`、`10.x.x.x`、`172.16-31.x.x`、`192.168.x.x`、`*.internal`、`*.local`），`scripts/common_io.ps1` 的 `Test-IsIntranetEndpoint` 會自動阻擋所有外網端點，嚴禁移除該檢查。
   - 禁止引入任何外部雲端 AI 服務、外部 CDN、npm 套件或未經核准的下載指令。
2. **禁止修改的資料夾（READ-ONLY / FORBIDDEN）**：
   - `portal/`（所有 HTML / CSS / JS 皆已完工並與資料完全解耦，**禁止修改**）
   - `schemas/`（標準 JSON 合約，**禁止修改**）
3. **檔案寫入規則**：
   - 所有輸出至 `data/*.json` 的腳本，**必須**呼叫 `scripts/common_io.ps1` 的 `Write-Utf8Atomic`（先寫 `.tmp` 再原子替換），避免前端輪詢時讀到半截 JSON。
   - 寫回公司 Obsidian 時，**只能使用 `scripts/append_obsidian_log.ps1` 純附加**至指定的 `AI_Portal_DevLog.md` 或 `AI_Portal_Insights.md`，**嚴禁覆寫或刪除使用者既有筆記**。
4. **每次改完必做驗證與紀錄**：
   - 執行 `powershell -ExecutionPolicy Bypass -File scripts\validate_data.ps1`（或 `python scripts\validate_data.py`），確認出現 `ALL DATA CONTRACTS PASSED!`。
   - 執行 `log_dev.bat` 將本階段完成事項寫回公司 Obsidian 開發日誌。

---

## 二、檔案權限地圖（File Map）

| 路徑 | 權限 | 說明 |
| :--- | :--- | :--- |
| `portal/**` | **禁止修改** | 前端座艙（多色自動擴展 3D 知識星雲、AI 助理定期報告、統一動態流、45° 電路、三頁籤底部面板） |
| `schemas/*.schema.json` | **禁止修改** | 5 份標準 JSON 合約（供驗證腳本檢核） |
| `scripts/common_io.ps1` | **禁止修改** | 原子寫檔、TLS 1.2、純內網端點白名單、通用地端 LLM 回應解析 |
| `scripts/serve.ps1` | **僅可讀** | 零相依 Windows 本機 HTTP 伺服器與背景排程（改埠請改 `config/portal.config.json`） |
| `config/portal.config.json` | **可修改** | 填入公司 Obsidian 路徑、內網地端模型端點、排程時段與關鍵字脈絡 |
| `data/links.json` | **可修改** | 左右雙側工具連結（`rail: "left"` / `"right"`） |
| `scripts/sync_email_template.ps1` | **可修改** | 在 `LOCAL AI EDIT ZONE` 填入公司 Email 來源（Outlook COM / 內網 API / 投遞資料夾） |
| `scripts/sync_teams_template.ps1` | **可修改** | 在 `LOCAL AI EDIT ZONE` 填入公司 Teams 來源（投遞資料夾 / Power Automate 匯出 / 內網匯出） |
| `inbox_drop/{email,teams}/` | **免寫程式備援** | 若公司鎖死 API，直接丟 `.eml` / `.csv` / `.txt` / `.md` / `.json` 進來即可自動解析 |

---

## 三、四階段交接流程（每次只餵 2~3 份檔案給地端模型）

> 為了避免較小參數的地端模型遺漏規則或失焦，**請嚴格分 4 個階段進行，每次只提供該階段指定的檔案**。

### Phase 1：環境盤點與接通公司 Obsidian（含寫回日誌）
- **先由使用者在 Windows 執行**：雙擊 `probe_env.bat`，會於專案根目錄產出 `ENV_REPORT.md`。
- **只餵給地端模型的檔案**：
  1. `ENV_REPORT.md`
  2. `config/portal.config.json`
  3. `schemas/obsidian.schema.json`
- **可直接複製貼上給地端模型的指令**：
  ```text
  請閱讀 ENV_REPORT.md 與 config/portal.config.json。
  規則：絕對不要修改 portal/ 與 schemas/。
  任務：
  1. 將 config/portal.config.json 中的 obsidian.vaultPath 改為我公司電腦真實的 Obsidian Vault 路徑。
  2. 確認 obsidian.devLogFile、obsidian.aiNotesFile 與 threadKeywords 符合我的專案脈絡。
  3. 幫我檢查執行 sync_all.bat 後，data/obsidian.json 是否符合 schemas/obsidian.schema.json。
  4. 驗證通過後，提供一行 log_dev.bat 指令把 Phase 1 結果寫回我的公司 Obsidian 開發日誌。
  ```
- **驗收方式**：執行 `sync_all.bat` → 執行 `scripts\validate_data.ps1` → 執行 `log_dev.bat "Phase 1 完成" "已接通公司 Obsidian Vault 與 DevLog 寫回"`。

### Phase 2：設定左右工具連結與串接公司 Email / Teams
- **策略優先順序（依 `ENV_REPORT.md` 擇一，不強求高權限 API）**：
  - **方案 A（零程式最穩）**：將公司信件或 Teams 訊息貼到座艙底部「`⚡ 貼入 / 寫回`」頁籤，或把 `.eml` / `.csv` / `.txt` / `.json` 丟進 `inbox_drop/email/` 與 `inbox_drop/teams/`（`sync_drop_inbox.ps1` 會自動解析）。
  - **方案 B（本機 Outlook COM）**：若 `ENV_REPORT.md` 顯示 Classic Outlook COM 可用，請地端模型在 `scripts/sync_email_template.ps1` 的 `LOCAL AI EDIT ZONE` 填入唯讀讀取最近 20 封信件的邏輯。
  - **方案 C（內網匯出 / 企業內部介面）**：若公司有內網匯出檔案或經核准的內網端點，請填入 `sync_email_template.ps1` / `sync_teams_template.ps1`。
- **只餵給地端模型的檔案**：
  1. `schemas/email.schema.json` 與 `schemas/teams.schema.json`（擇一階段處理更穩）
  2. `scripts/sync_email_template.ps1`（或 `scripts/sync_teams_template.ps1`）
  3. `data/links.json`（替換為公司內網常用網址）
- **可直接複製貼上給地端模型的指令**：
  ```text
  規則：嚴禁修改 portal/、schemas/、scripts/common_io.ps1；所有輸出必須使用 Write-Utf8Atomic。
  任務：
  1. 只修改 scripts/sync_email_template.ps1 中的 LOCAL AI EDIT ZONE，實作 [填入方案：Outlook COM 唯讀 / 讀取指定匯出檔]，並嚴格依照 schemas/email.schema.json 輸出至 data/email.json。
  2. 依照 config/portal.config.json 的 threadKeywords 自動填寫每筆資料的 thread 欄位。
  3. 更新 data/links.json 為我提供的公司內網工具連結，並保留 rail ("left"/"right")、thread 與 tags 欄位以便前端自動繪製 45° 電路關聯。
  ```
- **驗收方式**：執行 `sync_all.bat` → 執行 `scripts\validate_data.ps1` → 執行 `log_dev.bat "Phase 2 完成" "已串接公司 Email/Teams 與內網工具連結"`。

### Phase 3：接通公司內網地端 AI 模型（AI 助理定期報告 + 對話）
- **只餵給地端模型的檔案**：
  1. `config/portal.config.json`
  2. `scripts/sync_ai_brain.ps1`
  3. `schemas/brain.schema.json`
- **可直接複製貼上給地端模型的指令**：
  ```text
  規則：嚴格限用公司內網或本機推論端點，不得使用任何外網或外部雲端服務。
  任務：
  1. 更新 config/portal.config.json 的 aiBrain 區塊：
     - enabled 設為 true
     - endpoint 填入公司內網地端模型端點（例如 http://127.0.0.1:11434/v1/chat/completions 或內網推論伺服器位址）
     - model 填入實際模型名稱
     - scheduleTimes 依需求設定每日自動彙整報告時段（預設 ["08:30", "13:30", "17:30"]）
     - 若需金鑰，只填 apiKeyEnv 環境變數名稱，絕對不要把金鑰明碼寫進檔案
  2. 保留 minBriefIntervalMinutes (15) 與 onlyRunWhenDataChanged (true) 節流保護，避免過度消耗內網算力。
  3. 測試執行 powershell -ExecutionPolicy Bypass -File scripts\sync_ai_brain.ps1 -Force，確認 data/brain.json 正確產出最新一期 editions[] 並通過 validate_data.ps1。
  ```
- **驗收方式**：執行 `scripts\sync_ai_brain.ps1 -Force` → 執行 `scripts\validate_data.ps1` → 執行 `log_dev.bat "Phase 3 完成" "已接通內網地端模型並驗證定期報告與對話"`。

### Phase 4：啟動常駐座艙與日常檢核
- 雙擊 `start_portal.bat` 啟動 `http://127.0.0.1:8765/portal/index.html`。
- 確認畫面左上角顯示 `LIVE`（且不再出現「範例資料」提示）。
- 測試：
  1. 切換左側 **「✦ 知識星雲」** 的 `脈絡 / 分組 / 標籤 / 來源`，確認會依 Obsidian 真實資料夾與 `#tags` 自動擴展多色星雲，且滑過工具連結時 45° 電路僅連線真實關聯項目。
  2. 檢視右上 **「✦ AI 助理定期報告」** 的下次排程倒數、切換不同期別報告，並測試按「存進筆記」一鍵寫回公司 Obsidian。
  3. 打開底部「✦ 地端大腦對話」提問，並測試將回覆寫回 `AI_Portal_Insights.md`。
- 最後執行：`log_dev.bat "Phase 4 上線完成" "公司 Windows 環境全面驗收通過"`。

---

## 四、六大模組標準 Input / Output 規格與完整 JSON 範例

> 所有檔案編碼統一為 **UTF-8（無 BOM）**，時間格式統一為 **ISO-8601（例如 `2026-12-07T20:30:00+08:00`）**。
> **關聯鍵規則**：跨模組的 `thread`（需對應 `meta.json` 中的 `threads[].id`）、Obsidian 的 `folder`、`wikiLinks` 與 `tags` 是前端 3D 多色知識星雲自動擴展與 45° 電路連線的唯一真實依據。

### 模組 1：`data/obsidian.json`（對應 `schemas/obsidian.schema.json`）
- **Input**：公司 Obsidian Vault 內的 `.md` 筆記（由 `scripts/sync_obsidian.ps1` 或 `.py` 唯讀掃描）。
- **Output 必填欄位**：`source` (`"obsidian"`), `updatedAt`, `status` (`"ok"|"demo"|"error"`), `vaultName`, `stats` (`totalNotes`, `openTasks`, `updatedToday`), `items[]`。
- **可複製 JSON 範例**：
```json
{
  "source": "obsidian",
  "updatedAt": "2026-12-07T20:28:00+08:00",
  "status": "ok",
  "vaultName": "CompanyVault",
  "stats": { "totalNotes": 120, "openTasks": 4, "updatedToday": 3 },
  "items": [
    {
      "id": "obs-001",
      "title": "Q4 版本交付檢核清單",
      "folder": "10_Projects/Q4_Release",
      "updatedAt": "2026-12-07T18:20:00+08:00",
      "summary": "整理上線前驗收項目與壓測簽核狀態。",
      "content": "完整筆記純文字或 Markdown 摘要...",
      "tags": ["Q4", "Release", "里程碑"],
      "wikiLinks": ["AI Portal 架構紀錄"],
      "thread": "q4-release",
      "pinned": true,
      "tasks": [
        { "text": "確認 UAT 測試帳號清單", "done": false },
        { "text": "完成壓測環境建置", "done": true }
      ],
      "url": "obsidian://open?vault=CompanyVault&file=10_Projects%2FQ4_Release%2FChecklist"
    }
  ]
}
```

### 模組 2：`data/email.json`（對應 `schemas/email.schema.json`）
- **Input**：公司信箱唯讀匯出、Classic Outlook COM、`inbox_drop/email/` 檔案或前端快速貼入。
- **Output 必填欄位**：`source` (`"email"`), `updatedAt`, `status`, `unreadCount`, `items[]`（每筆必含 `id`, `subject`, `sender`, `receivedAt`, `unread`, `priority`, `actionRequired`, `summary`）。
- **可複製 JSON 範例**：
```json
{
  "source": "email",
  "updatedAt": "2026-12-07T20:29:00+08:00",
  "status": "ok",
  "unreadCount": 1,
  "items": [
    {
      "id": "mail-001",
      "subject": "[Action Required] Q4 UAT 驗收名單確認",
      "sender": "Evelyn Wu <evelyn.wu@company.internal>",
      "receivedAt": "2026-12-07T17:40:00+08:00",
      "unread": true,
      "priority": "high",
      "actionRequired": true,
      "summary": "請於明日 14:00 前確認 UAT 測試帳號清單。",
      "body": "完整信件內文...",
      "tags": ["Q4", "UAT"],
      "thread": "q4-release",
      "url": "https://outlook.office.com/mail/"
    }
  ]
}
```

### 模組 3：`data/teams.json`（對應 `schemas/teams.schema.json`）
- **Input**：Teams 匯出紀錄、`inbox_drop/teams/` 檔案或前端快速貼入。
- **Output 必填欄位**：`source` (`"teams"`), `updatedAt`, `status`, `unreadMentions`, `items[]`（每筆必含 `id`, `channel`, `sender`, `timestamp`, `mentionedMe`, `summary`）。
- **可複製 JSON 範例**：
```json
{
  "source": "teams",
  "updatedAt": "2026-12-07T20:29:30+08:00",
  "status": "ok",
  "unreadMentions": 1,
  "items": [
    {
      "id": "teams-001",
      "channel": "Core-Eng / AI 工具導入",
      "sender": "Claire Chen",
      "timestamp": "2026-12-07T20:02:00+08:00",
      "mentionedMe": true,
      "summary": "@Mason 明天 10:00 同步工作 Portal 進度。",
      "tags": ["AI-Portal", "每週同步"],
      "thread": "ai-portal",
      "url": "https://teams.microsoft.com/"
    }
  ]
}
```

### 模組 4：`data/links.json`（對應 `schemas/links.schema.json`）
- **Input**：使用者手動維護的公司內網系統、儀表板、文件庫與日常工具連結。
- **Output 必填欄位**：`source` (`"links"`), `updatedAt`, `status`, `categories[]`（支援 `rail: "left" | "right"`，每筆連結含 `id`, `title`, `subtitle`, `url`, `icon`, `accent`, `thread`, `tags`）。
- **可用 `icon` 值**：`mail`, `teams`, `note`, `spark`, `shield`, `board`, `rocket`, `pulse`, `book`, `layers`。
- **可複製 JSON 範例**：
```json
{
  "source": "links",
  "updatedAt": "2026-12-07T20:20:00+08:00",
  "status": "ok",
  "categories": [
    {
      "id": "core",
      "name": "日常核心入口",
      "rail": "left",
      "items": [
        {
          "id": "link-001",
          "title": "Outlook Web",
          "subtitle": "公司信箱與行事曆",
          "url": "https://outlook.office.com/",
          "icon": "mail",
          "accent": "orange",
          "thread": "ai-portal",
          "tags": ["Email", "日常"]
        }
      ]
    },
    {
      "id": "projects",
      "name": "專案與維運系統",
      "rail": "right",
      "items": [
        {
          "id": "link-005",
          "title": "Q4 專案看板",
          "subtitle": "里程碑與任務追蹤",
          "url": "https://example.internal/jira/q4",
          "icon": "board",
          "accent": "blue",
          "thread": "q4-release",
          "tags": ["Q4", "里程碑"]
        }
      ]
    }
  ]
}
```

### 模組 5：`data/meta.json`
- **Input**：由 `scripts/run_all_sync.ps1` 在每次同步後自動更新 `lastFullSync`；`threads[]` 定義工作脈絡分類。
- **可複製 JSON 範例**：
```json
{
  "portalName": "ORBITAL // WORKSPACE",
  "environment": "local",
  "pollIntervalSec": 30,
  "lastFullSync": "2026-12-07T20:30:00+08:00",
  "threads": [
    { "id": "ai-portal", "label": "AI Portal 建置", "accent": "orange", "description": "地端模型整合與標準 JSON 規格" },
    { "id": "q4-release", "label": "Q4 版本交付", "accent": "blue", "description": "里程碑檢核與上線前置作業" },
    { "id": "ops-monitor", "label": "維運與自動化", "accent": "orange", "description": "排程檢查與告警追蹤" }
  ]
}
```

### 模組 6：`data/brain.json`（對應 `schemas/brain.schema.json`）
- **Input**：由 `scripts/sync_ai_brain.ps1` 讀取 `obsidian.json`、`email.json`、`teams.json` 與公司 Obsidian 外部記憶筆記後生成（內建 15 分鐘冷卻與資料未變動不重跑節流，且支援純規則引擎備援）。每次排程執行會自動將新一期報告置頂加入 `editions[]`（保留最新 5 期）。
- **Output 必填欄位**：`source` (`"brain"`), `updatedAt`, `status`, `model`, `headline`, `brief`, `focusThread`, `scheduleSlot`, `scheduleTimes[]`, `memoryCount`, `editions[]`（早／午／晚定期報告歷史期別）, `pulseCards[]`（最多 4 張追蹤提醒，`dotType`: `"urgent"|"sync"|"risk"|"memory"`）, `priorities[]`。
- **可複製 JSON 範例**：
```json
{
  "source": "brain",
  "updatedAt": "2026-12-07T20:30:00+08:00",
  "status": "ok",
  "model": "qwen2.5:7b-instruct",
  "scheduleSlot": "排程 08:30 / 13:30 / 17:30",
  "scheduleTimes": ["08:30", "13:30", "17:30"],
  "memoryCount": 4,
  "headline": "晚間收尾整理：優先回覆 IT 核准回條並確認 Q4 UAT 名單。",
  "brief": "1. IT 本機測試核准回條需今日回覆。\n2. Q4 UAT 名單明日 14:00 截止。",
  "focusThread": "ai-portal",
  "editions": [
    {
      "id": "ed-20261207-1730",
      "slot": "17:30",
      "label": "晚間收尾報告",
      "generatedAt": "2026-12-07T17:30:00+08:00",
      "sourceStats": "彙整 4 篇筆記 · 4 封信件 · 4 則 Teams",
      "summary": "IT 已核准本機測試埠 127.0.0.1:8765，建議下班前回覆回條並對齊 UAT 名單。",
      "bullets": [
        {
          "tag": "需回覆",
          "text": "回覆 Alex 的本機開發與唯讀同步安全檢核回條。",
          "targetSource": "email",
          "targetId": "mail-001",
          "thread": "ai-portal"
        }
      ]
    }
  ],
  "pulseCards": [
    {
      "id": "pulse-001",
      "dotType": "urgent",
      "category": "主動待辦提醒",
      "title": "回覆 IT 本機測試環境檢核回條",
      "insight": "已核准 127.0.0.1:8765，回覆後即可啟用正式環境。",
      "memoryRef": "記憶《JSON 介面契約與輪詢規劃》",
      "targetSource": "email",
      "targetId": "mail-001",
      "thread": "ai-portal"
    }
  ],
  "priorities": [
    {
      "title": "回覆 IT 核准回條",
      "reason": "Email 標記高優先需處理",
      "targetSource": "email",
      "targetId": "mail-001",
      "thread": "ai-portal"
    }
  ]
}
```

---

## 五、Windows 企業環境常見排錯表

| 症狀 | 可能原因 | 解法 |
| :--- | :--- | :--- |
| 雙擊 `start_portal.bat` 顯示埠口被佔用 | `8765` 埠已被其他程式使用 | 修改 `config/portal.config.json` 的 `portal.port`（例如改為 `8766`）再重啟 |
| PowerShell 顯示「已停用執行指令碼」 | 公司群組原則鎖定 ExecutionPolicy | 本專案所有 `.bat` 皆已內建 `-ExecutionPolicy Bypass`，請透過 `.bat` 啟動，無需系統管理員權限 |
| 畫面左上角仍顯示 `PREVIEW` | 直接雙擊打開了 `portal/index.html`（`file://`） | 請改為雙擊根目錄的 `start_portal.bat`，透過 `http://127.0.0.1:8765/portal/index.html` 開啟 |
| 對話框提示 `blocked_external` | `aiBrain.endpoint` 填入了非內網網址 | 僅可使用 `127.0.0.1`、`localhost` 或公司內網私有 IP / 內網網域 |
| 中文出現亂碼 | 地端模型改寫腳本時用了系統預設 ANSI 編碼 | 確保所有寫檔都呼叫 `Write-Utf8Atomic`（UTF-8 無 BOM） |
| 寫回公司 Obsidian 顯示失敗 | 尚未於 `config/portal.config.json` 設定真實 `obsidian.vaultPath` | 先完成 Phase 1，填入存在的本機資料夾路徑並重試 |
