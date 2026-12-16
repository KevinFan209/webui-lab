# 資安檢查清單 (Security Checklist)

逐項評估專案是否存在以下風險，並記錄因應方式。最後更新：W14（2026-12-16）。

- [x] **XSS**：使用者輸入是否有適當跳脫/驗證，避免注入惡意 script？
- [x] **CSRF**：跨站請求是否有防護機制（如 token）？
- [x] **CORS**：API 的跨來源設定是否合理，未過度開放？
- [x] **Auth（身分驗證）**：登入/權限機制設計，session/cookie/JWT 的取捨與理由？
- [x] **輸入驗證**：前端與（若有）後端是否都對輸入做驗證，而非只信任前端？
- [ ] **HTTPS**：正式環境是否使用 HTTPS？
- [x] **密鑰管理**：API 金鑰/密碼是否曾出現在前端程式碼或 git 歷史中？
- [x] **依賴套件風險**：使用的第三方套件/CDN 是否可信？

## 這個專案的具體檢查項目

- [x] **不暴露私人管理後台**：Mac mini 上既有的 `panel/`（port 8209，含 RCON console、世界管理、備份還原等高危操作）跟這個公開網站完全不互通，公開網站也不放任何連結過去。
- [x] **不做自動化的高危操作**：白名單申請只「收件、存成待審清單」，不會自動對 Minecraft 伺服器執行任何指令；核准動作仍由管理員手動執行，避免任意使用者透過表單直接觸發伺服器端指令。
- [x] **輸入驗證（後端）**：`minecraft_id` 在後端用 regex（`^[A-Za-z0-9_]{3,16}$`，符合 Minecraft 正式使用者名稱格式）驗證，格式不對直接回 400，不寫入檔案；聊天訊息/交易貼文的必填欄位也都在後端 `.strip()` 後檢查是否為空。**（2026-12-16 補強）** 原本 `schemas.py` 的每個欄位都只是沒有限制的 `str`，跟資料庫欄位長度（例如 `ChatMessage.message` 是 `String(500)`）對不起來，實測發現超過 500 字的聊天訊息會被 MySQL 悄悄截斷而不是報錯；email 欄位也完全沒有格式驗證，後端能接受任何字串當 email。現在所有欄位都用 Pydantic 的 `Field(min_length=...,max_length=...)` 補上跟前端 HTML5 驗證一致的長度限制，`email` 改用 `EmailStr` 真正驗證格式，並新增一個 `RequestValidationError` 的全域 exception handler 統一回傳 `{"error": "..."}` 格式。詳見 `web.md` W15 的除錯紀錄。
- [x] **輸入驗證（前端，W13 補上）**：所有表單（register/login/chat/trade/whitelist/friends/groups）都加上 HTML5 `required`/`pattern`/`minlength`，不合法輸入在送出前就先被瀏覽器擋下來，減少不必要的 API 呼叫；後端驗證仍然保留，前端驗證不能取代後端驗證（前端可被繞過，例如直接用 `curl` 打 API）。
- [x] **使用者資料不進 git**：`data/whitelist_requests.json` 已加進 `.gitignore`，避免把申請者的資料 commit 進版本控制。
- [x] **XSS（W13 複查）**：全站所有會顯示使用者輸入的地方（聊天室訊息、好友/群組名稱、交易貼文、白名單申請內容）都只用 `textContent` 賦值；專案裡唯一出現的 `innerHTML` 用法都是 `innerHTML = ""`（清空容器），沒有任何一處把使用者輸入直接塞進 `innerHTML`。（2026-12-16 用 `grep -n "innerHTML" sites/js/*.js` 複查過一次，確認沒有遺漏。）
- [x] **CORS**：前端一律呼叫自己同網域的 API（same-origin，`fetch("/api/...")` 都是相對路徑），`server.py` 沒有加任何 CORS middleware，瀏覽器預設的 same-origin policy 就足夠。`/map` reverse proxy 雖然會連到 Mac mini 的內網位址，但那是伺服器對伺服器的 `httpx` 請求，不是瀏覽器直接跨來源呼叫，不受 CORS 規範約束，瀏覽器端看到的永遠是自己網域底下的 `/map/...`。
- [x] **依賴套件風險**：`requirements.txt` 裡的套件（`fastapi`/`uvicorn`/`sqlalchemy`/`pymysql`/`passlib[bcrypt]`/`mcstatus`/`httpx`/`email-validator`）都是 PyPI 上有大量使用者、持續維護的主流套件，沒有使用來路不明的套件或自行貼上的 CDN script；前端沒有引入任何第三方 CDN。
- [x] **密鑰管理**：目前專案裡沒有任何 API 金鑰；資料庫連線字串 `database.py` 用 `os.getenv("DATABASE_URL", "mysql+pymysql://root:@localhost/1151WebProgramming")`，預設值只是本機開發用、密碼本來就是空的，不是真正的機密，正式部署時可透過環境變數覆蓋，不會把正式密碼寫進程式碼或 git 歷史。
- [x] **Auth（身分驗證，W14 補上真正的後端驗證）**：原本的「登入保護」只在前端檢查 `sessionStorage`，可以被瀏覽器 devtools 繞過。W14 改成真正的後端 session：登入成功時產生一組隨機 token（`secrets.token_urlsafe(32)`），存進資料庫的 `sessions` 表並對應到使用者，同時用 `Set-Cookie` 送給瀏覽器（`httponly=True`、`samesite="lax"`）；之後 `server.py` 用 `require_login` 這個 dependency 在每個需要登入的路由檢查這個 cookie，查不到或查無對應使用者就直接回 401。這個 dependency 掛在 `/api/status`、`/api/whitelist-apply`、`/api/chat`（GET+POST）、`/api/friends`（GET+POST）、`/api/groups`（GET/create/join）、`/api/trade-posts`（GET+POST）、`/api/whitelist-requests`（GET+review）、`/map` 全部需要登入的路由上，用 `curl` 不帶 cookie 實測過每一條都正確回 401。登出（`/api/logout`）會把資料庫裡那筆 session 真的刪掉，不是只清前端狀態，用舊 cookie 再打一次會變回 401（已實測）。順便修掉一個連帶的洞：原本聊天室/好友/群組/交易貼文的 POST body 都是前端自己宣告 `username`、後端直接信任，現在全部改成用 `require_login` 查出來的真實身分，不可能冒充別人。**（功能完善追加）** 後來在 `require_login` 之上又加了一層 `require_admin`，用 `User.role` 欄位區分管理員/一般玩家，掛在白名單審核的兩條路由上——這是身分驗證（你是誰）之外，再加一層授權（你能不能用這個功能），詳見下方「已發現問題與處理紀錄」。
- [x] **CSRF（W14 重新評估）**：改用 cookie-based session 之後，CSRF 風險重新出現（瀏覽器會自動把 cookie 帶到任何網站發出的請求），用 `samesite="lax"` 設定防範——`lax` 讓 cookie 只在「使用者自己在這個網站上操作」或「從外部網站點連結導覽過來」時才會帶上，但另一個網站用 `<form>` 或 JS 在背景對這個網站發 POST 請求時不會帶 cookie，擋掉了大多數 CSRF 攻擊手法（偽造表單自動送出）。沒有再額外做 CSRF token，因為這個專案沒有「讓使用者在別的網站上按個按鈕就觸發动作」的高風險場景（沒有轉帳、刪除帳號等級的操作），`samesite=lax` 這個瀏覽器原生機制的 CP 值已經足夠。
- [ ] **HTTPS**：本機開發用 `http://127.0.0.1`；正式展示會透過課程的 IIS reverse proxy（`https://demo.wke.csie.ncnu.edu.tw/s112213070/`）對外，HTTPS 是由 IIS 那層處理，不是這個 FastAPI 專案自己做 TLS termination。目前 `COOKIE_SECURE` 環境變數預設 `false`（本機 http 環境下 cookie 才送得出去），**部署到 IIS 的 https 網址時要記得把 `COOKIE_SECURE=true`**，否則 cookie 會在不安全的連線上也被送出。這一項要留到 W15 實際部署驗證時，確認網址是 `https://` 且環境變數有正確設定才能打勾。

## 已發現問題與處理紀錄

- **2026-12-16（W13）**：複查全站 `innerHTML` 用法，確認沒有 XSS 漏洞（詳見上方「XSS（W13 複查）」）。沒有發現需要修復的問題，純粹是確認既有寫法（一直都用 `textContent`）符合預期。
- **2026-12-16（功能完善：管理員/一般使用者角色區分）**：原本 W14 的決定是不做獨立管理員角色，任何登入的人都能用白名單審核頁；使用者後來要求要區分，所以新增 `require_admin`（檢查 `User.role == "admin"`）掛在 `/api/whitelist-requests`（GET）跟 `/api/whitelist-requests/review`（POST）上，一般玩家打這兩條路由會收到 403。前端也新增 `/api/me` 讓頁面知道目前使用者是不是管理員，用來隱藏入口連結/導離審核頁，但這只是體驗層級的防呆，真正擋住的是後端的 `require_admin`。用 `curl` 測過一般玩家帳號打這兩條路由確實回 403，管理員帳號（手動設定 `role="admin"`）則能正常使用。
- **2026-12-16（功能完善：好友私訊/群組聊天室）**：新增好友私訊（`/api/friends/{friend_username}/messages`）、群組聊天室（`/api/groups/{group_id}/messages`）時，刻意加上**授權（authorization）檢查**，不是只掛 `require_login` 驗證身分就結束：群組聊天室的路由會先查 `GroupMember` 確認發言者真的是該群組成員，好友私訊的路由會先查 `Friendship` 確認雙方真的是好友，查不到就回 403，而不是讓任何登入的使用者都能用 URL 猜測（例如直接打其他群組的 `group_id`）去偷看或冒充發言到自己沒有權限的聊天室。用 `curl` 測過「先用沒有權限的帳號打，確認被擋下（403）；再用有權限的帳號打，確認能正常使用」兩種情況。
- **2026-12-16（W15，全面複查）**：使用者要求「把各個方面的功能都完善」後，主動全面檢查所有 API 路由，發現 `schemas.py` 從頭到尾沒有任何欄位長度/格式限制，跟 W13 已經補上的前端 HTML5 驗證（`minlength`/`maxlength`/`type="email"`）完全對不起來。用 `curl` 實測證實送出 600 字聊天訊息時，後端回應「已送出」成功，但訊息其實被 MySQL 悄悄截斷成 500 字，使用者不會發現自己的訊息被砍了——這是不對齊「前端驗證不能取代後端驗證」原則的真實資料完整性問題，不是單純的理論風險。修法：`schemas.py` 補上對應資料庫欄位的 `Field(max_length=...)` 與 `min_length`，email 改用 `EmailStr`，並新增 `RequestValidationError` 的全域 handler 讓驗證失敗時回傳清楚訊息而不是讓資料被悄悄砍斷。
- **2026-12-16（W14）**：把前端 `sessionStorage` 登入保護換成後端 session 驗證時，發現並修掉一個身分冒充漏洞——`/api/chat`、`/api/friends/add`、`/api/groups/create`、`/api/groups/join`、`/api/trade-posts` 這幾個 POST 路由原本都是前端在請求 body 裡自己宣告 `username`，後端直接信任這個欄位當作操作者身分，等於任何登入的人都能在 body 裡填別人的帳號冒充發言/操作。根因是這些路由是在還沒有真正登入驗證機制時就寫好的，「操作者是誰」當時只能先讓前端自己講。修法：這些路由都改成用 `require_login` dependency 回傳的 `current_user`（從資料庫 session 查出來的真實身分）取代請求 body 裡的 `username`，`schemas.py` 對應的 Pydantic model 也拿掉了 `username` 欄位。
