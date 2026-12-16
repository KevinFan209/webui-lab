// 一般玩家不需要看到 sidebar 裡「白名單審核」這個管理員專用的入口。
// 這支腳本在每個有 sidebar 的頁面共用，所以沒有登入（index.html/about.html 的匿名訪客）
// 或頁面本來就沒有這個連結時都要能安全地跳過，不能假設一定能拿到 role。
(async function hideWhitelistReviewLinkForNonAdmins() {
    const whitelistReviewLink = document.getElementById("whitelist-review-link");
    if (!whitelistReviewLink) {
        return;
    }

    try {
        const response = await fetch("/api/me");
        if (typeof redirectToLoginIfUnauthorized === "function" && redirectToLoginIfUnauthorized(response)) {
            return;
        }
        if (!response.ok) {
            return;
        }
        const data = await response.json();
        if (data.role !== "admin") {
            const trailingBreak = whitelistReviewLink.nextElementSibling;
            if (trailingBreak && trailingBreak.tagName === "BR") {
                trailingBreak.remove();
            }
            whitelistReviewLink.remove();
        }
    } catch (error) {
        console.error("無法取得使用者資訊", error);
    }
})();
