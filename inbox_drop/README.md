# inbox_drop — 公司內網免 API 萬用投遞資料夾

當公司電腦鎖住 Graph API 或 Outlook COM 時，只要把檔案放入以下資料夾，`start_portal.bat` 每 60 秒就會自動解析並同步到 Portal：

- `inbox_drop/email/`：支援 Outlook 拖出的 `.eml`、`.csv`、`.txt` 或 Power Automate 寫入的 `.json`。
- `inbox_drop/teams/`：支援 `.txt` 或 Power Automate 寫入的 `.json`。

### Power Automate 免 API 範例（`.json`）
```json
{
  "subject": "信件主旨",
  "sender": "寄件者",
  "receivedAt": "2026-12-07T10:00:00+08:00",
  "unread": true,
  "actionRequired": true,
  "summary": "信件前 150 字摘要"
}
```
