if (sessionStorage.getItem("isLoggedIn") !== "true") {
    window.location.href = "index.html";
}

// 真正的登入驗證由後端 session cookie 決定（見 server.py 的 require_login）。
// 這個函式讓各頁面的 fetch 在收到後端回傳 401 時，統一導回登入頁並清掉過期的前端狀態。
function redirectToLoginIfUnauthorized(response) {
    if (response.status === 401) {
        sessionStorage.clear();
        window.location.href = "index.html";
        return true;
    }
    return false;
}
