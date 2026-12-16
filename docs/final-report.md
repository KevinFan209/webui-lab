# 期末完整報告 (Final Report)

## 1. 專案總覽

**Minecraft 伺服器玩家入口網站**——我自己用 AI coding 在家裡 Mac mini 上維運一個 Minecraft 伺服器（Paper，已有 BlueMap 3D 地圖、playit.gg 對外連線），平時給朋友一起玩。原本朋友想加入或想知道伺服器在不在線，只能私訊問我，沒有一個公開、固定的管道。這個專案就是做一個對外公開的玩家入口網站，把「查狀態」「申請白名單」這些原本要私訊我的事情自助化，後來隨著課程進度，陸續擴充成完整的帳號系統、聊天室、好友/群組系統、玩家交易看板、地圖串接。

技術選型：前端純 HTML/CSS/JS（不用框架，練習課程教的 CSS 變數設計系統+Grid/Flexbox+mobile-first RWD）；後端 FastAPI + uvicorn + MySQL（SQLAlchemy ORM）；密碼用 bcrypt 雜湊；登入狀態用後端 session + httponly cookie（不是 JWT，理由見 `architecture.md`）。

## 2. 功能完成度

對照 `proposal.md` 第 7 節的表格，核心功能全部完成，而且比原始 MVP 規劃（伺服器介紹+狀態查詢+白名單申請）做得更完整：

| 功能 | 狀態 | 備註 |
|---|---|---|
| 註冊 / 登入 / 登出 | ✅ 完成 | bcrypt 雜湊，W14 起改為後端 session/cookie 驗證 |
| 伺服器即時狀態查詢 | ✅ 完成 | `mcstatus` 查 Server List Ping，查詢失敗不讓整個 request 500 |
| 白名單申請 | ✅ 完成 | 後端 regex 驗證 Minecraft ID 格式 |
| 白名單審核頁 | ✅ 完成 | 核准/拒絕並更新狀態；沒有做獨立管理員角色（決定理由見下） |
| 聊天室 | ✅ 完成 | polling 更新，訊息一律 `textContent` 顯示避免 XSS |
| 好友系統 | ✅ 完成 | 雙向好友關係，加好友/好友列表 |
| 群組系統 | ✅ 完成 | 建立/加入群組、群組列表 |
| 玩家交易看板 | ✅ 完成 | 純文字配對張貼板，不操作遊戲內物品（刻意的安全邊界） |
| 世界地圖串接 | ✅ 完成 | reverse proxy 嵌入既有 BlueMap，不新增 Mac mini 對外埠 |
| 後端登入驗證（取代前端 sessionStorage 擋法） | ✅ 完成（W14） | `require_login` dependency 掛上全部需要登入的路由 |
| Discord webhook 通知 / 在線人數歷史圖表 | ❌ 跳過 | 原本就是「時間允許再做」的選配項目，決定跳過 |
| `server.py` 拆成多 router 模組 | ❌ 跳過 | 純程式碼結構整理，不影響功能/資安，時間有限下優先完成功能 |

## 3. 系統/資料設計

詳見 `architecture.md`，重點摘要：

- **兩套系統刻意分離**：這個公開網站（Windows 上的這個 repo）跟 Mac mini 上既有的私人管理後台（`panel/`，含 RCON console 等高危操作）完全不互通，公開網站也不放任何連結過去。
- **資料庫 schema**（MySQL，SQLAlchemy ORM）：`User`、`ChatMessage`、`Group`、`Friendship`（自關聯、雙向各存一筆）、`GroupMember`（多對多關聯表）、`TradePost`、`UserSession`（W14 新增，存登入 session）。
- **登入驗證**：後端 session + httponly/samesite cookie，不是 JWT——理由是這學期課程把兩者當不同主題教，而且 session 的登出是「資料庫那筆紀錄被刪掉就真的失效」，比 JWT 要做 blocklist 才能即時失效更直覺。
- **BlueMap 串接**：用 `server.py` 的 `/map`、`/map/{path}` 兩條路由把請求轉發到 Mac mini 內網的 BlueMap，不在 Mac mini 上開新的對外埠。

## 4. 工程流程與 Git 紀律

- 每週一個 commit 訊息前綴 `W<n>:`，對應課程週次。
- W10 之前：直接在本機測試/除錯後 commit。
- W10-W12：改用「Claude 寫出要貼給 GitHub Copilot 的確切指令 → 我在 VS Code 貼上執行 → Claude 讀程式碼 diff 驗證並解釋改動 → 我確認後才 commit+push」的流程，目的是在時間壓力下仍然保留學習（看懂每一段改動），而不是單純複製貼上。
- W13-W15：因為時間所剩不多，改成 Claude 直接編輯程式碼（跳過 Copilot 中間這一手），每完成一個獨立的小步驟就 commit+push 一次，由我在 GitHub 上確認 push 成功後才繼續下一步；每一步具體改了什麼記錄在 `lesson_file/changeLog.md`（本機檔案，沒有進 git，因為整個 `lesson_file/` 都被 `.gitignore` 排除）。
- 所有 commit 都附上 AI 協作的 `Co-Authored-By` 標記。

## 5. 測試與驗證

這個專案沒有寫自動化測試套件（`pytest` 之類），驗證方式主要是：

1. **本機手動 `curl` 端對端測試**：每個新功能完成後，啟動一個獨立埠號的臨時測試伺服器（避免干擾本來在跑的 dev server），用 `curl` 模擬完整流程（含失敗情境，例如重複使用者名稱、格式錯誤、未登入），測完清掉測試資料。
2. **真實外部依賴測試**：`mcstatus` 有實際連線到真正的 Minecraft 伺服器驗證回傳格式；BlueMap proxy 有實際連到 Mac mini 的內網位址驗證資源轉發正確。
3. **瀏覽器端手動驗證**：CSS/版面相關的改動（例如 HTML5 表單驗證彈出的提示泡泡）沒辦法只靠 `curl` 驗證，這部分請自己在瀏覽器實際操作確認過。

發現並修復的問題（詳細見 `web.md` 各週的「除錯紀錄」）：
- MySQL `DATETIME` 只有秒級精度，造成同一秒內多筆聊天訊息排序不穩定——加 `id` 當次要排序鍵修復。
- BlueMap reverse proxy 的相對路徑在沒有結尾斜線的網址下會解析錯誤，導致資源 404——改成先 307 導向有結尾斜線的網址。
- W14 導入後端 session 驗證時，順便發現並修掉一個身分冒充漏洞：原本聊天室/好友/群組/交易貼文的 POST body 都是前端自己宣告 `username`，後端直接信任，改成用 session 查出來的真實身分取代。

## 6. 資安檢查結果

詳見 `security.md`，摘要：

- **XSS**：全站使用者輸入顯示一律用 `textContent`，複查過沒有遺漏的 `innerHTML` 插入使用者輸入的情形。
- **Auth**：W14 起改用後端 session/cookie（httponly + samesite=lax），取代原本只靠前端 `sessionStorage` 的暫時做法；所有需要登入的 API 路由都掛上 `require_login`。
- **CSRF**：靠 `samesite="lax"` cookie 設定防範，沒有額外做 CSRF token（專案規模沒有高風險的狀態變更操作，CP 值足夠）。
- **CORS**：前端一律呼叫同網域 API，沒有開放任何跨來源設定。
- **輸入驗證**：前端（HTML5 `required`/`pattern`）+ 後端（regex、空值檢查）兩層都有。
- **密鑰管理**：沒有任何 API 金鑰；資料庫連線字串用環境變數，預設值不是真正機密。
- **已知、刻意延後/跳過的項目**：HTTPS 要等 W15 實際部署到 IIS 之後才能確認（本機開發用 http）；沒有做獨立管理員角色（決定理由見 `architecture.md`）。

## 7. AI 協作反思摘要

詳見 `ai.md`，摘要：

- W01-W09：主要用於釐清 FastAPI/部署相關的概念誤解（例如 `root_path` 大小寫、OpenAPI schema 快取），以及主題確定後的技術選型討論（為什麼用 `mcstatus` 而不是自己刻協定、為什麼不把公開網站連去既有管理後台）。
- W09 起曾經採用「先讓 AI 針對要下給 Copilot 的指令出題考我」的流程，確保不是單純複製貼上；後來因時間壓力調整。
- W10-W12：改成「AI 寫 Copilot 指令、人驗證結果」的協作模式，AI 在過程中主動提出過的修正包含：發現聊天室排序 bug、發現 BlueMap 相對路徑問題、糾正「後端重新導向對 fetch 送出的表單沒有用，要前端 `window.location.href`」的誤解。
- W13-W15：時間壓力下改成 AI 直接寫程式碼，人審查決策（例如要不要做管理員角色、cookie 用 session 還是 JWT）並在每一步 commit 後驗證。AI 在這個階段主動發現並修掉一個先前因為「只做前端擋法」而一直存在的身分冒充漏洞。

## 8. 展示與後續規劃

**建議的 Demo 流程**：
1. 開啟首頁 → 展示還沒登入時直接打開 `homepage.html`，`auth-guard.js` 會導回登入頁（展示前端擋法）；再直接用 `curl`／devtools 示範「就算繞過前端畫面擋法，後端 API 也會回 401」（展示後端才是真正的防線）。
2. 註冊一個新帳號 → 登入 → 說明 cookie 是 `httponly`（devtools 的 Application/Storage 分頁打開給大家看，JS 讀不到這個 cookie）。
3. 查詢伺服器狀態 → 申請白名單。
4. 開聊天室，示範 polling 更新；開第二個瀏覽器分頁（或無痕視窗）登入另一個帳號，互相聊天、加好友、建立/加入群組。
5. 交易看板張貼一筆「我有 X 想換 Y」。
6. 白名單審核頁核准剛剛那筆申請。
7. 打開世界地圖，展示 BlueMap 透過 reverse proxy 嵌入。
8. 登出，示範登出後舊的 session 真的失效（用瀏覽器上一頁/devtools 重送請求會變回 401，不是只有畫面跳轉）。

**備用方案**：如果展示現場網路臨時出問題連不到 Mac mini（影響 `/api/status` 真實查詢跟 `/map` 地圖），`/api/status` 已經設計成查詢失敗會回傳 `{"online": false}` 而不是整個掛掉，可以照常展示其餘不依賴 Mac mini 的功能（帳號、聊天、好友/群組、交易看板、白名單申請與審核）。

**後續可改進方向**（本次刻意跳過或延後的項目）：
- `server.py` 拆成多個 router 模組，程式碼結構更清楚。
- Discord webhook 通知（伺服器上下線、白名單核准）、在線人數歷史圖表。
- 如果社群規模變大，重新評估要不要做獨立的管理員角色，取代現在「任何登入玩家都能審核白名單」的簡化信任模型。
