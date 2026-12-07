/*
 * Offline fallback snapshot used when portal/index.html is opened directly via file://.
 * When launched via start_portal.bat (http://127.0.0.1:8765), live JSON polling overrides this automatically.
 */
window.PORTAL_FALLBACK_DATA = {
  meta: {
    portalName: "ORBITAL // WORKSPACE",
    environment: "demo",
    pollIntervalSec: 30,
    lastFullSync: "2026-12-07T20:30:00+08:00",
    threads: [
      { id: "ai-portal", label: "AI Portal 建置", accent: "orange", description: "地端模型整合、標準 JSON 規格與本機輪詢架構" },
      { id: "q4-release", label: "Q4 版本交付", accent: "blue", description: "里程碑檢核、跨部門對齊與上線前置作業" },
      { id: "ops-monitor", label: "維運與自動化", accent: "orange", description: "每日排程檢查、系統告警追蹤與例行報表" }
    ]
  },
  brain: {
    source: "brain",
    updatedAt: "2026-12-07T20:30:00+08:00",
    status: "demo",
    model: "local-rule-preview",
    scheduleSlot: "排程 08:30 / 13:30 / 17:30",
    scheduleTimes: ["08:30", "13:30", "17:30"],
    memoryCount: 4,
    headline: "晚間收尾整理：IT 測試環境已核准，優先回覆檢核回條並備妥明早 10:00 Claire 同步畫面。",
    brief: "結合 4 篇 Obsidian 外部記憶筆記與近期信件／Teams 動態：\n1. AI Portal 本機測試權限已核准，回覆檢核回條後即可在公司電腦啟用。\n2. Q4 交付 UAT 名單與壓測報告須於明日 14:00 前對齊簽核。\n3. 夜間批次排程已調整至 03:30 並恢復正常，明早 09:00 複查日誌即可。",
    focusThread: "ai-portal",
    editions: [
      {
        id: "ed-1730",
        slot: "17:30",
        label: "晚間收尾報告",
        generatedAt: "2026-12-07T17:30:00+08:00",
        sourceStats: "彙整 4 篇筆記 · 4 封信件 · 4 則 Teams",
        summary: "IT 已正式核准本機測試埠 127.0.0.1:8765，建議下班前回覆檢核回條，並預先確認 Q4 UAT 帳號名單。",
        bullets: [
          { tag: "需回覆", text: "Alex 核准本機開發與唯讀同步環境，回覆安全檢核回條後即可於公司電腦部署。", targetSource: "email", targetId: "mail-001", thread: "ai-portal" },
          { tag: "明日會議", text: "Claire 於 Core-Eng @提及敲定明早 10:00 同步座艙畫面與 JSON 契約，建議搭配交接手冊簡報。", targetSource: "teams", targetId: "teams-001", thread: "ai-portal" },
          { tag: "截止風險", text: "Evelyn 催收 Q4 UAT 測試帳號（明日 14:00 截止），Kevin 已將壓測報告上傳待簽核。", targetSource: "email", targetId: "mail-002", thread: "q4-release" }
        ]
      },
      {
        id: "ed-1330",
        slot: "13:30",
        label: "午間脈絡更新",
        generatedAt: "2026-12-07T13:30:00+08:00",
        sourceStats: "彙整 4 篇筆記 · 2 封信件 · 2 則 Teams",
        summary: "夜間批次補跑任務全數通過，下午重點轉往 Q4 檢核清單與內網地端推論端點測試。",
        bullets: [
          { tag: "維運安心", text: "夜間批次 12/12 成功、錯誤率 0%，03:30 新排程與 3 次重試機制已穩定生效。", targetSource: "email", targetId: "mail-003", thread: "ops-monitor" },
          { tag: "內網資源", text: "Ryan 分享公司內網已更新地端模型 HTTP 端點，後續可直接串入 sync_ai_brain.ps1。", targetSource: "teams", targetId: "teams-004", thread: "ai-portal" },
          { tag: "進度追蹤", text: "Q4 核心 API 整合達 85%，需留意下週到期的第三方憑證換發排程。", targetSource: "obsidian", targetId: "obs-002", thread: "q4-release" }
        ]
      },
      {
        id: "ed-0830",
        slot: "08:30",
        label: "晨間重點早報",
        generatedAt: "2026-12-07T08:30:00+08:00",
        sourceStats: "彙整 4 篇筆記 · 1 封信件 · 1 則 Teams",
        summary: "今日主軸為整理地端工作入口架構與準備週會案例，先複查夜間報表日誌確認維運狀態。",
        bullets: [
          { tag: "架構推進", text: "AI Portal 已完成 5 份標準 JSON 合約與原子寫檔機制，待於公司機執行 probe_env.bat。", targetSource: "obsidian", targetId: "obs-001", thread: "ai-portal" },
          { tag: "例行檢核", text: "對照夜間批次 Runbook，今日 09:00 需複查調整後首次執行日誌並持續觀察 3 天。", targetSource: "obsidian", targetId: "obs-003", thread: "ops-monitor" },
          { tag: "週會預覽", text: "David 寄出週五地端 AI 效率分享預覽簡報，可補充標準化轉檔腳本實例。", targetSource: "email", targetId: "mail-004", thread: "ai-portal" }
        ]
      }
    ],
    pulseCards: [
      {
        id: "pulse-001",
        dotType: "urgent",
        category: "主動待辦提醒",
        title: "回覆 Alex 的本機測試環境安全檢核回條",
        insight: "IT 已核准 127.0.0.1:8765 本機埠與唯讀腳本，回覆後即可於公司環境啟用。",
        memoryRef: "記憶《JSON 介面契約與輪詢規劃》",
        targetSource: "email",
        targetId: "mail-001",
        thread: "ai-portal"
      },
      {
        id: "pulse-002",
        dotType: "sync",
        category: "會議前置準備",
        title: "明早 10:00 Claire 同步：展示座艙與地端手冊",
        insight: "Claire 於 Core-Eng @提及確認地端整合進度，建議備妥主畫面與交接清單。",
        memoryRef: "記憶《給公司地端模型的短指令集》",
        targetSource: "teams",
        targetId: "teams-001",
        thread: "ai-portal"
      },
      {
        id: "pulse-003",
        dotType: "risk",
        category: "截止風險對齊",
        title: "明日 14:00 前確認 Q4 UAT 名單與壓測簽核",
        insight: "Evelyn 來信催收 UAT 測試帳號，同時 Kevin 已上傳效能壓測報告待確認。",
        memoryRef: "記憶《Q4 版本交付檢核清單》",
        targetSource: "email",
        targetId: "mail-002",
        thread: "q4-release"
      },
      {
        id: "pulse-004",
        dotType: "memory",
        category: "維運記憶追蹤",
        title: "明早 09:00 複查 03:30 夜間批次新排程日誌",
        insight: "對照 Runbook 紀錄，新排程與 3 次重試機制剛生效，建議連續觀察 3 天。",
        memoryRef: "記憶《夜間批次報表異常排除紀錄》",
        targetSource: "obsidian",
        targetId: "obs-003",
        thread: "ops-monitor"
      }
    ],
    priorities: [
      { title: "回覆 IT 環境核准回條並鎖定唯讀權限", reason: "Email 標記高優先且需處理，影響公司端啟動", targetSource: "email", targetId: "mail-001", thread: "ai-portal" },
      { title: "準備明早 10:00 Teams 同步截圖與 JSON 契約", reason: "Claire 於 Core-Eng 頻道 @提及確認進度", targetSource: "teams", targetId: "teams-001", thread: "ai-portal" },
      { title: "明日 14:00 前確認 Q4 UAT 測試帳號清單", reason: "跨 Email 與 Obsidian 檢核清單的雙重待辦", targetSource: "email", targetId: "mail-002", thread: "q4-release" }
    ]
  },
  obsidian: {
    source: "obsidian",
    updatedAt: "2026-12-07T20:28:00+08:00",
    status: "demo",
    vaultName: "WorkVault",
    stats: { totalNotes: 142, openTasks: 6, updatedToday: 4 },
    items: [
      {
        id: "obs-001",
        title: "地端 AI 工作入口網站：JSON 介面契約與輪詢規劃",
        folder: "10_Projects/AI_Portal",
        updatedAt: "2026-12-07T19:50:00+08:00",
        summary: "前端與資料來源完全解耦，公司端 Local AI 僅需維護轉接腳本並輸出標準 JSON。",
        content: "核心設計原則：\n1. 零打包靜態網頁，Windows 免安裝直接執行。\n2. 前端每 30 秒自動輪詢 data/*.json，寫檔全採原子替換。\n3. 嚴格純內網運行，地端 AI 簡報具 15 分鐘冷卻與變動觸發節流。\n4. 所有項目共用 thread 與 tags，自動串聯左右工具連結與知識星環。",
        tags: ["AI-Portal", "架構設計", "Local-AI"],
        wikiLinks: ["常用 Prompt 範本：給公司地端模型的短指令集", "Q4 版本交付檢核清單與風險追蹤"],
        thread: "ai-portal",
        pinned: true,
        tasks: [
          { text: "執行 probe_env.bat 確認公司環境可用方案", done: false },
          { text: "設定公司 Obsidian Vault 路徑與 DevLog 寫回", done: false },
          { text: "完成 5 份 JSON Schema 與原子寫檔工具", done: true }
        ],
        url: "obsidian://open?vault=WorkVault&file=10_Projects%2FAI_Portal%2FArchitecture"
      },
      {
        id: "obs-002",
        title: "Q4 版本交付檢核清單與風險追蹤",
        folder: "10_Projects/Q4_Release",
        updatedAt: "2026-12-07T18:20:00+08:00",
        summary: "整理 12 月中旬上線前的驗收項目、回滾步驟與各模組負責人對齊結果。",
        content: "目前進度：核心 API 整合已完成 85%，效能壓測報告已上傳共用區。\n\n主要關注風險：\n- 第三方憑證預計下週到期，需提前與資安窗口換發。\n- 週報資料同步在尖峰時段延遲偏高，規劃改為增量同步。",
        tags: ["Q4", "Release", "里程碑"],
        wikiLinks: ["地端 AI 工作入口網站：JSON 介面契約與輪詢規劃", "夜間批次報表異常排除紀錄"],
        thread: "q4-release",
        pinned: true,
        tasks: [
          { text: "回覆 Evelyn 確認 UAT 測試帳號清單", done: false },
          { text: "簽核 Kevin 上傳的效能壓測報告", done: false }
        ],
        url: "obsidian://open?vault=WorkVault&file=10_Projects%2FQ4_Release%2FChecklist"
      },
      {
        id: "obs-003",
        title: "夜間批次報表異常排除紀錄",
        folder: "20_Operations/Runbooks",
        updatedAt: "2026-12-07T15:10:00+08:00",
        summary: "紀錄凌晨 03:00 排程逾時原因與重試機制調整方案，已補上自動告警通知。",
        content: "根因分析：來源資料庫維護時間重疊導致連線中斷。\n處理方式：排程延後至 03:30，並加入 3 次指數退避重試。\n後續：明早 09:00 複查夜間報表日誌，連續觀察 3 天。",
        tags: ["維運", "排程", "Runbook"],
        wikiLinks: ["Q4 版本交付檢核清單與風險追蹤"],
        thread: "ops-monitor",
        pinned: false,
        tasks: [{ text: "明早 09:00 複查夜間報表執行日誌", done: false }],
        url: "obsidian://open?vault=WorkVault&file=20_Operations%2FRunbooks%2FBatch_Fix"
      },
      {
        id: "obs-004",
        title: "常用 Prompt 範本：給公司地端模型的短指令集",
        folder: "30_Resources/AI_Prompts",
        updatedAt: "2026-12-07T11:35:00+08:00",
        summary: "收錄四階段交接、限制修改範圍與強制寫回 DevLog 的精簡指令。",
        content: "針對參數較小的地端模型：\n1. 分 Phase 1~4 進行，每次只餵 2~3 份檔案。\n2. 明確禁止修改 portal/ 資料夾。\n3. 改完必跑 validate_data.ps1 並用 log_dev.bat 寫回公司 Obsidian。",
        tags: ["Local-AI", "Prompt", "AI-Portal"],
        wikiLinks: ["地端 AI 工作入口網站：JSON 介面契約與輪詢規劃"],
        thread: "ai-portal",
        pinned: false,
        tasks: [{ text: "補充公司內網 Teams 投遞格式範例", done: false }],
        url: "obsidian://open?vault=WorkVault&file=30_Resources%2FAI_Prompts%2FLocal_Model_Tips"
      }
    ]
  },
  email: {
    source: "email",
    updatedAt: "2026-12-07T20:29:00+08:00",
    status: "demo",
    unreadCount: 3,
    items: [
      {
        id: "mail-001",
        subject: "Re: 本機開發環境與唯讀介面申請核准通知",
        sender: "Alex Lin <alex.lin@company.internal>",
        receivedAt: "2026-12-07T19:55:00+08:00",
        unread: true,
        priority: "high",
        actionRequired: true,
        summary: "已核准本機 127.0.0.1:8765 測試埠與 PowerShell 本地腳本執行，請確認安全檢核回條。",
        body: "Hi Mason,\n\n你申請的本機工作入口工具環境已審核通過，限於 127.0.0.1 本機存取，不得對外開放埠口。資料串接請優先採用唯讀方式，完成初版後請再同步給資安窗口，感謝！",
        tags: ["AI-Portal", "IT申請"],
        thread: "ai-portal",
        url: "https://outlook.office.com/mail/"
      },
      {
        id: "mail-002",
        subject: "[Action Required] Q4 交付 UAT 驗收名單最終確認",
        sender: "Evelyn Wu <evelyn.wu@company.internal>",
        receivedAt: "2026-12-07T17:40:00+08:00",
        unread: true,
        priority: "high",
        actionRequired: true,
        summary: "請於明日 14:00 前確認測試帳號與回報窗口，週四將正式開啟 UAT 階段。",
        body: "各位好，附上 Q4 版本 UAT 驗收時程與測試帳號總表，請各模組負責人於明日下午兩點前回覆確認是否有遺漏權限。",
        tags: ["Q4", "UAT", "交付"],
        thread: "q4-release",
        url: "https://outlook.office.com/mail/"
      },
      {
        id: "mail-003",
        subject: "每日系統健康度摘要 — 夜間批次任務已恢復正常",
        sender: "Ops Monitor Bot <ops-alert@company.internal>",
        receivedAt: "2026-12-07T15:05:00+08:00",
        unread: true,
        priority: "normal",
        actionRequired: false,
        summary: "今日補跑任務 12/12 全數成功，平均回應時間 184ms，無未結告警。",
        body: "批次任務狀態：12/12 成功\n錯誤率：0.00%\n下一次自動排程時間：明日 03:30 +08:00",
        tags: ["維運", "告警"],
        thread: "ops-monitor",
        url: "https://outlook.office.com/mail/"
      },
      {
        id: "mail-004",
        subject: "週會資料預覽：地端 AI 工作流效率分享",
        sender: "David Kuo <david.kuo@company.internal>",
        receivedAt: "2026-12-07T10:20:00+08:00",
        unread: false,
        priority: "normal",
        actionRequired: false,
        summary: "整理了團隊目前使用地端模型輔助撰寫腳本的案例，預計本週五例會討論。",
        body: "Hi 大家，這份簡報彙整了地端模型適合處理的格式化與轉檔任務，歡迎先補充大家最耗時的手動流程。",
        tags: ["AI-Portal", "週會"],
        thread: "ai-portal",
        url: "https://outlook.office.com/mail/"
      }
    ]
  },
  teams: {
    source: "teams",
    updatedAt: "2026-12-07T20:29:30+08:00",
    status: "demo",
    unreadMentions: 2,
    items: [
      {
        id: "teams-001",
        channel: "Core-Eng / AI 工具導入",
        sender: "Claire Chen",
        timestamp: "2026-12-07T20:02:00+08:00",
        mentionedMe: true,
        summary: "@Mason 明天 10:00 同步一下工作 Portal 的介面跟 JSON 規格，方便先看這版嗎？",
        tags: ["AI-Portal", "每週同步"],
        thread: "ai-portal",
        url: "https://teams.microsoft.com/"
      },
      {
        id: "teams-002",
        channel: "Q4-Release / 交付戰情室",
        sender: "Kevin Tsai",
        timestamp: "2026-12-07T18:18:00+08:00",
        mentionedMe: true,
        summary: "@Mason 效能測試報告已放進共用文件夾，麻煩對照檢核清單補上簽核狀態。",
        tags: ["Q4", "壓測"],
        thread: "q4-release",
        url: "https://teams.microsoft.com/"
      },
      {
        id: "teams-003",
        channel: "SRE-Ops / 系統通知",
        sender: "Automation Bot",
        timestamp: "2026-12-07T14:32:00+08:00",
        mentionedMe: false,
        summary: "排程時間已套用新設定 (03:30 +08:00)，指數退避重試策略啟用中。",
        tags: ["維運", "排程"],
        thread: "ops-monitor",
        url: "https://teams.microsoft.com/"
      },
      {
        id: "teams-004",
        channel: "Core-Eng / 技術分享",
        sender: "Ryan Ho",
        timestamp: "2026-12-07T11:15:00+08:00",
        mentionedMe: false,
        summary: "公司內網已更新地端模型的本機 HTTP 推論端點，之後做摘要腳本可以直接呼叫內網服務。",
        tags: ["AI-Portal", "Local-AI"],
        thread: "ai-portal",
        url: "https://teams.microsoft.com/"
      }
    ]
  },
  links: {
    source: "links",
    updatedAt: "2026-12-07T20:20:00+08:00",
    status: "ok",
    categories: [
      {
        id: "core",
        name: "日常核心入口",
        rail: "left",
        items: [
          { id: "link-001", title: "Outlook Web", subtitle: "公司信箱與行事曆", url: "https://outlook.office.com/", icon: "mail", accent: "orange", thread: "ai-portal", tags: ["Email", "IT申請", "UAT", "日常"] },
          { id: "link-002", title: "Microsoft Teams", subtitle: "團隊頻道與會議", url: "https://teams.microsoft.com/", icon: "teams", accent: "blue", thread: "ai-portal", tags: ["Teams", "每週同步", "Q4"] },
          { id: "link-003", title: "Obsidian Vault", subtitle: "開啟本地知識庫", url: "obsidian://open?vault=WorkVault", icon: "note", accent: "orange", thread: "ai-portal", tags: ["Obsidian", "架構設計", "Runbook"] },
          { id: "link-004", title: "內網地端模型介面", subtitle: "公司本機推論服務", url: "http://127.0.0.1:11434/", icon: "spark", accent: "orange", thread: "ai-portal", tags: ["Local-AI", "AI-Portal", "Prompt"] },
          { id: "link-009", title: "IT 權限與申請單", subtitle: "資安與環境審核", url: "https://example.internal/it-portal", icon: "shield", accent: "blue", thread: "ai-portal", tags: ["IT申請", "AI-Portal"] }
        ]
      },
      {
        id: "projects",
        name: "專案與維運系統",
        rail: "right",
        items: [
          { id: "link-005", title: "Q4 專案看板", subtitle: "里程碑與任務追蹤", url: "https://example.internal/jira/q4", icon: "board", accent: "blue", thread: "q4-release", tags: ["Q4", "交付", "里程碑"] },
          { id: "link-006", title: "UAT 測試環境", subtitle: "驗收預發佈入口", url: "https://example.internal/uat", icon: "rocket", accent: "orange", thread: "q4-release", tags: ["Q4", "UAT", "壓測"] },
          { id: "link-007", title: "監控與告警儀表板", subtitle: "夜間排程健康狀態", url: "https://example.internal/grafana", icon: "pulse", accent: "orange", thread: "ops-monitor", tags: ["維運", "排程", "告警"] },
          { id: "link-008", title: "內網文件庫 Wiki", subtitle: "SOP 與系統架構文件", url: "https://example.internal/wiki", icon: "book", accent: "blue", thread: "ops-monitor", tags: ["Runbook", "架構設計", "文件"] },
          { id: "link-010", title: "團隊共用簡報區", subtitle: "週會與技術分享", url: "https://example.internal/sharepoint/slides", icon: "layers", accent: "blue", thread: "ai-portal", tags: ["週會", "每週同步", "壓測"] }
        ]
      }
    ]
  }
};
