# 系統架構說明 (Architecture)

## 技術選型
- **前端**：純 HTML/CSS/JS，沿用課程教的 CSS 變數設計系統 + Grid/Flexbox + mobile-first RWD，不用框架。
- **後端**：FastAPI + uvicorn（`server.py`），延續 W03 已完成的本機→公開部署（IIS reverse proxy）架構。
- **Minecraft 狀態查詢**：`mcstatus` 套件，走 Minecraft 本來就公開、不需認證的 Server List Ping 協定——跟 Minecraft 遊戲用戶端在多人伺服器列表顯示資訊時用的是同一招，不需要在 Minecraft 伺服器那端額外開放任何東西。

## 模組劃分

這個專案其實涉及**兩套獨立系統**，刻意分開：

```
┌─────────────────────────────┐        ┌──────────────────────────────────┐
│ 這個課程 repo（Windows）      │        │ Mac mini（既有，這次完全不動）      │
│                              │        │                                    │
│ sites/ (前端靜態頁面)         │        │ server/ (Paper Minecraft 伺服器)    │
│ server.py (FastAPI)          │        │ panel/  (私人管理後台, port 8209)   │
│  ├─ GET  /api/status ────────┼───────▶│   - 不對外公開                     │
│  │   (mcstatus查詢)           │ SLP協定 │   - 有 RCON console/世界管理等高危 │
│  ├─ POST /api/whitelist-apply│        │     操作，這次刻意不互通            │
│  │   (寫入本機 json)          │        │                                    │
│  └─ GET  /map, /map/{path} ──┼───────▶│ BlueMap (port 8100, reverse proxy)│
│      (httpx 轉發)             │ HTTP   │   - 僅限內網/Tailscale，不新增     │
│                              │        │     對外埠                         │
└─────────────────────────────┘        └──────────────────────────────────┘
        │ 部署在
        ▼
https://demo.wke.csie.ncnu.edu.tw/s112213070/
```

- **公開網站**只透過 Minecraft 伺服器本身公開的 Server List Ping 協定查狀態，完全不碰私人管理後台（`panel/`，port 8209）。
- 白名單申請走「收件 → 存成待審清單」，不會自動對 Mac mini 發送任何指令；核准仍由管理員（我）手動用既有的 `ops/console.sh "whitelist add"` 處理。
- `/map`、`/map/{path}` 是 W12 新增的 reverse proxy，詳見下方「BlueMap 地圖串接方式」。

### 完整路由總覽（W15 更新）

上面的圖只畫了連到 Mac mini 的路由；下面補上這個專案目前**全部**的 API 路由（都在 `server.py`），以及是否需要登入：

| 路由 | 方法 | 需要登入？ | 說明 |
|---|---|---|---|
| `/api/register` | POST | - | 註冊 |
| `/api/login` | POST | - | 登入，成功會發 session cookie |
| `/api/logout` | POST | - | 登出，刪除資料庫裡的 session 並清 cookie |
| `/api/me` | GET | ✅ | 回傳目前登入使用者的 username/role/minecraft_username（前端用來判斷要不要顯示管理員功能、預填綁定表單） |
| `/api/me/minecraft-username` | PUT | ✅ | 設定/更新自己綁定的 Minecraft 遊戲內名稱 |
| `/api/status` | GET | ✅ | 查 Minecraft 伺服器狀態，連同線上玩家名單（名稱+UUID，來自 `players.sample`）一起回傳 |
| `/api/whitelist-apply` | POST | ✅ | 送出白名單申請（一般玩家就能用） |
| `/api/whitelist-requests` | GET | ✅（限管理員） | 列出待審申請（供審核頁用） |
| `/api/whitelist-requests/review` | POST | ✅（限管理員） | 變更申請狀態（pending/approved/rejected/blacklisted，審核看板拖曳+已核准/黑名單名單用） |
| `/api/chat` | GET / POST | ✅ | 全站聊天室讀取/發言 |
| `/api/friends`、`/api/friends/add` | GET / POST | ✅ | 好友列表/加好友 |
| `/api/friends/map-locations` | GET | ✅ | 查詢已綁定 Minecraft 名稱的好友，目前在 BlueMap 地圖上的即時座標 |
| `/api/friends/{friend_username}/messages` | GET / POST | ✅ | 跟特定好友的私訊（會檢查雙方真的是好友） |
| `/api/groups`、`/api/groups/create`、`/api/groups/join` | GET / POST | ✅ | 群組列表/建立/加入 |
| `/api/groups/{group_id}/messages` | GET / POST | ✅ | 特定群組的聊天室（會檢查發言者真的是該群組成員） |
| `/api/trade-posts` | GET / POST | ✅ | 交易看板讀取/張貼 |
| `/map`、`/map/{path}` | GET | ✅ | BlueMap reverse proxy |

「需要登入」全部是用 `require_login` 這個 dependency 在後端真正驗證 session cookie（W14 補上），不是只靠前端畫面擋。

## 資料流
1. 使用者開啟首頁 → `app.js` 的 `loadStatus()` 向自己的後端發 `fetch("api/status")`。
2. `server.py` 的 `/api/status` 用 `mcstatus.JavaServer.lookup("schmidt-lawsuits.tun.ply.gg")` 查詢，查詢失敗/逾時時回傳 `{online: false}`（不讓整個 request 500）。
3. 前端依回應渲染「在線/離線＋人數」。
4. 使用者填白名單申請表單 → `fetch POST "api/whitelist-apply"` → 後端驗證 Minecraft ID 格式 → 寫入 `data/whitelist_requests.json`（陣列，含時間戳）。
5. 管理員（我）事後自行查看這個 JSON 檔案，決定是否核准，核准的話手動在 Mac mini 上執行 `./ops/console.sh "whitelist add <id>"`。

## BlueMap 地圖串接方式
Mac mini 的 BlueMap（3D地圖，`http://192.168.0.109:8100`）原本僅限內網/Tailscale 存取。採用的做法是讓 `server.py` 新增
`GET /map`、`GET /map/{path}` 兩個路由，把請求原樣轉發（reverse proxy）到 BlueMap，前端再用 `<iframe src="/map">`
嵌入；不直接在 Mac mini 上開新的對外埠，也不用 Tailscale Funnel。
- **為什麼可以這樣做**：BlueMap 的前端資源全部用相對路徑載入（`mapDataRoot`/`liveDataRoot` 預設值是字串
  `"maps"`，不是絕對路徑），所以掛在 `/map` 這種子路徑底下不會有資源路徑跑掉的問題。
- **取捨**：這個做法會讓地圖座標/建築資訊暴露給任何能打開公開網站的人，資安邊界比完全不公開弱；但換來的是沿用既有的公
  開入口（IIS reverse proxy），之後 W14 補後端登入驗證時，這兩個 proxy 路由也可以直接掛上 `require_login`。這跟 W11-W12
  的聊天室/交易看板/白名單審核是同一個已知、刻意延後的安全缺口，不是地圖特有的新風險。

## 登入與授權機制（W14 定案）
採用後端 session（存資料庫 + httponly cookie），不是 JWT。登入成功時，`server.py` 產生一組隨機 token（`secrets.token_urlsafe(32)`），寫進新增的 `sessions` 資料表（對應 `user_id`），同時用 `Set-Cookie` 把它送給瀏覽器（`httponly=True`、`samesite="lax"`、`secure` 由 `COOKIE_SECURE` 環境變數控制，本機 http 開發預設關閉，部署到 https 要記得打開）。所有需要登入的路由都掛上 `require_login` 這個 FastAPI dependency，從 cookie 查出真正的使用者身分（`current_user`），而不是像先前那樣相信前端在 request body 裡自己宣告的 `username`。

選 session 不選 JWT 的理由：(1) 這學期課程把兩者當成不同主題教，刻意跟既有的「查資料庫」設計風格一致；(2) session 登出是真的登出——資料庫那筆紀錄被刪掉後，舊 cookie 立刻失效，不需要額外做 JWT 的 blocklist 機制。

**管理員角色的決定（W14 原始決定，課程週次外追加改成有角色區分）**：W14 當時的決定是**不**做獨立管理員角色，任何登入的使用者都能用白名單審核頁，理由是這是小型、邀請制的私人社群，信任模型跟公開電商網站不一樣。後來使用者實際要求要區分管理員跟一般玩家（一般玩家不該看到、也不該打得進審核頁），所以改成輕量級的角色區分：沿用 `models.py` 的 `User.role` 欄位（本來就存在但沒用到），後端新增 `require_admin` dependency 檢查 `role == "admin"`，掛在 `/api/whitelist-requests`（GET/review）這兩條路由上；手動把管理員本人的帳號 `role` 改成 `"admin"`，其他帳號維持預設的 `"player"`，沒有做註冊時選角色、沒有管理員指派介面——新增管理員目前還是要手動改資料庫，這個專案的規模（一人管理）暫時不需要更複雜的角色管理介面。也**仍然不**串接 Mac mini 既有 `panel/` 的 auth——`panel/` 裡有 RCON console、世界管理等高危操作，這個公開網站從頭到尾都刻意跟它分開（見上方「模組劃分」）。

## 部署方式
延續 W03 已完成的架構：本機用 `uvicorn server:app --host 0.0.0.0 --port 7777` 開發測試；正式對外展示時設定 `ROOT_PATH` 環境變數，透過 IIS reverse proxy 掛到 `https://demo.wke.csie.ncnu.edu.tw/s112213070/`。
