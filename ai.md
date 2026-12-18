# AI 協作反思紀錄 (ai.md)

> 不需記錄每一次對話，只記錄重要的決策/經驗/洞察。
> 格式：問題 → AI 的建議 → 我如何驗證 → 採納或拒絕（及理由）

## W01

這週是環境安裝與 Git/GitHub 初始化，當時沒有把跟 AI 的互動另外整理成「問題 → 建議 → 驗證 → 決定」的格式記錄下來，只留下 `lesson_file/web02.md` 裡「心得」區塊的簡短摘要：用 AI 協助建立最基礎的 repo（`index.html`/`README.md`/`.gitignore`）並協助下 `commit`/`push` 指令，不需要自己強記 Git 語法。

## W02

這週是語意化 HTML 標籤練習與第一次拆分 CSS/JS 檔案，同樣沒有留下逐題的問答紀錄。`lesson_file/web02.md` 裡留了一個刻意設計的開放式思考題（「為什麼不應該整個網站全部用 `<div>`？」），當時是直接讓自己對照語意化標籤的對照表（`<aside>`/`<main>`/`<header>`/`<section>` 等）思考，沒有另外記錄問了 AI 什麼、AI 答了什麼。

## W03

- **問題**：`server.py` 裡的 `FastAPI(ROOT_PATH="/s112213070")` 是不是就能讓助教的 IIS 反向代理正確運作？
  **AI 建議**：FastAPI 建構子的參數是小寫 `root_path`，大寫寫法不會報錯但也不會真的生效（會被當成未知的額外參數靜默忽略），建議改成 `root_path=os.getenv("ROOT_PATH", "")`，並且部署前綴應該用環境變數在啟動時注入，而不是寫死在程式碼裡。
  **驗證方式**：直接寫一段 Python 建立 `FastAPI(ROOT_PATH=...)` 物件，印出 `app.root_path`，實測確實是空字串 `''`；改成小寫 `root_path=os.getenv(...)` 後再測一次，設了環境變數就能正確讀到值。
  **決定**：採納，改用 `os.getenv("ROOT_PATH", "")`。理由：這樣本機測試不用特別設環境變數也能跑，正式部署時再用環境變數覆蓋，也避免以後手滑同時設了 `--root-path` CLI 參數造成衝突。

- **問題**：`sites/index.html` 用相對路徑引用 `css/style.css`、`js/app.js`，為什麼實際載入會 404？
  **AI 建議**：檢查 `StaticFiles` 掛載的實際目錄（`sites/`），確認 `css/`、`js/` 資料夾是否真的在這個目錄底下。
  **驗證方式**：實際啟動 uvicorn，用 `curl` 打 `/css/style.css`、`/js/app.js`，確認回應狀態碼不是 200。
  **決定**：採納，把 `css/`、`js/` 整個搬進 `sites/` 底下，重測後兩個檔案都回 200。

- **問題**：為什麼改了 `ROOT_PATH` 環境變數、重新整理瀏覽器後，`/api/docs` 頁面的 Servers 下拉選單還是沒有出現？
  **AI 建議**：這是 FastAPI 把 OpenAPI schema 快取在 process 第一次生成時的行為，不是程式碼寫錯；只要同一個 process 內第一次請求時 `root_path` 是空的，之後都會回傳同一份沒有 servers 的快取，必須整個重啟 uvicorn process 才會重新產生 schema。
  **驗證方式**：請 AI 找出 FastAPI 原始碼中 `openapi()`／`setup()` 的邏輯來源，確認 `self.openapi_schema` 只在第一次呼叫時建立。
  **決定**：採納這個解釋，之後只要變更 `ROOT_PATH` 就整個重開一次 PowerShell 視窗、重啟 uvicorn，而不是只重新整理頁面。

## W04

- **問題**：期末專案題目「Python 程式碼學習網」被教授否決，沒有方向，AI能提供什麼具體建議？
  **AI 建議**：不要急著換一個完全不同的類別，而是找「有具體真實使用者」的場景；逐步訪談後聚焦到我自己在Mac mini上已經在維運的Minecraft伺服器——這是別人不可能複製的素材，而且剛好能對應課程剩下幾週的主題（fetch/表單/JWT）。
  **驗證方式**：SSH連進Mac mini實際檢視現有的`panel/`（776行、有auth、有自動化測試），確認這套基礎設施是真實存在、可以當作素材的。
  **決定**：採納，確定新主題為「Minecraft伺服器玩家入口網站」。

- **問題**：要做的公開網站要不要直接擴充/連結既有的私人管理後台（`panel/`，含RCON console等高危操作）？
  **AI 建議**：不要。管理後台本身就不該公開在網路上；應該做一個全新、刻意簡化、唯讀為主的公開網站，查詢伺服器狀態直接走Minecraft本來就公開不需認證的Server List Ping協定，跟管理後台完全不互通。
  **驗證方式**：實際查了`panel/panel.py`的ROUTES，確認裡面有RCON、世界刪除、備份還原這類危險操作，證實不該對外暴露。
  **決定**：採納，公開網站跟Mac mini的admin panel完全分離，只用`mcstatus`查公開的伺服器狀態。

- **問題**：查詢Minecraft伺服器即時狀態，要自己寫Server List Ping協定的socket/varint解析，還是用現成套件？
  **AI 建議**：用`mcstatus`套件。自己刻意把精力放在Web概念（fetch/API設計）而不是遊戲網路協定的二進位格式，比較符合這門課的重點。
  **驗證方式**：實際`pip install mcstatus`後在本機對真實的`schmidt-lawsuits.tun.ply.gg`查詢，確實能拿到正確的在線人數跟MOTD。
  **決定**：採納，使用`mcstatus`。

## W05

這週登入/註冊頁面的 CSS 是用 Copilot 設計的，但沒有下很具體的技術指令，單純請它「幫忙設計一個精美的登入/註冊頁面 CSS」。Copilot 也沒有另外說明設計理由或提供選擇性建議，就是直接產出一份排版好的 CSS（`:root` 色彩變數、Grid 雙欄排版、`:focus` 狀態等，細節見 `web.md` W05）。看過實際畫面效果覺得可以，就直接採用，沒有再進一步要求調整或追問設計考量。

## W09

**新流程**：這週開始，往後每次要下指令給 Copilot 寫程式碼之前，先把指令貼給 Claude，讓它針對這段指令出題考我，確認我是真的理解、不是單純複製貼上；每一輪問答整理重點記錄在這裡。

- **要下給 Copilot 的指令**：「幫我建立創建帳號的步驟，register-form 使用 POST 方法將使用者輸入的使用者名稱，與經過 hash() 過的密碼傳入資料庫，並彈出一個 alert 提示帳號創建成功」

  **Claude 的小考**：這段指令沒講清楚四件事——(1) POST 打到哪個路徑？(2) hash() 在前端做還是後端做，為什麼？(3) `.register-form` 目前沒有 `action`/`method`，JS 也還沒寫，要怎麼擋掉瀏覽器預設的表單送出行為？(4) 失敗情境（例如使用者名稱重複）要怎麼處理，指令只寫了成功情境。

  **我的回答與 Claude 的檢查結果**：
  | 題目 | 我的回答 | 檢查結果 |
  |---|---|---|
  | 路由位置 | 新增 `/api/register` | ✅ 正確 |
  | hash 要在哪做 | 後端用 `b` 開頭的方法（bcrypt） | ✅ 方向正確；bcrypt 會自動加隨機 salt，比沒加鹽的雜湊安全，但 `requirements.txt` 目前還沒加這個套件 |
  | 擋掉預設送出行為 | 在 `index.js` 的 `window.onload` 裡寫 `event.preventDefault()` | ❌ 錯誤：`window.onload` 跟表單的 `submit` 事件是不同時機，`event.preventDefault()` 必須寫在 `submit` 事件監聽器的 callback 裡才有意義，`window.onload` 裡沒有 submit 的 `event` 物件可用 |
  | 失敗情境 | 分「帳號密碼錯誤」跟「使用者名稱重複」分別 alert | ⚠️ 部分錯誤：「帳號密碼錯誤」是**登入**才會有的情境，**註冊**是第一次建立帳號，資料庫裡本來就沒有這筆資料，邏輯上不會有「帳號密碼錯誤」；註冊真正該檢查的失敗情境應該是使用者名稱重複、密碼格式/長度不符等 |

  **狀態**：這輪問答當時沒有走到「重新回答後定案」就結束了——從 W10 開始，因為時間壓力，整個協作流程改成下方 W10-W12 記錄的「Claude 寫 Copilot 指令 → 我執行 → Claude 讀 diff 驗證」，不再逐題小考，所以這輪關於 `register-form` 的問答就停在這裡，沒有補完整的「我重新回答 → 送進 Copilot」後續紀錄。

## W10-W12

這幾週因時間壓力改成「Claude 寫 Copilot 指令 → 我執行 → Claude 讀 diff 驗證」的流程，沒有逐題小考，重要的決策討論（MySQL vs SQLite、好友/群組要不要審核機制、BlueMap 要不要開對外入口）都在對話當下確認，沒有另外整理進這裡。

## W13-W15

**新流程（2026-12-16 起）**：因為時間所剩不多，這幾週改成 Claude 直接改程式碼（不再透過 Copilot），每做完一步就 commit + push，並在 `lesson_file/changeLog.md` 記錄這一步具體改了什麼。這裡只記錄我針對 changeLog 裡的某一步提出的問題，以及 Claude 的回答，精簡記錄，不是逐題小考。

**2026-12-18 問答紀錄**（這幾題是理解性問答，不是「要不要採納建議」的決策，所以沒有「建議/驗證/決定」三段，改記「問題 → Claude 的說明 → 釐清後的結論」）：

- **問題**：目前有使用到的外部服務有哪些，也就是有另外安裝函式庫的部分（這樣理解應該沒錯吧）？
  **Claude 的說明**：「安裝的函式庫」跟「外部服務」不完全是同一件事。`requirements.txt` 的 9 個套件裡，只有 `mcstatus`（查 Minecraft 伺服器狀態）、`httpx`（後端代理轉發 BlueMap）這兩個是為了連外部服務才裝；其他 7 個（`fastapi`/`uvicorn`/`sqlalchemy`/`pymysql`/`passlib[bcrypt]`/`email-validator`/`python-multipart`）是跟外部服務無關的後端基礎建設。另外還有 3 個外部服務（`crafatar.com` 線上玩家頭像、`minotar.net` 玩家檔案頁皮膚立繪、`cdn.jsdelivr.net` 交易看板物品圖示）是**前端瀏覽器直接發請求**去抓的，完全不需要裝任何 Python 套件。
  **釐清後的結論**：外部服務一共 5 個（playit.gg tunnel 上的 Minecraft 伺服器、Mac mini 上的 BlueMap、crafatar、minotar、jsdelivr），其中 2 個靠後端裝函式庫去連，3 個是前端直接打 URL，兩者不是 1:1 對應關係。

- **問題**：`server.py` 裡 `/api/me` 相關的路由，是不是在確認目前登入的帳號真的是本人？
  **Claude 的說明**：精確來說，「確認是不是本人」是 `require_login`（讀 `session_token` cookie → 查 `UserSession` 表 → 查出真正的 `User`）這個共用機制在做，幾乎掛在每一支需要登入的路由上；`/api/me` 本身沒有驗證邏輯，它只是把 `require_login` 驗證完的結果（`username`/`role`/`minecraft_username`）包成 JSON 回傳，用途是讓前端 JS 知道「我是誰」——因為 session cookie 是 `httponly`，前端沒辦法直接讀 cookie 內容。
  **使用者確認理解**：所以簡單來說就是告訴前端這個帳號的資訊，用來決定該顯示哪些內容（例如是不是要顯示 admin 專用的按鈕、首頁要不要顯示「歡迎，OOO」）。
  **Claude 補充**：確認無誤，並額外強調一點——前端根據 `/api/me` 決定顯示什麼，只是體驗上的方便，不是安全防線；就算有人繞過前端直接打 API，後端每支路由自己掛的 `require_login`/`require_admin` 還是會重新驗證一次，不夠格一樣會被擋（401/403）。
