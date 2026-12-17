https://github.com/KevinFan209/webui-lab
# 每週技術學習筆記 (web.md)

> 每週依課程節奏更新：本週目標 / 完成清單 / 本週 Web 概念 / 除錯紀錄 / 心得

## W01 — 環境與 Git

**本週目標**：建立開發環境、初始化 Git/GitHub 專案。

**完成清單**
- [x] 安裝並確認 VS Code / Git / Node.js
- [x] `git init`、建立 `.gitignore`、`README.md`、`index.html`
- [x] 建立 GitHub public repo 並完成首次 commit/push

**本週 Web 概念**
_待填：用自己的話說明 VSCode / Git / GitHub / Node.js 之間的關係。_

**除錯紀錄**
_待填：問題 / 錯誤訊息 / 根因 / 如何發現 / 解法_

**心得**
_待填_

---

## W02 — Web UI and HTML

**本週目標**：拆分 CSS、練習語意化 HTML、填寫 Project Milestone 學習單。

**完成清單**
- [x] 建立 `css/style.css`、`js/app.js` 並於 `index.html` 引入（此二檔案於 W03 已搬移至 `sites/`，見 W03 紀錄）
- [ ] 使用語意化標籤重構頁面結構
- [x] 填寫 `docs/proposal.md` 的 Project Milestone 表格

**本週 Web 概念**
_待填：為何不建議所有版面都用 `<div>`？_

**除錯紀錄**
_待填_

**心得**
_待填_

---

## W03 — 從本機開發到公開部署

**本週目標**：把靜態網站改用 FastAPI + uvicorn 提供服務，完成助教登記前檢查清單，讓網站可以透過 IIS reverse proxy 公開展示。

**完成清單**
- [x] 建立 `server.py`，用 `FastAPI` + `StaticFiles(html=True)` 掛載網站
- [x] 把 `index.html`、`css/`、`js/` 整理進 `sites/`，統一由 `server.py` serve
- [x] 設定 `docs_url="/api/docs"`，並透過 `root_path=os.getenv("ROOT_PATH", "")` 讀取部署前綴
- [x] 本機用 `curl` 驗證 `/`、`/api/docs` 回應 `HTTP/1.1 200`
- [ ] 依檢查清單完成校內網/防火牆設定、向助教回報學號/IP/port（進行中）

**本週 Web 概念**
- **反向代理與 `root_path`**：本機直接開發時，網站是用 `http://127.0.0.1:port/` 存取；但助教的 IIS 會把 `https://demo.wke.csie.ncnu.edu.tw/s學號/` 這個公開網址，內部轉發到我本機的 `http://我的IP:port/`，過程中會把 `/s學號` 這段前綴拿掉再轉發。`root_path` 就是讓 FastAPI 知道「我其實是被掛在這個前綴底下」，這樣它自動產生的連結（例如 Swagger UI 用來抓 `openapi.json` 的網址）才會正確帶上前綴。**本機直接測試時網址列本來就不會出現前綴，這是正常的**，前綴只有透過 IIS 進來時才看得到。
- **部署設定不該寫死在程式邏輯裡**：`root_path` 應該用環境變數在啟動時注入，而不是寫死在 `server.py` 裡的字串——因為「掛在哪個路徑」是部署當下才決定的事，不是程式本身的邏輯。

**除錯紀錄**

| 問題 | 根因 | 如何發現 | 解法 |
|---|---|---|---|
| Swagger UI / API 路徑在部署後可能失效 | `server.py` 原本寫 `FastAPI(ROOT_PATH="/s112213070")`，但 FastAPI 建構子的參數名稱是小寫 `root_path`；大寫版本會被當成未知參數靜默吞掉，`app.root_path` 實際上還是空字串 | 直接用 Python 建立 `FastAPI(...)` 物件後印 `app.root_path`，發現值是 `''` 而不是預期的前綴 | 改成 `root_path=os.getenv("ROOT_PATH", "")`，並用環境變數在啟動 uvicorn 時注入 |
| `css/style.css`、`js/app.js` 載入會 404 | `server.py` 用 `StaticFiles(directory="sites", ...)` 掛載，但 `css/`、`js/` 資料夾還留在專案根目錄，沒有搬進 `sites/` | 實際跑起 uvicorn 用 `curl` 打 `/css/style.css`、`/js/app.js`，回應不是 200 | 把 `css/`、`js/` 整個搬進 `sites/css/`、`sites/js/`，再重測 `curl` 都回 200 |
| 改了 `ROOT_PATH` 重新整理瀏覽器，`/api/docs` 的 Servers 下拉選單卻沒有更新 | FastAPI 會把 OpenAPI schema 快取在 **process 第一次**收到請求時的結果；如果 process 啟動後第一個打進來的請求 `root_path` 是空的，schema 就會被永久快取成「沒有 servers」，之後同一個 process 內怎麼改環境變數都不會反映 | 讀 FastAPI 原始碼的 `setup()` 方法，發現 `self.openapi()` 有「只在第一次呼叫時產生，之後回傳快取」的行為 | 每次變更 `ROOT_PATH` 後，必須整個重啟 uvicorn process（不能只重新整理頁面），讓 schema 快取重算 |

**心得**
_待填_

---

## W04 — 期末專案主題確定：Minecraft 伺服器玩家入口網站

**本週目標**：原訂的「Python 程式碼學習網」主題被教授否決（市面同類產品太多），重新發想並確定新主題，完成 MVP 並驗證可動。

**完成清單**
- [x] 與教授討論後確定新主題：把自己在 Mac mini 上維運的 Minecraft 伺服器，做成一個對外公開的玩家入口網站（跟既有的私人管理後台刻意分開）
- [x] 透過 SSH 檢視 Mac mini 上既有的伺服器/管理後台現況，確認可以重用、不需重做的部分
- [x] `server.py` 新增 `GET /api/status`（用 `mcstatus` 查 Minecraft Server List Ping）、`POST /api/whitelist-apply`（驗證格式後寫入 `data/whitelist_requests.json`）
- [x] 重寫 `sites/` 首頁：連線資訊、即時狀態 widget、白名單申請表單；CSS 拆成 `variables`/`layout`/`components` 三檔，套用 CSS 變數設計系統＋mobile-first RWD
- [x] 新增 `requirements.txt`（`fastapi`/`uvicorn`/`mcstatus`），`data/` 加進 `.gitignore`
- [x] 改寫 `docs/proposal.md`、`architecture.md`、`security.md` 為新主題內容
- [x] 本機 `curl` 實測 `/api/status` 真的連到家裡那台 Mac mini 的真實伺服器（回傳在線人數/MOTD），`/api/whitelist-apply` 合法/不合法輸入分別驗證成功

**本週 Web 概念**
_待填：為什麼前端 `fetch()` 自己後端的 API、而不是直接從瀏覽器打 Mac mini 上的服務，可以避開 CORS 問題？_

**除錯紀錄**

| 問題 | 根因 | 如何發現 | 解法 |
|---|---|---|---|
| SSH 連 Mac mini 時，用 `KevinFandeMac-mini.local` 這個主機名稱時連時斷 | `.local` 是 mDNS（Bonjour）主機名稱，通常只能在**同一個區域網路**內可靠解析，跨網路/跨VPN時解析結果不穩定 | 同一條指令重複執行，有時候成功有時候「Could not resolve hostname」 | 改用 Mac mini 的實際區域網路 IP（`192.168.0.109`）直接連，就穩定了 |

**心得**
_待填_

---

## W05 — 登入/註冊頁面 UI 原型（CSS-only）

**本週目標**：從空白頁面重新開始，練習用純 CSS 設計登入/註冊雙表單排版，暫不接任何 JS 邏輯。

**完成清單**
- [x] 把 `sites/index.html` 還原成最基礎的 HTML5 骨架，`css/`、`js/` 下的舊檔案（`variables.css`/`layout.css`/`components.css`/`app.js`，原本是 Minecraft 入口網站 MVP 的版面）清空重來
- [x] 重寫 `sites/index.html`：加入 `.login-form`、`.register-form` 兩個 `<form>`
- [x] 新增 `sites/css/index.css`：CSS 變數（`:root` 設色/深色主題）、Grid 雙欄排版、`::before`/`::after` 裝飾文字、focus 狀態、RWD breakpoint（`max-width: 680px`）、`prefers-reduced-motion`
- [x] 新增 `sites/js/index.js`（目前為空檔案，尚未實作表單送出邏輯）
- [ ] 表單目前沒有接任何 `fetch`，`/api/status`、`/api/whitelist-apply` 這兩個既有後端路由暫時沒有被前端呼叫到

**本週 Web 概念**
_待填_

**除錯紀錄**
_待填_

**心得**
_待填_

---

## 剩餘規劃（W10–W15，共 6 週）

> 目標：把企劃書/簡報裡提過的完整功能都做出來——不只是帳號系統，還包括聊天、查看世界地圖、玩家交易看板，對應之前「未來擴充路線圖」投影片的三個方向（管理後台整合／玩家社群功能／資訊與通知）。
>
> **排序原則（2026-11-18 調整）**：原本把表單驗證/Fetch錯誤處理/資安檢查清單等「優化、強化」類項目拆散在中間幾週，跟功能開發混在一起；現在改成**先把所有功能做完、能動，優化與強化類項目集中挪到最後幾週**，理由是剩餘時間有限，優先保證「功能完整」這個對期末驗收更關鍵的目標，優化項目即使最後時間不夠，影響也比「功能沒做出來」小。調整後對應關係：
> - W11-W12：功能開發（聊天室、地圖、交易看板、白名單審核頁）——**這階段的「需要登入才能用」只用現有前端 `sessionStorage` 擋法，後端 API 暫時不做強制驗證**，這是已知、刻意暫緩的安全缺口，留到 W14 補真正的後端驗證。
> - W13-W14：優化與強化（表單驗證、Fetch 錯誤處理、資安檢查清單、Session/Cookie 正式定案、程式結構整理）——對照 `lesson_file/web05.md` 課程大綱還沒落地的主題（W06 Fetch/AJAX、W07 表單驗證/XSS、W08 OAuth概念、W09 JWT、W10 Session/Cookie、W11 整合重構、W12 資安檢查清單）集中在這兩週對應完。
> - W15：部署驗證與收尾，維持不變。
>
> **安全邊界維持不變**（跟企劃書/簡報裡「刻意不做」一致）：聊天只做**網站自己的聊天室**，不會透過 RCON 把訊息寫回遊戲內；交易做**純文字配對的揭示板**，不會真的操作遊戲內物品（dupe風險）；地圖是把既有 BlueMap 串接進來顯示，不會新增寫入權限。

## W10 — 帳號系統核心：註冊 + 登入 + 保護機制

**本週目標**：把 register/login 從「指令測試」變成真正能動的功能，並讓「登入」這件事能保護後面所有功能。

**完成清單**
- [x] `/api/register`：bcrypt 雜湊密碼、寫入資料庫（`database.py`/`models.py`/`schemas.py`），前端 `register-form` 用 `fetch` POST，依「使用者名稱重複」「Email 重複」分別跳出對應 alert
- [x] `/api/login`：驗證帳密是否一致（帳號不存在跟密碼錯誤統一回同一種錯誤訊息，避免帳號枚舉），前端 `login-form` 用 `fetch` POST 並處理成功/失敗，成功後導向 `homepage.html`
- [x] 登入保護機制：`sites/js/auth-guard.js`，用 `sessionStorage` 擋未登入直接開 `homepage.html`（純前端暫用，之後 W14 換成真正的後端 session/cookie）
- [x] 登出：`sites/js/homepage.js` 清空 `sessionStorage` 並導回登入頁
- [x] 把之前拿掉的 `/api/status`、`/api/whitelist-apply` 重新接回來，放在 `homepage.html`（登入保護之後）

**本週 Web 概念**
_待填_

**除錯紀錄**
_待填_

**心得**
_待填_

---

## W11 — 聊天室功能

**本週目標**：做出第一版「網站自己的聊天室」（不是遊戲內聊天），功能先求能動，表單驗證/Fetch 錯誤處理的細節留到 W13 統一補強。

**完成清單**
- [ ] `/api/chat`：`GET` 回傳最近訊息列表、`POST` 新增一則訊息
- [ ] 前端聊天室頁面（可以放在 `homepage.html` 新增一個區塊，或獨立頁面）：用定時 `fetch`（polling）更新訊息列表
- [ ] 訊息內容一律用 `textContent` 顯示，不要用 `innerHTML`（這點是基本安全底線，不算「優化」，這輪就要做對，不延後）
- [ ] 發言者名稱先用 `sessionStorage` 裡存的 `username` 帶上去（純前端識別，不是真的後端驗證身份，之後 W14 session 定案時要補）

**本週 Web 概念**
_待填_

**除錯紀錄**
_待填_

**心得**
_待填_

---

## W12 — 世界地圖串接 + 玩家交易看板 + 白名單審核頁

**本週目標**：把 Mac mini 上既有的 BlueMap 地圖串接進公開網站，做出玩家交易看板，並把「手動看 JSON 檔案」的白名單審核流程換成網頁介面——這三項都是把企劃書裡提過的功能做出來，先求功能完整。

**完成清單**
- [ ] 確認 BlueMap 目前的對外可達性（README 提過原本只限內網/Tailscale），決定要開一個安全的對外入口還是透過 Tailscale，並在 `docs/architecture.md` 記錄決定與理由
- [ ] 把 BlueMap 地圖嵌入網站一個新頁面/區塊
- [ ] `/api/trade-posts`：`GET` 列出交易貼文、`POST` 新增一則貼文（例如「我有鑽石想換鐵」），純文字配對，**不會**透過任何方式真的操作遊戲內物品
- [ ] 前端交易看板頁面：列表呈現、張貼表單
- [ ] 白名單審核頁：列出 `data/whitelist_requests.json` 裡待審的申請，提供「核准/拒絕」的按鈕（先做成網頁可以看到清單並標記狀態，實際執行 `whitelist add` 仍由你自己手動跑現有 ops 腳本，**不**自動對 Mac mini 發送任何指令）

**本週 Web 概念**
_待填_

**除錯紀錄**
_待填_

**心得**
_待填_

---

## W13 — 表單驗證、Fetch 錯誤處理全面補強 + 資安檢查清單

**本週目標**：功能都做完之後回頭補強。對應課程 W06（Fetch API 錯誤處理）、W07（表單驗證/XSS 防護）、W12（部署前資安檢查清單）。把 W10-W12 做的所有功能重新檢查一次，不是只處理成功情境。

**完成清單**
- [x] 前端輸入驗證：所有表單（register/login/chat/trade/whitelist/friends/groups）的必填檢查、格式檢查（例如 Minecraft ID、email 格式），不合法時在前端就先擋下來，不要只靠後端
- [x] 全面檢查所有 `fetch` 呼叫的錯誤處理：網路失敗、後端回 4xx/5xx 時畫面各自要顯示什麼，重新檢查目前比較簡化的 `.then()`/`try-catch` 寫法（例如 `status.js` 目前查詢狀態那段沒有處理 fetch 失敗的情境）
- [x] XSS 複查：確認 W11 聊天室、W12 交易看板的使用者輸入顯示都走 `textContent`，沒有漏掉任何 `innerHTML`
- [x] 資安檢查清單：密碼雜湊方式複查、`SECRET_KEY` 等敏感設定改用環境變數、CSRF 風險評估，不把機密寫死在程式碼或進 git

**本週 Web 概念**
HTML5 原生表單驗證（`required`/`pattern`/`minlength`/`type="email"`）是瀏覽器在送出表單**之前**就做的檢查，不需要寫任何 JS：不符合規則時瀏覽器會自動擋下 `submit` 事件、顯示原生提示泡泡，JS 的 `submit` callback 根本不會被呼叫到。這跟後端驗證是兩層不同防線——前端驗證是為了即時回饋、減少不必要的 API 呼叫，後端驗證才是真正擋壞資料的最後一道關卡（前端驗證可以被繞過，例如直接用 `curl`/Postman 打 API）。`whitelist-form` 的 `pattern="[A-Za-z0-9_]{3,16}"` 特地跟後端 `server.py` 裡的 regex 寫成一樣的規則，讓使用者在填表單當下就能拿到跟後端一致的格式回饋。

**除錯紀錄**

| 問題 | 根因 | 如何發現 | 解法 |
|---|---|---|---|
| `chat.js` 的 `loadMessages()` 每 3 秒 `setInterval` 輪詢一次，但完全沒有 `try/catch`；只要有一次 fetch 失敗（網路不穩、伺服器重啟瞬間），就會丟出 unhandled promise rejection，而且會每 3 秒重複發生 | 原本的 polling 函式只假設 fetch 一定會成功，沒有把「網路失敗」當作正常情境處理 | 複查所有 `fetch` 呼叫時發現只有表單送出的 POST 有包 `try/catch`，GET/polling 類（`status.js`、`chat.js`、`friends.js`、`groups.js`、`trade.js`、`whitelist-review.js`）完全沒有 | 全部補上 `try/catch`；輪詢類（聊天室）失敗時只 `console.error`，不洗掉畫面上原本的訊息；一次性載入類（好友/群組/交易/審核列表）失敗時改成在列表裡顯示一行「無法載入...，請重新整理頁面」，不讓畫面空白又沒有任何提示 |

**心得**
_待填_

---

## W14 — Session/Cookie 正式定案 + 程式結構整理 + 選配的通知/圖表

**本週目標**：對應課程 W08（OAuth概念比較）、W09（JWT）、W10（Session/Cookie）、W11（整合重構）。把目前暫用的 `sessionStorage` 前端擋法，換成真正的後端驗證機制；順便把累積的程式整理乾淨。

**完成清單**
- [x] 決定並實作 session/cookie（或 JWT）保存登入狀態的具體做法，設定 `httponly`/`secure`/`samesite`，並說明為什麼選這個而不是另一個
- [x] 把 W11 的 `/api/chat` POST、W12 的 `/api/trade-posts` POST、白名單審核頁 掛上真正的後端登入驗證（例如 `require_login` 的 dependency），取代目前只靠前端 `sessionStorage` 擋的暫時做法——範圍比原計畫更大：`/api/status`、`/api/whitelist-apply`、`/api/chat`（GET+POST）、`/api/friends`（GET+POST）、`/api/groups`（GET/create/join）、`/api/trade-posts`（GET+POST）、`/api/whitelist-requests`（GET+review）、`/map` 全部都掛上了
- [ ] （已決定跳過，見下方說明）把 `server.py` 依功能拆成多個 router 模組（auth / status / whitelist / chat / trade），`database.py`/`models.py` 的資料庫 schema 定稿——schema 本身已經定稿（這週新增 `UserSession` 之後沒有再變動的計畫），只有「拆成多檔案」這個純結構整理的部分決定跳過
- [x] 評估「管理員登入」要做到什麼程度：沿用 W12 白名單審核頁當時就做過的決定——不做獨立管理員角色，任何登入的玩家都能用審核頁（因為是小型、邀請制的私人伺服器社群，不是公開營運，信任模型本來就是「登入的人都是認識的朋友」）。**不**串接 Mac mini 既有 `panel/` 的 auth。
- [x] 完整走一次「註冊 → 登入 → 查詢伺服器狀態 → 申請白名單 → 聊天 → 交易看板 → 看地圖 → 審核白名單 → 登出」流程，確認未登入時各功能真的被後端擋下來（不是只擋畫面）——用 `curl` 帶/不帶 cookie 分別測過每一條路由，詳見 `lesson_file/changeLog.md` Step 4
- [ ] （時間允許再做，已決定跳過）Discord webhook 通知：伺服器上下線、白名單核准時發通知
- [ ] （時間允許再做，已決定跳過）在線人數歷史圖表：定期記錄 `/api/status` 查詢結果，畫成簡單折線圖

**本週 Web 概念**
**Session/Cookie vs JWT 的取捨**：這次選的是傳統的「後端 session」做法，不是 JWT。具體實作：登入成功時，後端產生一組隨機字串（`secrets.token_urlsafe(32)`）存進資料庫的 `sessions` 表（記錄對應的 `user_id`），同時透過 `Set-Cookie` 把這組字串送給瀏覽器，瀏覽器存成一個 `httponly`（JS 讀不到，降低 XSS 偷 token 的風險）、`samesite="lax"`（同網站的請求才會自動帶，降低 CSRF 風險）的 cookie。之後每次請求，瀏覽器會自動帶著這個 cookie，後端用它去資料庫查對應的使用者。選這個而不是 JWT 的理由：(1) 這學期課程把 Session/Cookie 跟 JWT 當成兩個獨立主題（JWT 是 W09、Session/Cookie 是 W10），這次刻意練習跟聊天室/好友系統用同一套「存進資料庫查」的思維模式，而不是 JWT 那種自我驗證、不查資料庫的簽章 token。(2) Session 的登出是真的登出——資料庫那筆 session 刪掉，那組 cookie 就永久失效；JWT 在到期之前即使使用者按登出，伺服器端沒辦法讓那個 token 真的失效（除非額外做 blocklist），對這個專案「馬上要能展示登出有效」的需求來說，session 更直覺。

**後端驗證取代前端信任**：這次順便修掉一個因為先前只做「前端 sessionStorage 擋」而一直存在的洞——之前聊天室/好友/群組/交易貼文的 POST body 裡都要求前端自己送一個 `username` 欄位，然後後端直接相信這個欄位、拿去當作發言者/操作者身分。這代表任何人只要懂得打 API，就能在 body 裡填別人的 `username` 冒充發言。改成後端 session 驗證之後，這些路由全部改成用 `require_login` 這個 dependency 回傳的 `current_user`（從資料庫查出來的真實身分）去決定「這是誰在操作」，前端完全不需要（也不被允許）自己宣告身分。

**除錯紀錄**
_待填_

**心得**
_待填_

**跳過項目的說明**：`server.py` 拆成多檔案 router 是純粹的程式碼結構整理，不影響任何功能是否能動、也不影響資安——跟這學期一直以來的排序原則（2026-11-18 那次「優化類項目集中挪到最後幾週，先求功能完整」的決定）一致，時間緊迫下決定跳過，優先把 W15 的文件收尾跟部署驗證做完。如果最後還有餘裕會回來做；沒有做到也不影響任何已完成功能的正確性。

---

## W15 — 正式部署驗證 + 文件與展示收尾

**本週目標**：確保公開網址上的最終版本真的能動，並把文件/簡報更新成跟實作一致，準備期末展示。

**完成清單**
- [ ] 透過 IIS 反向代理的公開網址重新測試整個流程（所有功能都要測，不只首頁），確認沒有 CORS、路徑、cookie-domain 等部署後才會出現的問題——**這一項需要你自己在實際部署環境執行**，我沒辦法從這裡連到課程的 IIS 公開網址。下面列出需要你手動檢查的清單：
  - [ ] 啟動 uvicorn 時有設定 `ROOT_PATH`（學號前綴）跟 **`COOKIE_SECURE=true`**（這個是 W14 新增的，公開網址是 `https://` 才需要設，本機 `http://` 測試不要設）
  - [ ] 用瀏覽器開公開網址（`https://demo.wke.csie.ncnu.edu.tw/s112213070/`），走一次「註冊 → 登入 → 查狀態 → 申請白名單 → 聊天 → 加好友 → 建群組 → 交易看板 → 看地圖 → 審核白名單 → 登出」，特別注意：
    - 登入後重新整理頁面，確認沒有被導回登入頁（如果被導回，很可能是 `COOKIE_SECURE` 沒設對，cookie 沒送出去）
    - 打開瀏覽器 devtools 的 Application/Storage 分頁，確認 `session_token` cookie 存在、`HttpOnly` 打勾
    - 登出後，確認真的回到登入頁，且瀏覽器上一頁/重新整理受保護頁面會被擋下
  - [ ] 確認 `/api/docs` 在公開網址下也能正常開啟（驗證 `ROOT_PATH` 有正確生效）
- [x] 更新 `README.md`、`docs/proposal.md`/`architecture.md`/`security.md` 反映最終實際功能
- [~] 把簡報（roadmap 投影片）更新成「已完成」vs「未完成」的對照，確認跟實作一致——對照表的**內容**已經寫好（`docs/proposal.md` 第 7 節），但實際把這個對照表做進 `lesson_file/IT108_企劃書.pptx` 投影片這件事，我沒有主動去改你的簡報檔案，需要你自己把那張表複製過去，或是明確叫我用 pptx 工具直接幫你改
- [x] 準備期末展示 demo 流程（示範順序、要秀哪些功能、備用方案如果網路臨時出問題）——寫在 `docs/final-report.md` 第 8 節

**本週 Web 概念**
**部署後才會出現的問題，為什麼本機測試測不出來**：`COOKIE_SECURE` 的 `secure` cookie 屬性是瀏覽器的規則——標記 `secure=True` 的 cookie，瀏覽器**只會在 https 連線下才送出**，在 http 連線下即使 cookie 存在也不會被帶上。這代表兩種方向都要注意：如果本機 `http://127.0.0.1` 開發時誤把 `COOKIE_SECURE` 設成 `true`，登入會「看起來成功」（`/api/login` 回應 200），但接下來每一個請求瀏覽器都不會帶上那個 cookie，後端 `require_login` 查不到 session，整個網站馬上又變成「未登入」——這個 bug 在本機測的時候用的協定（http）就直接決定了會不會發生，跟程式邏輯寫得對不對無關。反過來，如果部署到 `https://` 的公開網址卻忘記把 `COOKIE_SECURE` 設回 `true`，網站功能上不會壞（`secure=False` 的 cookie 在 http、https 連線下都能送出），只是少了「這個 cookie 只能在加密連線上傳輸」這層保護，是資安弱化、不是功能壞掉，也因此更容易被忽略。這類「只跟當下的協定/網域/路徑前綴有關、程式邏輯本身沒有錯」的問題，是本機測試測不出來的，只能在真正部署的環境裡實際測一次。

**除錯紀錄**

| 發現的問題 | 根本原因 | 修法 |
|---|---|---|
| 送出超過 500 字的聊天訊息，前端顯示「已送出」成功，但訊息其實被悄悄截斷成 500 字 | `schemas.py` 的 Pydantic model 完全沒有長度限制，跟資料庫欄位（`ChatMessage.message` 是 `String(500)`）對不起來；本機 MySQL 不是 strict mode，欄位超長不會報錯，而是直接靜默截斷 | 在 `schemas.py` 每個欄位加上對應資料庫欄位長度的 `Field(max_length=...)`，並新增一個 `RequestValidationError` 的全域 exception handler，讓驗證失敗時回傳清楚的 `{"error": "..."}` 錯誤，而不是讓資料庫悄悄把資料砍斷 |
| 註冊時 `email` 欄位只是普通字串，填「不是 email 的文字」後端完全不會擋下來，前端 `type="email"` 的擋法一樣可以繞過 | 後端從來沒有真的驗證過 email 格式，只有前端 HTML5 的 `type="email"` 在擋 | `UserCreate.email` 改用 Pydantic 的 `EmailStr`（新增 `email-validator` 套件依賴），跟前端一致，後端也真的驗證格式 |
| 註冊時使用者名稱/密碼長度前端有 `minlength` 擋，後端完全沒有對應限制 | 同上，後端沒跟上前端 W13 補的 HTML5 驗證規則 | `UserCreate.username`/`password` 補上跟前端一致的 `min_length`/`max_length` |

這三個問題都是同一類：W13 只補了前端的 HTML5 驗證，但後端從頭到尾沒有對應跟上，違反了這學期一直強調的「前端驗證只是使用者體驗，後端驗證才是真正的防線」原則（見 W13 的「本週 Web 概念」）。是在使用者要求「把各個方面的功能都完善」之後主動全面檢查程式碼才發現的，不是原本 W13-W15 計畫清單裡列出的項目。

**心得**
_待填_

---

## 課程週次外 — 功能完善（使用者於 2026-12-16 要求）

**背景**：W13-W15 的計畫內容全部完成、推上 GitHub 之後，使用者要求「把各個方面的功能都完善」。確認範圍後（功能查缺補漏 + 由 Claude 全面檢查決定），陸續做了以下兩件事：

**完成清單**
- [x] 全面複查後端輸入驗證，修掉聊天訊息超長被悄悄截斷的問題（詳見上方 W15 的除錯紀錄）
- [x] 好友/群組加上各自的聊天功能——原本只有一個所有人共用的全站聊天室，好友之間、群組成員之間都還沒辦法私下聊天

**好友/群組聊天功能的設計**：
- 新增兩個資料表：`GroupMessage`（`group_id` + `username` + `message`）、`DirectMessage`（`sender_id`/`receiver_id`/`sender_username` + `message`）。
- 新增 4 條 API：`GET`/`POST /api/groups/{group_id}/messages`（群組聊天室）、`GET`/`POST /api/friends/{friend_username}/messages`（好友私訊）。
- **授權檢查是這次設計的重點**：群組聊天室的路由會先查 `GroupMember` 表確認目前登入的使用者真的是這個群組的成員，不是任何登入的人都能貼訊息進任何群組；好友私訊的路由會先查 `Friendship` 表確認兩人真的是好友，不是任何人都能直接私訊任何使用者。這跟 W14 補後端登入驗證時建立的「不能只信任前端傳來的身分」原則是同一套思路，延伸套用在「這個人是不是真的有權限看/寫這個聊天室」上。
- 前端：`homepage.html` 新增一個「好友/群組聊天」面板，好友列表/群組列表的項目改成可以點擊，點了哪個好友/群組就在這個面板顯示對應的對話並開始 3 秒 polling；原本的全站聊天室完全沒變動，兩種聊天室並存。

**本週 Web 概念**
**授權（Authorization）跟身分驗證（Authentication）是兩件不同的事**：W14 做的 `require_login` 只回答「你是誰」（身分驗證），但「你是誰」不代表「你能看這個資源」。這次好友私訊/群組聊天室的路由，除了跟其他路由一樣要先通過 `require_login`，還要再多一層檢查：這個已登入的使用者，對「這個群組的訊息」或「跟這個人的對話」是不是真的有權限。少了這層檢查的話，即使有登入驗證，任何登入的人還是可以用 URL 猜測（例如直接打 `/api/groups/3/messages`）去偷看或冒充發言到自己沒加入的群組/沒加的好友對話裡——這跟 W14 修的身分冒充漏洞是同一種類型的問題，只是這次是「越權存取別人的資源」，不是「冒充別人的身分」。

**除錯紀錄**
- 用 `curl` 模擬兩個帳號互動時，第一次測試故意先跳過加好友直接打私訊 API，確認真的會被擋下（403），再加好友後重測一次確認可以正常對話；群組聊天室也用同樣手法先用非成員帳號測試會被擋，再加入群組後重測。這個「先測應該失敗的情況，再測應該成功的情況」的順序，比只測成功案例更容易抓到授權檢查漏寫的情況。
- 使用者實際用自己帳號（Kevin）測試時回報「既有的好友/群組沒有聊天功能」，查了資料庫確認 Kevin 既有的好友關係/群組成員資料完全正常，判斷是瀏覽器快取了改版前的 `homepage.html`/`friends.js`/`groups.js`（伺服器沒有特別設定 `Cache-Control`，靜態檔案改版後瀏覽器不一定會重新抓）。這不是程式邏輯的 bug，但提醒之後測試前端改動時，要先確認瀏覽器載入的是最新版本（強制重新整理），不要在還沒排除快取可能性之前就急著去查程式碼。
- 使用者接著回報新加的聊天面板放在主內容區最下面，捲到最下面才看得到，不夠直覺，要求搬到跟好友/群組列表同一塊（右側欄），並把好友/群組合併成同一個分頁選單切換，點進聊天後隱藏列表、加上返回鍵——這是 UI 資訊架構的調整，不是功能壞掉，把 `#direct-chat-box` 從主內容區移到 `.right-panel`，跟 `#contacts-section`（好友/群組分頁選單）同一個容器內切換顯示/隱藏。

**心得**
_待填_

---

## 課程週次外 — 管理員/一般使用者區分 + 介紹頁 + 版面重構（使用者於 2026-12-16 要求）

**完成清單**
- [x] 區分管理員跟一般使用者：一般使用者看不到、也打不進白名單審核頁
- [x] 新增一個介紹網站的公開頁面（`about.html`），登入前就能看
- [x] 首頁加上獨立的 header，sidebar（左）跟好友/群組欄（右）改成貼齊視窗左右兩側

**管理員權限的設計**：`models.py` 的 `User` 其實早就有一個 `role` 欄位（預設 `"player"`），只是從來沒有拿來做權限判斷。這次直接沿用這個欄位，不新增資料表：
- 後端新增 `require_admin`（包著 `require_login`，多檢查 `current_user.role == "admin"`），掛到 `/api/whitelist-requests`（GET）跟 `/api/whitelist-requests/review`（POST）這兩條——白名單**申請**（`/api/whitelist-apply`）本來就是給一般玩家用的，不能跟著一起鎖住，只鎖「審核」相關的兩條。
- 新增 `GET /api/me` 回傳 `{username, role}`，讓前端知道目前登入的人是不是管理員。
- 手動把資料庫裡 Kevin 這個帳號的 `role` 改成 `"admin"`，其他帳號維持 `"player"`。
- 前端兩層防呆：首頁的「白名單審核」連結，一般玩家會被 JS 直接移除（看不到入口）；就算直接打開 `whitelist-review.html` 的網址，頁面載入時也會先打 `/api/me` 確認身分，不是管理員就 alert 並導回首頁。但**真正擋住的是後端的 `require_admin`**，前端這兩層只是體驗上的提示——這跟 W14 一路強調的「後端才是真正防線」原則一致。

**介紹頁**：新增 `sites/about.html`（+`about.css`），放在登入前就能看的公開頁面，說明這個網站是做什麼的、有哪些功能，底部有「立即登入/註冊」按鈕連回 `index.html`；`index.html` 也加了一個小連結連過去。這個頁面沒有 `auth-guard.js`，本來就不需要登入。

**首頁版面重構**：原本 `<header>` 包在 `<main>` 裡面、整個 `.page-layout` 置中並限制最寬 960px。改成：
- 新增一個獨立、跨滿整個視窗寬度的 `<header class="site-header">`（含標題、「關於這個網站」連結、登出按鈕），`position: sticky` 固定在頂端。
- `.page-layout` 拿掉寬度限制（`width: min(100%,960px); margin:0 auto`），改成 `width:100%`，讓左側 sidebar、右側好友/群組欄真的貼齊視窗兩側（中間留一圈 `padding` 當呼吸空間，不是完全 0 間距）。

**本週 Web 概念**
**角色型授權（Role-Based Access Control）**：W14 的 `require_login` 只分「有沒有登入」兩種狀態，這次的 `require_admin` 是在這之上再分一層「登入的人裡面，誰是管理員」。實作上刻意讓 `require_admin` 直接包著 `require_login`（`Depends(require_login)` 當作 `require_admin` 的參數），而不是重新寫一次「查 cookie、查 session」的邏輯——這樣兩層檢查共用同一套身分驗證結果，只是多加一個角色比對，避免同樣的邏輯寫兩遍。

**除錯紀錄**
- 幫 `whitelist-review.js` 的 `loadReviewRequests()` 順便修了一個潛在 bug：原本收到非 200 的回應時（例如現在新增的 403），程式碼會直接把錯誤物件 `{"error": "..."}` 當成陣列呼叫 `.slice()`，在瀏覽器 console 丟出未攔截的例外，畫面卻不會顯示任何錯誤訊息（因為例外發生在 try/catch 區塊外面）。現在改成先檢查 `response.ok`，不是 200 就丟到 catch 區塊統一顯示「無法載入白名單申請，請重新整理頁面」。這個 bug 原本不會被觸發（因為過去唯一的失敗情況是 401，已經被處理掉了），是這次新增 403 情況後才會真的發生，所以在加 403 的同時一起修掉。
- 使用者回報 `index.html` 的版面因為新加的「關於這個網站」連結跑掉了：`.about-link`當初給了 `margin: -12px 0 12px`，負的上邊界在 CSS Grid 的格線裡不會跟上一個格子的 margin 合併抵銷，而是直接把這個項目往上推，疊到 `h1` 的區域——拿掉負邊界，改成單純的 `margin: 0 0 8px` 就恢復正常。
- 使用者回報首頁中間的主內容區「填滿」到緊貼著 sidebar，想要有間隔：原因是 `.homepage-container` 原本是 `flex: 1`，會把 sidebar 跟右側欄以外的所有剩餘空間都佔滿。改成 `flex: 0 1 700px; margin: 0 auto;`——限制最大寬度 700px，且用 flexbox 的 auto margin 機制把多出來的空間平均分配到左右兩側，螢幕越寬，main 跟兩側 sidebar 的間隔就越明顯，不會整個貼在一起。手機版（`max-width:680px`）的 media query 另外覆寫回 `flex:1 1 auto; margin:0`，因為那個尺寸下版面本來就改成上下堆疊，不需要這個限制。

**心得**
_待填_

---

## 課程週次外 — index.html 與 about.html 補上 header + sidebar

**完成清單**
- 把 `homepage.html` 的共用版面 CSS（`:root` 變數、`.site-header*`、`.page-layout`、`.sidebar*`）抽成獨立的 `sites/css/shared.css`，三個頁面共用。
- `index.html`（登入頁）與 `about.html`（公開介紹頁）都改成跟 `homepage.html` 一樣的「上方 header + 左側 sidebar + 中間主內容」版面。

**本週 Web 概念**：CSS 重複程式碼的抽取（extract shared styles）。三個頁面原本各自複製貼上同一份 `:root` 顏色變數跟 header/sidebar 樣式，改一個地方（例如想換主題色）就要同步改三份、容易漏改或改歪。抽成 `shared.css` 之後，共用的視覺規則只有一份，頁面各自的 CSS 只留「這個頁面獨有」的樣式，這是避免程式碼重複（DRY, Don't Repeat Yourself）在 CSS 上的實際應用。

**除錯紀錄**
- 幫新加的 `.auth-container`（index.html）、`.about-container`（about.html）補上跟 `.homepage-container` 一樣的手機版覆寫（`flex: 1 1 auto; margin: 0;`）。原因：這三個容器桌面版都用 `flex: 0 1 700px; margin: 0 auto;` 限制寬度並置中，但手機版的 `.page-layout` 會把 `flex-direction` 切成 `column`，這時候同一個 `flex-basis` 影響的軸向從「寬度」變成「高度」，如果沒覆寫，手機上這塊內容會先被撐出一個 700px 高的框再收縮，畫面會不自然。這個問題在 Step 11 幫 `.homepage-container` 加寬度限制時就已經發現並修過，這次加新頁面時記得比照辦理，避免同個坑踩兩次。

**心得**
_待填_

---

## 課程週次外 — 補齊 trade.html / map.html / whitelist-review.html 的 header + sidebar

**完成清單**
- 檢查發現 `trade.html`/`map.html`/`whitelist-review.html` 還是舊版的土炮 header（標題 + 單一返回連結），沒有 sidebar，跟已經改版的 `homepage.html`/`index.html`/`about.html` 格式不一致，這次補齊成一樣的 `.site-header` + `.sidebar` 結構，並且每頁都加上登出按鈕。

**本週 Web 概念**：共用邏輯的抽取不只發生在 CSS，JS 也一樣。原本「登出按鈕事件」跟「非管理員隱藏白名單審核連結」這兩段邏輯寫死在 `homepage.js` 裡，只有首頁有登出功能。這次要讓 4 個登入後頁面都有一樣的 header/sidebar 行為，如果照抄貼到每個頁面的 JS 檔案，之後要修都要改 4 次、容易漏改。改成抽出 `logout.js`、`sidebar-admin.js` 兩個共用檔案，每個需要的頁面各自用 `<script>` 標籤載入，邏輯只維護一份——這跟 CSS 抽 `shared.css` 是同一個設計原則（DRY），只是換成 JS 層面。

**除錯紀錄**
- 補完共用腳本後用 `grep` 確認 `sites/js/*.js` 裡沒有任何程式還在抓舊的 `.back-link`/`.trade-header`/`.map-header`/`.review-header`（這些 class 已經被新版 header 取代），避免改了 HTML/CSS 卻漏改 JS，導致某個按鈕明明存在畫面上、JS 卻抓不到元素而完全沒反應。
- `map.html` 刻意不跟其他頁面一樣限制主內容寬度 700px，而是讓 `.map-container` 用 `flex: 1` 撐滿剩餘空間——因為地圖本來就該盡量大張，跟文字內容頁「版面太寬反而不好讀」的考量方向相反，格式一致不代表每個細節都要照搬。

**心得**
_待填_

---

## 課程週次外 — 線上玩家頭像牆（結合好友系統）

**完成清單**
- `User` 新增 `minecraft_username` 欄位，讓每個帳號可以自己綁定對應的 Minecraft 遊戲內名稱。
- `/api/status` 多回傳目前線上玩家名單（名稱 + UUID），首頁渲染成一排頭像，好友會額外標示出來。

**本週 Web 概念**：**ORM 的 `create_all()` 不是資料庫遷移工具**。這次在 `models.py` 的 `User` 加了一個新欄位，但程式啟動時呼叫的 `Base.metadata.create_all(bind=engine)` 只會幫「還不存在的資料表」建表，對已經存在的 `users` 表**不會**自動補上新欄位——如果沒發現這件事，程式碼裡寫了 `current_user.minecraft_username = ...`，但資料庫根本沒有這個欄位，執行時會直接噴 SQL 錯誤。正式的專案通常會用 Alembic 這類遷移工具來追蹤、套用資料庫結構的變化；這個專案規模小、沒有導入遷移工具，所以改成寫一支一次性腳本，用 `sqlalchemy.inspect` 先確認欄位真的不存在，再手動下 `ALTER TABLE ... ADD COLUMN ...`。這是「ORM 定義的 schema」跟「資料庫實際的 schema」可能不同步的一個實際案例。

**除錯紀錄**
- 原本想做「線上玩家是好友就標示」，但發現網站帳號（登入用的 username）跟 Minecraft 遊戲內名稱完全沒有對應關係存在資料庫裡（連白名單申請紀錄都只存 `minecraft_id`，沒存是哪個網站帳號送出的）。跟你討論後決定額外做一個「使用者自己綁定 Minecraft 名稱」的欄位跟表單來補上這個對應關係，而不是假設兩者名稱相同、硬比對導致永遠比對不到。
- 技術可行性沒辦法只靠文件判斷：`mcstatus` 回傳的 `players.sample` 理論上該有線上玩家名單，但伺服器剛好 0 人在線時這欄位自然是空的，沒辦法區分「伺服器真的沒有廣播這個資訊」跟「單純現在沒人在線」。解法是請你實際上線後重新查詢一次，才確定這個欄位真的有資料，避免整個功能建立在一個沒驗證過的假設上。

**心得**
_待填_

---

## 課程週次外 — 好友地圖定位（點好友直接飛到他在地圖上的位置）

**完成清單**
- 新增 `/api/friends/map-locations`，查詢好友目前在 BlueMap 地圖上的即時座標。
- 好友列表裡，正在遊戲上線的好友名字旁會出現「📍 地圖」按鈕，點下去地圖會自動飛到他的座標。

**本週 Web 概念**：**沒有官方文件時，直接讀程式的原始碼（或編譯後的程式碼）確認行為**。這次要讓地圖「點了直接飛過去」，需要知道 BlueMap 網頁版怎麼解析網址列的 `#` hash，但官方沒有寫清楚的文件。做法是把 BlueMap 前端打包後的 JS 檔直接下載下來，用 `grep` 找到負責讀寫網址 hash 的函式（`updatePageAddress`/`loadPageAddress`），讀原始碼確認格式剛好是 10 個用 `:` 分隔的欄位。這跟平常查 API 文件的流程不一樣，但對開源、前端程式碼本來就會送到瀏覽器執行的專案來說，「原始碼就是最準確的文件」，遇到文件不足時是一個可行的查證方式。

**除錯紀錄**
- 做這個功能前，先特別驗證 BlueMap 回傳的玩家資料有一個 `foreign` 欄位：同一個玩家在「主世界」地圖查到的是 `foreign:false`，但在「地獄」「終界」地圖查到的是 `foreign:true`（顯示的是跨世界的參考位置，不是玩家真正所在的世界）。如果沒注意到這個欄位，隨便抓第一個查到的地圖資料就當作玩家的真實位置，很可能把玩家定位到錯的世界去。

**心得**
_待填_

---

## 課程週次外 — 交易看板物品圖示化

**完成清單**
- 交易看板的「我有什麼/想換什麼」從打字輸入改成點選 Minecraft 物品圖示，貼文列表也會顯示對應圖示。

**本週 Web 概念**：**CSS 選擇器優先權（specificity）在共用樣式規則時容易踩到的坑**。這次新增一個「選物按鈕」，希望它長得像一般輸入框，但因為它剛好也是 `<button>`，落在原本 `#trade-form button { ...綠色漸層... }` 這條規則的範圍內——而且因為那條規則用了 `#id` 選擇器，優先權天生比我新寫的 `.item-picker-trigger` 這個 class 規則高，不管程式碼寫的順序前後，瀏覽器永遠會套用優先權較高的那條。解法是把原規則改成 `#trade-form button:not(.item-picker-trigger)`，用「排除」的方式明確劃出範圍，而不是單純疊加新規則、祈禱它會生效。這是維護共用樣式規則時常見的陷阱：新增一個符合舊規則選擇器範圍的新元素，卻忘記回頭檢查舊規則會不會意外套用上去。
- **外部素材來源要先驗證，不要假設**：這次用第三方 GitHub 素材庫（`InventivetalentDev/minecraft-assets`）透過 jsdelivr 這個免費 CDN 來顯示 Minecraft 物品圖示。寫 UI 之前，先用 `curl` 把候選的 30 幾個物品 id 逐一打一次對應的圖片網址，確認真的回 200，而不是看到一兩個能用就假設全部都行——結果真的抓到兩個會 404 的（`shield`、`enchanted_golden_apple`，這兩種道具用的是特殊渲染方式，沒有單張靜態圖），事先篩掉，避免選單裡出現破圖。

**除錯紀錄**
- 列表渲染舊貼文時，要能同時處理「新格式」（點圖示產生的「中文名 x數量」）跟「舊格式」（資料庫裡本來就有、人工打的「泥土*2」這種格式）。用正規表達式解析，解析不出來就單純顯示原始文字、不補圖示，不會因為格式對不上而報錯讓整頁壞掉——新舊資料格式可以並存，不用特地寫遷移腳本去轉換歷史資料。
- **`hidden` 屬性跟自訂 CSS 的 `display` 規則打架**：你實測回報選物彈窗「選了沒反應、關不掉」。原因是 `.item-picker-modal` 這條規則直接寫 `display: flex`，跟瀏覽器內建處理 `hidden` 屬性的規則 `[hidden] { display: none }` 優先權（specificity）剛好相等——優先權同分時，網站自己的樣式表一定贏過瀏覽器內建樣式表，所以不管 JS 有沒有把 `hidden` 屬性加上去，彈窗永遠是 `display:flex`，一直顯示在畫面上，JS 邏輯其實都正常執行，只是完全沒有視覺反應。修法是把 `display:flex` 改寫成 `.item-picker-modal:not([hidden]) { display: flex; }`，讓顯示只在沒有 `hidden` 屬性時成立。以後只要是「用 `hidden` 屬性＋JS 切換顯示/隱藏」的元件，都要記得檢查自己的 CSS 有沒有在同一個選擇器上寫死 `display`，才不會讓 `hidden` 屬性被蓋過去。

**心得**
_待填_

---

## 課程週次外 — 白名單審核看板拖曳

**完成清單**
- 白名單審核頁改成三欄看板（待審核／已核准／已拒絕），用 HTML5 原生拖曳 API 把申請卡片拖到其他欄位即可變更狀態。

**本週 Web 概念**：**HTML5 原生拖曳 API**（`draggable` 屬性 + `dragstart`/`dragover`/`drop`/`dragleave`/`dragend` 事件）。這是瀏覽器內建、不需要任何外部函式庫就能做出「拖曳」互動的方式。幾個容易忽略但很關鍵的細節：(1) `dragover` 事件預設會被瀏覽器擋下來（瀏覽器預設「大部分元素都不能被丟東西進去」），一定要在 `dragover` 的處理函式裡呼叫 `event.preventDefault()`，否則放開滑鼠根本不會觸發 `drop` 事件；(2) 被拖曳的資料（這裡是申請的 `index`）要透過 `event.dataTransfer.setData()`/`getData()` 在 `dragstart` 跟 `drop` 之間傳遞，不能直接用一般的 JS 變數，因為拖曳的來源元素跟目標元素在技術上是透過瀏覽器原生機制溝通，不是單純的函式呼叫。

**除錯紀錄**
- 原本後端的審核 API 只接受把狀態改成「已核准」或「已拒絕」，因為舊版 UI 本來就只有這兩個按鈕。改成拖曳看板之後，使用情境變成「管理員可能核准錯了，想拖回待審核重新考慮」，這種「改回待審核」的操作在舊 API 設計裡完全沒有對應的選項，會直接被 400 擋掉。補上後端多允許 `pending` 這個狀態值，才讓三欄之間可以互相自由拖曳，不會有「只能往前，不能往回」的死角。
- 測試這個功能時要動到真實的 `data/whitelist_requests.json`（裡面已經有真實的申請紀錄，不是空的測試資料）。做法是先送一筆有明顯標記的測試申請（`minecraft_id: "dragtest123"`），跑完所有測試後，寫一支小腳本把這筆測試資料精確濾掉，而不是把整個檔案清空重寫，確保測試前後，真實資料一筆都沒有被動到。

**心得**
_待填_

---

## 課程週次外 — 白名單審核看板：暫存儲存機制、三色邊框、已核准/黑名單名單分流

**完成清單**
- 拖曳卡片不再立刻生效，改成暫存＋手動按「儲存變更」才真正送出；離開頁面前若有未儲存變更會跳出瀏覽器的離開確認；三欄邊框改成黃/綠/紅方便辨識。
- 新增「已核准名單」「黑名單」兩個獨立的條列式清單，已核准/撤銷後進黑名單的玩家都移出看板，用立即生效的按鈕管理。

**本週 Web 概念**：**用狀態值的種類本身來保證業務規則，而不是寫額外的 if 判斷**。使用者要求「審核階段直接拒絕的申請不能進黑名單，只有已核准玩家被撤銷才能進黑名單」。如果用同一個 `rejected` 狀態代表兩種情境，就必須額外記錄「這個 rejected 是從 pending 來的還是從 approved 來的」，寫起來囉唆又容易漏判。這次的做法是乾脆切出第四種狀態 `blacklisted`，而且**在程式結構上只留一個入口能到達它**（已核准名單的「加入黑名單」按鈕），看板的拖曳邏輯從頭到尾不知道 `blacklisted` 這個狀態的存在。這樣「規則」不是用程式碼判斷式去檢查出來的，而是直接讓錯誗的路徑在設計上就不存在——這比到處加 `if` 檢查更不容易漏寫、也更不容易在未來改程式碼時不小心破壞規則。

**除錯紀錄**
- 瀏覽器的 `beforeunload` 事件沒辦法自訂提示文字內容——現代瀏覽器基於安全理由（避免惡意網站用假的提示文字騙使用者留下來、或偽裝成系統訊息），統一都只顯示瀏覽器自己內建、固定格式的「確定要離開這個網站嗎？」，網站只能決定「要不要觸發這個提示」（呼叫 `preventDefault()` + 設定 `returnValue` 為非空值），不能決定提示寫什麼。這是刻意的瀏覽器安全限制，不是程式沒寫好。
- 清理測試資料時發現，白名單申請資料裡本來真實存在的兩筆紀錄，狀態已經從預設的 `pending` 變成 `rejected`——這不是這次測試造成的，是使用者自己在前幾輪測試看板拖曳功能時，在瀏覽器裡實際操作留下的結果。清理腳本只精確濾掉自己新增、有明顯標記的測試資料，沒有去動這兩筆真實紀錄，避免把使用者自己的操作結果誤判成「測試髒資料」而清掉。

**心得**
_待填_

---

## 課程週次外 — 全站排版統一：對稱 grid 置中法，取代逐頁補丁

**完成清單**
- 全站文字用 `html { font-size: 150% }` 等比例放大（因為全站都是 `rem` 單位，改這一行就動全站）。
- Header 標題置中、「返回首頁」移到 sidebar 底部、index.html 中文化。
- 把先前逐頁手動補丁的置中問題，改成寫在 `shared.css` 的統一 grid 架構，一次解決所有頁面（含未來新頁面）。

**本週 Web 概念**：**用「對稱的空白欄位」置中，比用 `position: absolute` 把元素抽出版面流程更穩定**。一開始遇到「sidebar 旁邊的內容沒有真正置中在頁面正中間」這個問題時，直覺的解法是把 sidebar 設成 `position: absolute`，讓它不再占用 flex/grid 的版面空間，這樣剩下的內容就能用 `margin: auto` 在「整個頁面寬度」裡置中。這個做法在單一頁面上看起來有效，但因為是每個頁面各自加一份補丁（而且不同頁面的主要內容性質不同：有些是固定寬度置中的卡片，有些是撐滿剩餘空間的地圖/看板），很快就變得不一致、顧此失彼，使用者回報「每個網頁都亂了」。

真正乾淨的解法是反過來想：不要把 sidebar 抽出版面，而是在**對面也留一塊一樣寬的空白欄位**，讓版面結構本身對稱（`220px sidebar | 1fr 內容 | 220px 留白`）。對稱了之後，中間欄位自然就會落在整個區塊的正中央，不需要任何 `position: absolute` 或額外計算。這個技巧額外的好處是：只要 header 跟內容區用「完全相同」的 grid 欄位寬度，兩者的欄位線會自動對齊，不用再手動調整 padding 去湊視覺對齊。

**除錯紀錄**
- CSS Grid 的子元素如果同時有舊的 `flex` 相關屬性（`flex: 0 1 700px` 這種），在父層從 `display:flex` 改成 `display:grid` 之後，這些 `flex-grow`/`flex-shrink`/`flex-basis` 會被瀏覽器直接忽略（grid item 不吃 flex 屬性），但也不會跳錯誤或警告——畫面上的徵兆只是「寬度卡控失效、元素撐滿整個欄位」。這種「沒有報錯、但樣式悄悄失效」的情況容易漏抓，必須在改變父層 `display` 屬性時，順手檢查所有子元素還在用哪些跟舊排版模型綁定的屬性（這次是 `flex: 0 1 Npx` 要全部改成 `max-width: Npx` 才能在 grid 底下繼續生效）。

**心得**
_待填_

---

## 課程週次外 — 新增公告欄（五個新方向的第 1 個）

**完成清單**
- 新增 `Announcement` 資料表 + `GET/POST/DELETE /api/announcements` 三支路由（讀取全員、發佈/刪除限 admin）。
- 新增 `announcements.html` 頁面，admin 才看得到發佈表單與每則公告的刪除按鈕。
- 既有五個頁面的 sidebar 都補上「公告欄」連結。

**本週 Web 概念**：**用「頁面自己檢查登入狀態再決定要顯示什麼」取代後端藏資料**。公告欄的發佈表單只給 admin 看，但做法不是後端回傳「少一個欄位」或用不同 API 區分身分，而是前端一律 fetch 同一支 `/api/me`，拿到 `role` 欄位後自己決定要不要把表單從 `hidden` 改成顯示。真正的安全邊界永遠在後端（`POST`/`DELETE` 路由本身用 `require_admin` 擋），前端的顯示/隱藏只是體驗上的順手，就算有人繞過前端直接打 API，後端還是會擋下來——這是這個專案從白名單審核的 sidebar 連結隱藏就開始沿用的同一套模式。

**除錯紀錄**
- 測試 admin 專屬路由時，直接把一個剛註冊的測試帳號在資料庫裡的 `role` 改成 `admin` 就立刻生效、不用重新登入——因為 `require_admin` 每次請求都會重新查一次資料庫裡的使用者列（`require_login` depends on session token 查 user），角色不是存在登入時產生的 session cookie 裡，所以後台改權限可以即時生效，不需要使用者登出再登入。

**心得**
_待填_

**追加（純前端）**：sidebar 加上「目前頁面反白」效果——用 JS 比對網址檔名和每個 sidebar 連結的 `href`，相符的那個加上一個會互換文字/背景顏色的 class。純粹靠前端 DOM/CSS 完成，不需要後端提供「目前在哪一頁」這種資訊，瀏覽器本來就知道自己網址是什麼。

**追加修正**：五個頁面的 sidebar 原本不完全一致（首頁少了指向自己的連結），統一補齊並把「返回首頁」改名成「首頁」，確保所有頁面的導覽選單內容、順序、文字都相同。

**除錯紀錄**：取消一次已經 commit 的變更時，先用 `git log` 比較本機與 `origin/main` 的落差，確認 `git push` 在被中斷時是否已經把內容送達遠端——這次確認還沒送達，所以只需要 `git reset --soft HEAD~1`（復原 commit 但保留所有檔案內容），不需要動到遠端或強制推送，風險小很多。

---

## 課程週次外 — 新增意見箱投票（五個新方向的第 2 個）

**完成清單**
- 新增 `Suggestion`、`SuggestionVote` 兩張資料表，與 `GET/POST /api/suggestions`、`POST /api/suggestions/{id}/vote`、`POST /api/suggestions/{id}/status` 路由。
- 新增 `suggestions.html`，任何登入玩家都能提案、投票；admin 多一個狀態下拉選單可以標記已採納/已婉拒。
- 六個頁面的 sidebar 都同步補上「意見箱」連結。

**本週 Web 概念**：**用「查得到就刪、查不到就建」實作一個不需要額外欄位的切換開關**。投票這種「再按一次就取消」的互動，不需要額外加一個布林欄位去記錄「目前是否已投票」，只要讓「這筆關聯資料存不存在」本身就代表那個狀態：投票紀錄存在＝已投票，不存在＝沒投票。按下按鈕時，後端只需要查一次「這個使用者對這筆提案的投票紀錄在不在」，在就刪掉（取消），不在就新增（投票），資料庫裡永遠不會有「已投票但值是 false」這種多餘狀態，邏輯簡單很多，也是這個專案裡好友、群組成員這些多對多關聯一路以來的共同寫法。

**除錯紀錄**
- 計算每筆提案的票數時，一開始容易寫成「對每一筆提案各自下一次 `COUNT` 查詢」，如果提案很多就會變成一次 API 請求觸發 N+1 次資料庫查詢。這次改成「一次把這批提案 id 範圍內的所有投票都抓出來，在 Python 的字典裡用迴圈累加」，整個列表只需要兩次查詢（提案本身一次、投票一次），不會隨提案數量線性增加查詢次數。

**心得**
_待填_

---

## 課程週次外 — 新增活動行事曆（五個新方向的第 3 個）

**完成清單**
- 新增 `Event`、`EventSignup` 兩張資料表，與建立/報名切換/刪除活動的路由。
- 新增 `events.html`，前端把活動依時間分成「即將舉行」「已結束」兩區塊顯示，不另外做月曆格狀 UI。
- 七個頁面的 sidebar 同步補上「活動行事曆」連結。

**本週 Web 概念**：**「行事曆」不一定要是真的月曆格子，分組＋排序就能達到同樣的實用效果**。使用者對行事曆的核心需求通常是「我接下來該參加什麼活動」跟「之前辦過什麼活動」，這兩個問題用一個依時間排序、分成兩區塊的清單就能回答，不需要畫出月份格狀的視覺月曆（那是行事曆的其中一種呈現方式，不是唯一解）。這次刻意選擇用前端的 `Date` 物件比較時間來分組，而不是在後端多開一支「只回傳未來活動」的 API，是因為「現在幾點」這個基準點本來就該用使用者瀏覽器當下的時間去判斷，而且同一份資料在前端可以同時算出兩個區塊，不用打兩次 API。

**除錯紀錄**
- 這次沒有遇到需要排查的錯誤，純粹是新增資料表跟路由，過程都跟既有功能的寫法一致。

**心得**
_待填_
