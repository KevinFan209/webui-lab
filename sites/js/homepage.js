document.getElementById("logout-btn").addEventListener("click", async function () {
    try {
        await fetch("/api/logout", { method: "POST" });
    } catch (error) {
        // 就算登出 API 失敗，還是讓使用者回到登入頁並清掉前端狀態。
    }
    sessionStorage.clear();
    window.location.href = "index.html";
});

// 一般玩家不需要看到「白名單審核」這個管理員專用的入口。
(async function hideWhitelistReviewLinkForNonAdmins() {
    try {
        const response = await fetch("/api/me");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const data = await response.json();
        if (response.ok && data.role !== "admin") {
            const whitelistReviewLink = document.getElementById("whitelist-review-link");
            if (whitelistReviewLink) {
                const trailingBreak = whitelistReviewLink.nextElementSibling;
                if (trailingBreak && trailingBreak.tagName === "BR") {
                    trailingBreak.remove();
                }
                whitelistReviewLink.remove();
            }
        }
    } catch (error) {
        console.error("無法取得使用者資訊", error);
    }
})();
