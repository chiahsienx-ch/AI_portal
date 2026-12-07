# ORBITAL // WORKSPACE（V2.0）

專為**高資安限制之公司 Windows 內網電腦**打造的零相依、純靜態、100% 真實資料驅動個人工作入口座艙。

- **零建置、免管理員權限**：純 HTML / CSS / Vanilla JS + Windows 內建 PowerShell 5.1，無需 Node.js、npm 或外部 CDN。
- **100% 純內網安全**：本機伺服器嚴格綁定 `127.0.0.1`，所有內建 AI 呼叫皆受內網白名單保護，絕不外送資料至外部雲端服務。
- **大道至簡視覺設計**：深空午夜藍（Midnight Navy）× 電光寶藍（Sapphire）× 熔岩暗橘（Solar Orange），單頁零捲動座艙。**移除所有虛構圖表與裝飾雜訊**，每一個星環比例、每一條 45° 電路脈絡、每一張 PULSE 主動卡片皆對應真實資料。

---

## 座艙核心架構

```text
頂部精簡指揮列：品牌 / 即時時鐘 / LIVE 狀態 / 3 項真實 KPI (資料・待辦・關聯) / 搜尋 / 輪詢 / 動態節能切換 / 同步
├── 左側欄 (LEFT DECK)   ：日常核心工具連結（帶呼吸電路端點）
├── 中央主舞台
│   ├── 左 42% ◎ 知識星環：1,800 粒子 3D 環面，橘藍比例與外輻線完全由真實脈絡與待辦熱度驅動
│   └── 右 58% 雙層配置
│       ├── 上 ✦ PULSE 主動助理：排程摘要、Obsidian 外部記憶引用、2×2 主動提示卡（支援當日 ✓ 收起與復原）
│       └── 下 ◈ 統一事項與動態流：合併 Obsidian 筆記、Email 信件、Teams 訊息與脈絡篩選
├── 右側欄 (RIGHT DECK)  ：專案與維運系統連結（帶呼吸電路端點）
└── 底部三頁籤展開艙      ：事項細節 ｜ ✦ 地端大腦對話（一鍵寫回公司 Obsidian）｜ ⚡ 快速貼入 / 寫回日誌
```

---

## 快速體驗與公司部署

### 1. 本機立即預覽（Mac / Windows 皆可）
直接用瀏覽器開啟 [`portal/index.html`](./portal/index.html) 即可在離線 `PREVIEW` 模式體驗完整介面、3D 知識星環、45° 真實資料電路與互動功能。

### 2. 公司 Windows 電腦四階段啟動
1. **環境盤點**：雙擊 [`probe_env.bat`](./probe_env.bat) 產出 `ENV_REPORT.md`。
2. **依手冊交接給公司地端模型**：打開 [`AI_HANDOFF.md`](./AI_HANDOFF.md)，依照 **Phase 1 → Phase 4** 逐步接通公司 Obsidian、Email/Teams（支援 `inbox_drop/` 零 API 備援與快速貼入）與內網地端模型。
3. **驗證資料合約**：執行 `powershell -ExecutionPolicy Bypass -File scripts\validate_data.ps1`（或 `python scripts\validate_data.py`）。
4. **啟動日常座艙**：雙擊 [`start_portal.bat`](./start_portal.bat)，自動開啟 `http://127.0.0.1:8765/portal/index.html` 並啟用背景輪詢與定時主動簡報。

---

## 目錄結構

```text
AI_portal/
├── start_portal.bat          # 一鍵啟動 Windows 本機伺服器並開啟瀏覽器
├── probe_env.bat             # 環境自動盤點（產出 ENV_REPORT.md）
├── sync_all.bat              # 手動觸發全來源資料同步
├── log_dev.bat               # 快速附加開發進度至公司 Obsidian DevLog
├── AI_HANDOFF.md             # 給公司地端 AI 模型的四階段交接手冊與 6 模組規格
├── config/
│   └── portal.config.json    # 本機埠口、Obsidian 路徑、內網地端模型與節流設定
├── schemas/                  # 5 份標準 JSON 合約（前端與資料來源完全解耦）
├── data/                     # 即時 JSON 資料與離線預覽快照 (fallback-data.js)
├── inbox_drop/               # 公司鎖死 API 時的免寫程式投遞箱 (.eml/.csv/.txt/.json)
├── scripts/                  # PowerShell / Python 同步腳本、原子寫檔與合約驗證器
└── portal/                   # 零相依極簡深空前端座艙（地端模型禁止修改）
```
