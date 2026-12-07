# ORBITAL // WORKSPACE（V2.0）

專為**高資安限制之公司 Windows 內網電腦**打造的零相依、純靜態、100% 真實資料驅動個人工作入口座艙。

> **給接手部署的公司地端 AI 模型（請優先閱讀本節）**：
> 本專案採用 **「前端完全解耦 ＋ 標準 JSON 合約」** 架構。前端畫面（`portal/`）與本機伺服器（`scripts/serve.ps1`）皆已完工，**地端模型只需要負責修改設定檔與資料轉接腳本，輸出合法的 `data/*.json`，前端就會自動呈現在 3D 星雲、AI 助理定期報告與 45° 電路關聯中。**
> 完整四階段短指令與六大模組 JSON 範例另見 [`AI_HANDOFF.md`](./AI_HANDOFF.md)。

---

## 一、核心設計與安全邊界（地端模型必須遵守）

1. **零建置、免管理員權限**：純 HTML / CSS / Vanilla JS ＋ Windows 內建 PowerShell 5.1，嚴禁引入 Node.js、npm、外部 CDN 或未核准下載指令。
2. **100% 純內網安全**：
   - `scripts/serve.ps1` 僅綁定 `127.0.0.1`（禁止改為 `0.0.0.0`）。
   - `config/portal.config.json` 的 `aiBrain.endpoint` 僅允許本機或公司內網私有位址（`127.0.0.1`、`localhost`、`10.x.x.x`、`172.16-31.x.x`、`192.168.x.x`、`*.internal`、`*.local`），`scripts/common_io.ps1` 內建白名單檢查，**禁止移除**。
   - **禁止接入任何外部雲端 AI 服務或將公司資料送出內網**。
3. **禁止修改範圍（DO NOT TOUCH）**：
   - `portal/**`：前端座艙已完工並自動適應資料擴張，**不可修改**。
   - `schemas/**`：標準資料合約，**不可修改**。
   - `scripts/common_io.ps1`：內建 UTF-8 無 BOM 原子寫檔（`Write-Utf8Atomic`）、內網白名單與多格式地端 LLM 回應解析，**不可修改**。
4. **檔案保護原則**：
   - 所有輸出 `data/*.json` 的腳本必須呼叫 `Write-Utf8Atomic`，防止前端輪詢讀到半截檔案。
   - 寫回公司 Obsidian 一律僅透過 `scripts/append_obsidian_log.ps1` **純附加**至獨立日誌檔，**嚴禁覆寫或刪除使用者原筆記**。

---

## 二、座艙架構與資料流（端到端對應圖）

```text
[公司真實資料來源]                    [地端同步與排程層]                  [標準資料合約]             [純靜態前端座艙 portal/]
──────────────────                    ──────────────────                  ──────────────             ────────────────────────
Obsidian Vault (.md) ──────────────▶  scripts/sync_obsidian.ps1 (.py) ──▶ data/obsidian.json ──┐
Outlook COM / 匯出 / 投遞箱 ────────▶  scripts/sync_email_template.ps1 ──▶ data/email.json    ──┼──▶ ✦ 知識星雲 (4視角自動擴展7色)
Teams 匯出 / 投遞箱 / 快速貼入 ─────▶  scripts/sync_teams_template.ps1 ──▶ data/teams.json    ──┤    ✦ AI 助理定期報告 (早/午/晚報)
inbox_drop/{email,teams}/* ────────▶  scripts/sync_drop_inbox.ps1    ──▶ (合併入 email/teams)  ├──▶ ◈ 統一事項與動態流 (篩選/搜尋)
公司內網系統網址清單 ───────────────▶  手動/地端維護                  ──▶ data/links.json    ──┤    45° 真實資料電路脈絡
                                                                                               │
每日定時排程 (08:30/13:30/17:30) ───▶  scripts/serve.ps1 (背景計時)   ──▶ data/brain.json    ──┘    底部三頁籤：細節 / 對話 / 貼入寫回
  └─ 呼叫 scripts/sync_ai_brain.ps1（內網地端模型 + 15分鐘節流 + 規則引擎備援）
```

### 前端視覺與資料欄位的自動驅動規則（地端模型套用指南）
地端模型只要正確填入以下 JSON 欄位，前端就會**零改碼自動生效**：

| 前端視覺區塊 | 讀取的 JSON 檔案與欄位 | 自動擴展與連動效果 |
| :--- | :--- | :--- |
| **✦ 知識星雲（左 42%）** | `obsidian.json`（`folder`、`tags`、`wikiLinks`、`tasks`、`thread`）＋ `email.json` ＋ `teams.json` | 切換 **`脈絡 / 分組 / 標籤 / 來源`** 時，自動依真實資料夾與 `#tags` 動態長出 3D 星雲團塊、自動套用 7 色深空光譜與 3D 黃金球面擴張；`wikiLinks` 與共同 `tags` 自動拉出 3D 星座光橋；每筆真實項目皆為可點擊星點（`◆` 筆記、`●` 信件、`◎` Teams）。 |
| **✦ AI 助理定期報告（右上）** | `brain.json`（`scheduleTimes`、`editions[]`、`pulseCards[]`、`memoryCount`、`model`） | 依 `scheduleTimes` 即時顯示下次自動整理倒數；`editions[]` 保留最新 5 期早／午／晚報告可供切換，點任一重點條列或追蹤卡直達原始來源並可一鍵存進公司 Obsidian。 |
| **◈ 統一事項與動態流（右下）** | `obsidian.json` ＋ `email.json` ＋ `teams.json` ＋ `meta.json`（`threads[]`） | 自動依時間排序合併三來源，支援來源篩選、需處理篩選、脈絡篩選與 `Ctrl K` 全域搜尋。 |
| **左右工具欄 & 45° 電路** | `links.json`（`rail: "left" \| "right"`、`thread`、`tags`） | 僅在工具與事項**真實共享 `thread`、`tags` 或來源**時繪製 45° 電路與訊號光點，絕不畫假線。 |
| **底部三頁籤展開艙** | 本機 API：`POST /api/ai/chat`、`POST /api/ingest`、`POST /api/obsidian/append`、`POST /api/ai/brief`、`POST /api/sync` | 支援內網地端模型對話（附規則引擎備援）、無 API 時快速貼入信件／Teams、以及純附加寫回公司 Obsidian。 |

---

## 三、公司 Windows 實作與套用四步驟（SOP）

### 步驟 0：本機離線預覽（確認介面正常）
在任何電腦直接用瀏覽器雙擊開啟 [`portal/index.html`](./portal/index.html)，畫面左上角顯示 `PREVIEW` 即代表離線快照運作正常。

### 步驟 1：環境盤點（先由使用者執行）
在公司 Windows 電腦雙擊 [`probe_env.bat`](./probe_env.bat)，腳本會自動檢測 PowerShell/Python 版本、Obsidian 路徑、Classic Outlook COM、OneDrive 與本機推論埠（`11434`/`1234`），並產出 `ENV_REPORT.md`（已加入 `.gitignore`，不會外流）。

### 步驟 2：修改設定檔 `config/portal.config.json`（Phase 1 & Phase 3）
地端模型依 `ENV_REPORT.md` 調整 [`config/portal.config.json`](./config/portal.config.json) 以下關鍵欄位：

```json
{
  "portal": {
    "host": "127.0.0.1",
    "port": 8765,
    "backgroundSyncSeconds": 60
  },
  "obsidian": {
    "vaultPath": "C:\\Users\\<你的帳號>\\Documents\\CompanyVault",
    "devLogFile": "AI_Portal_DevLog.md",
    "aiNotesFile": "AI_Portal_Insights.md",
    "maxItems": 40,
    "threadKeywords": {
      "ai-portal": ["portal", "local-ai", "json"],
      "q4-release": ["q4", "uat", "release"],
      "ops-monitor": ["維運", "排程", "告警"]
    }
  },
  "aiBrain": {
    "enabled": true,
    "allowIntranetOnly": true,
    "endpoint": "http://127.0.0.1:11434/v1/chat/completions",
    "model": "<填入公司內網實際模型名稱>",
    "apiKeyEnv": "",
    "scheduleTimes": ["08:30", "13:30", "17:30"],
    "minBriefIntervalMinutes": 15,
    "onlyRunWhenDataChanged": true
  }
}
```
> 若公司沒有架設內網地端 LLM，將 `aiBrain.enabled` 保持 `false` 即可；`sync_ai_brain.ps1` 會自動以內建**規則引擎**定時整理 `editions[]` 與 `pulseCards[]`，整套系統依然 100% 正常運作。

### 步驟 3：接通 Email / Teams 與公司連結（Phase 2）
依公司資安開放程度**擇一實作**（不需要強求管理員權限或外部 API）：
1. **免寫程式備援（任何公司環境都可用）**：
   - 直接將信件或 Teams 文字貼入座艙底部「`⚡ 貼入 / 寫回`」頁籤；或
   - 將 `.eml` / `.csv` / `.txt` / `.md` / `.json` 檔案丟進 `inbox_drop/email/` 與 `inbox_drop/teams/`，`scripts/sync_drop_inbox.ps1` 會自動解析並合併。
2. **本機／內網腳本整合**：
   - 只編輯 [`scripts/sync_email_template.ps1`](./scripts/sync_email_template.ps1) 與 [`scripts/sync_teams_template.ps1`](./scripts/sync_teams_template.ps1) 中標記 `LOCAL AI EDIT ZONE` 的區塊，呼叫 `Write-Utf8Atomic` 輸出至 `data/email.json` 與 `data/teams.json`。
3. **更新左右側系統連結**：
   - 編輯 [`data/links.json`](./data/links.json)，填入公司內網 Jira、Wiki、Grafana、Outlook、Teams 等網址，並填上 `rail`（`"left"` / `"right"`）、`thread` 與 `tags`。

### 步驟 4：強制驗證、寫回日誌與啟動（Phase 4）
每次修改完設定或同步腳本，**務必依序執行以下三個指令**：

```bat
:: 1. 執行全來源同步（含 Obsidian、Email、Teams、投遞箱、AI 定期報告）
sync_all.bat

:: 2. 驗證 5 份 JSON 是否 100% 符合 schemas/*.schema.json（必須看到 ALL DATA CONTRACTS PASSED!）
powershell -ExecutionPolicy Bypass -File scripts\validate_data.ps1

:: 3. 將本次實作進度純附加寫回公司 Obsidian 開發日誌
log_dev.bat "完成階段部署" "已驗證資料合約並啟動本機座艙"
```

驗證全數通過後，雙擊 [`start_portal.bat`](./start_portal.bat) 即啟動 `http://127.0.0.1:8765/portal/index.html`：
- 左上角自動由 `PREVIEW` 切換為 `LIVE`。
- 背景每 `60` 秒自動同步一次，並於 `scheduleTimes`（預設 `08:30 / 13:30 / 17:30`）自動觸發助理整理新一期定期報告。

---

## 四、檔案權限與目錄總覽

| 路徑 | 地端模型權限 | 用途 |
| :--- | :--- | :--- |
| `start_portal.bat` / `probe_env.bat` / `sync_all.bat` / `log_dev.bat` | 僅執行 | Windows 免權限一鍵啟動、盤點、同步、寫回日誌 |
| `AI_HANDOFF.md` | **必讀** | 四階段低幻覺短指令集、6 模組完整 JSON 範例與 Windows 排錯表 |
| `config/portal.config.json` | **可修改** | 埠口、Obsidian 路徑、脈絡關鍵字、內網 AI 端點與排程時段 |
| `data/links.json` / `data/meta.json` | **可修改** | 左右工具連結與工作脈絡（`threads`）定義 |
| `scripts/sync_email_template.ps1` / `sync_teams_template.ps1` | **可修改指定區** | 僅修改 `LOCAL AI EDIT ZONE` 接上公司真實來源 |
| `scripts/sync_obsidian.ps1` / `sync_obsidian.py` | 僅可讀（視需要微調） | 唯讀掃描 Obsidian Vault，擷取 `folder`、`#tags`、`[[wikiLinks]]` 與 `- [ ]` 待辦 |
| `scripts/sync_ai_brain.ps1` | 僅可讀（視需要微調） | 內網 AI 定期簡報生成器（15 分鐘冷卻＋變動觸發＋保留最新 5 期 `editions[]`） |
| `scripts/validate_data.ps1` / `validate_data.py` | 僅執行 | 驗證所有 `data/*.json` 合約合規性 |
| `inbox_drop/{email,teams}/` | 投遞箱 | 公司鎖死 API 時的免寫程式檔案匯入區 |
| `scripts/common_io.ps1` / `serve.ps1` | **禁止修改** | 原子寫檔、純內網安全白名單與 `127.0.0.1` 伺服器 |
| `schemas/**` / `portal/**` | **禁止修改** | 標準 JSON Schema 與完整極簡深空前端座艙 |
