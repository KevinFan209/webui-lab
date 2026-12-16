# WebUI Lab

Web Programming 課程實作專案——「Minecraft 伺服器玩家入口網站」。從最早的狀態查詢+白名單申請 MVP，逐步擴充成完整的帳號系統、聊天室、好友/群組系統、玩家交易看板、白名單審核頁、BlueMap 地圖串接，並在 W14 換成真正的後端 session/cookie 登入驗證。

## 學號
112213070

## 功能總覽

| 功能 | 需要登入？ | 說明 |
|---|---|---|
| 註冊 / 登入 / 登出 | - | bcrypt 雜湊密碼，登入後發 httponly session cookie |
| 伺服器即時狀態查詢 | ✅ | 用 `mcstatus` 查 Minecraft Server List Ping |
| 白名單申請 | ✅ | 申請存 `data/whitelist_requests.json` |
| 白名單審核頁 | ✅（限管理員） | 可核准/拒絕；一般玩家看不到入口，後端也會擋（403） |
| 關於這個網站 | - | 登入前的公開介紹頁（`about.html`） |
| 聊天室 | ✅ | 全站公開聊天室，定時 polling，不連遊戲內聊天 |
| 好友系統 + 好友私訊 | ✅ | 加好友（雙向）、好友列表，可跟個別好友私訊（會驗證雙方真的是好友） |
| 群組系統 + 群組聊天室 | ✅ | 建立群組、加入群組、群組列表，各群組有自己的聊天室（會驗證發言者真的是成員） |
| 玩家交易看板 | ✅ | 純文字配對張貼板，不操作遊戲內物品 |
| 世界地圖 | ✅ | reverse proxy 嵌入既有的 BlueMap（Mac mini 內網服務） |

所有「需要登入」的功能，後端都用 `require_login` dependency 驗證 session cookie，不是只靠前端畫面擋（詳見 `docs/architecture.md`、`docs/security.md`）。

## 專案結構
```
.
├─ server.py            # FastAPI 進入點：所有 /api/* 路由 + /map reverse proxy，其餘掛載 sites/
├─ models.py            # SQLAlchemy ORM models（User/ChatMessage/Group/Friendship/GroupMember/TradePost/UserSession）
├─ schemas.py           # Pydantic 請求驗證 models，跟 models.py 刻意分開避免 mass assignment
├─ database.py          # MySQL 連線設定（DATABASE_URL 環境變數）
├─ sites/               # 實際被 serve 的網站內容
│  ├─ index.html         # 登入/註冊頁
│  ├─ about.html         # 登入前的公開介紹頁
│  ├─ homepage.html      # 登入後首頁：全站 header、狀態查詢、白名單申請、聊天室、好友/群組側欄（貼齊左右兩側）
│  ├─ trade.html         # 交易看板
│  ├─ whitelist-review.html  # 白名單審核頁（限管理員，role="admin"）
│  ├─ map.html           # 世界地圖（iframe 嵌入 /map proxy）
│  ├─ css/ , js/         # 對應的樣式與前端邏輯
├─ data/                # 白名單申請紀錄（執行時自動產生，不進git）
├─ requirements.txt     # fastapi / uvicorn / sqlalchemy / pymysql / passlib[bcrypt] / mcstatus / httpx
├─ assets/              # 圖片/圖示等靜態資源
├─ docs/                # 企劃書、架構說明、資安檢查、期末報告
├─ lesson_file/         # 課程簡報與個人筆記（不進 git），changeLog.md 記錄 W13-W15 每一步的具體改動
├─ web.md                # 每週技術學習筆記
└─ ai.md                 # 每週 AI 協作反思紀錄
```

## 本機執行

安裝套件：
```bash
pip install -r requirements.txt
```

需要本機有 MySQL，預設連線字串是 `mysql+pymysql://root:@localhost/1151WebProgramming`（可用 `DATABASE_URL` 環境變數覆蓋），資料表會在第一次啟動時自動建立（`Base.metadata.create_all`）。

啟動（本機測試，不需要設定 `ROOT_PATH`）：
```bash
uvicorn server:app --host 0.0.0.0 --port 7777
```
啟動後於瀏覽器開啟 `http://127.0.0.1:7777`，API 文件在 `http://127.0.0.1:7777/api/docs`。

新註冊的帳號預設都是一般玩家（`role="player"`），沒有管理員註冊介面；要讓某個帳號變成管理員（能用白名單審核頁），目前要手動在資料庫把該帳號的 `role` 改成 `"admin"`：
```python
import database, models
db = database.SessionLocal()
user = db.query(models.User).filter(models.User.username == "你的帳號").first()
user.role = "admin"
db.commit()
```

## 公開部署（助教登記用）

啟動前需設定兩個環境變數：

- `ROOT_PATH`（依助教配的學號前綴，例如 `/s112213070`）；**`ROOT_PATH` 環境變數和 `--root-path` 這個 CLI 參數只能擇一使用，不要同時設定**。
- `COOKIE_SECURE=true`——部署到 `https://` 網址時一定要設定，否則登入用的 session cookie 不會被標記為「只能在安全連線上傳送」。本機 `http://` 開發時不要設這個變數（維持預設 `false`），不然 cookie 送不出去會導致登入後立刻被當成未登入。

**PowerShell**
```powershell
$env:ROOT_PATH = "/s112213070"
$env:COOKIE_SECURE = "true"
uvicorn server:app --host 0.0.0.0 --port 7777
```

**Git Bash / macOS / Linux**
```bash
ROOT_PATH=/s112213070 COOKIE_SECURE=true uvicorn server:app --host 0.0.0.0 --port 7777
```

> 若中途變更過 `ROOT_PATH`，需要整個重新啟動 uvicorn process（不能只重新整理瀏覽器），因為 FastAPI 會把 OpenAPI schema 快取在第一次請求的結果，process 不重啟的話快取不會更新。

登記後，助教會把它掛到 `https://demo.wke.csie.ncnu.edu.tw/s112213070/`（注意結尾斜線）。
