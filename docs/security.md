# 資安檢查清單 (Security Checklist)

逐項評估專案是否存在以下風險，並記錄因應方式。最後更新：W13（2026-12-16）。

- [x] **XSS**：使用者輸入是否有適當跳脫/驗證，避免注入惡意 script？
- [ ] **CSRF**：跨站請求是否有防護機制（如 token）？
- [x] **CORS**：API 的跨來源設定是否合理，未過度開放？
- [ ] **Auth（身分驗證）**：登入/權限機制設計，session/cookie/JWT 的取捨與理由？
- [x] **輸入驗證**：前端與（若有）後端是否都對輸入做驗證，而非只信任前端？
- [ ] **HTTPS**：正式環境是否使用 HTTPS？
- [x] **密鑰管理**：API 金鑰/密碼是否曾出現在前端程式碼或 git 歷史中？
- [x] **依賴套件風險**：使用的第三方套件/CDN 是否可信？

## 這個專案的具體檢查項目

- [x] **不暴露私人管理後台**：Mac mini 上既有的 `panel/`（port 8209，含 RCON console、世界管理、備份還原等高危操作）跟這個公開網站完全不互通，公開網站也不放任何連結過去。
- [x] **不做自動化的高危操作**：白名單申請只「收件、存成待審清單」，不會自動對 Minecraft 伺服器執行任何指令；核准動作仍由管理員手動執行，避免任意使用者透過表單直接觸發伺服器端指令。
- [x] **輸入驗證（後端）**：`minecraft_id` 在後端用 regex（`^[A-Za-z0-9_]{3,16}$`，符合 Minecraft 正式使用者名稱格式）驗證，格式不對直接回 400，不寫入檔案；聊天訊息/交易貼文的必填欄位也都在後端 `.strip()` 後檢查是否為空。
- [x] **輸入驗證（前端，W13 補上）**：所有表單（register/login/chat/trade/whitelist/friends/groups）都加上 HTML5 `required`/`pattern`/`minlength`，不合法輸入在送出前就先被瀏覽器擋下來，減少不必要的 API 呼叫；後端驗證仍然保留，前端驗證不能取代後端驗證（前端可被繞過，例如直接用 `curl` 打 API）。
- [x] **使用者資料不進 git**：`data/whitelist_requests.json` 已加進 `.gitignore`，避免把申請者的資料 commit 進版本控制。
- [x] **XSS（W13 複查）**：全站所有會顯示使用者輸入的地方（聊天室訊息、好友/群組名稱、交易貼文、白名單申請內容）都只用 `textContent` 賦值；專案裡唯一出現的 `innerHTML` 用法都是 `innerHTML = ""`（清空容器），沒有任何一處把使用者輸入直接塞進 `innerHTML`。（2026-12-16 用 `grep -n "innerHTML" sites/js/*.js` 複查過一次，確認沒有遺漏。）
- [x] **CORS**：前端一律呼叫自己同網域的 API（same-origin，`fetch("/api/...")` 都是相對路徑），`server.py` 沒有加任何 CORS middleware，瀏覽器預設的 same-origin policy 就足夠。`/map` reverse proxy 雖然會連到 Mac mini 的內網位址，但那是伺服器對伺服器的 `httpx` 請求，不是瀏覽器直接跨來源呼叫，不受 CORS 規範約束，瀏覽器端看到的永遠是自己網域底下的 `/map/...`。
- [x] **依賴套件風險**：`requirements.txt` 裡的套件（`fastapi`/`uvicorn`/`sqlalchemy`/`pymysql`/`passlib[bcrypt]`/`mcstatus`/`httpx`）都是 PyPI 上有大量使用者、持續維護的主流套件，沒有使用來路不明的套件或自行貼上的 CDN script；前端沒有引入任何第三方 CDN。
- [x] **密鑰管理**：目前專案裡沒有任何 API 金鑰；資料庫連線字串 `database.py` 用 `os.getenv("DATABASE_URL", "mysql+pymysql://root:@localhost/1151WebProgramming")`，預設值只是本機開發用、密碼本來就是空的，不是真正的機密，正式部署時可透過環境變數覆蓋，不會把正式密碼寫進程式碼或 git 歷史。
- [ ] **Auth（身分驗證）**：目前的「登入保護」（`sites/js/auth-guard.js`）只在前端檢查 `sessionStorage.getItem("isLoggedIn")`，不是真正的後端授權——打開瀏覽器 devtools 手動設定 `sessionStorage` 就能繞過，所有 `/api/chat`、`/api/friends`、`/api/groups`、`/api/trade-posts`、`/api/whitelist-requests` 等路由目前後端完全沒有擋未登入的請求。這是已知、刻意延後的安全缺口（W11-W12 規劃時就記錄在 `web.md`），預計 W14 補上真正的 session/cookie 後端驗證。
- [ ] **CSRF**：目前沒有用 cookie 保存登入狀態（用的是前端 `sessionStorage`，不會被瀏覽器自動帶到跨站請求裡），所以現階段 CSRF 風險低——CSRF 攻擊的前提是瀏覽器會自動帶身分憑證（例如 cookie）到任何網站發出的請求，目前完全沒有這個機制可以被濫用。但 W14 一旦改用 cookie-based session，就會重新引入 CSRF 風險，需要搭配 `SameSite=Lax`（或 `Strict`）設定來防範，屆時這一項要重新評估並打勾。
- [ ] **HTTPS**：本機開發用 `http://127.0.0.1`；正式展示會透過課程的 IIS reverse proxy（`https://demo.wke.csie.ncnu.edu.tw/s112213070/`）對外，HTTPS 是由 IIS 那層處理，不是這個 FastAPI 專案自己做 TLS termination。這一項要留到 W15 實際部署驗證時，在瀏覽器網址列確認最終公開網址是 `https://` 才能打勾。

## 已發現問題與處理紀錄

- **2026-12-16（W13）**：複查全站 `innerHTML` 用法，確認沒有 XSS 漏洞（詳見上方「XSS（W13 複查）」）。沒有發現需要修復的問題，純粹是確認既有寫法（一直都用 `textContent`）符合預期。
