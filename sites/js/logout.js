document.getElementById("logout-btn").addEventListener("click", async function () {
    try {
        await fetch("/api/logout", { method: "POST" });
    } catch (error) {
        // 就算登出 API 失敗，還是讓使用者回到登入頁並清掉前端狀態。
    }
    sessionStorage.clear();
    window.location.href = "index.html";
});
