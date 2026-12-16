document.addEventListener("DOMContentLoaded", async function () {
    const backLink = document.getElementById("about-back-link");
    const ctaButton = document.getElementById("about-cta-button");

    try {
        const response = await fetch("/api/me");
        if (response.ok) {
            backLink.textContent = "← 返回首頁";
            backLink.href = "homepage.html";
            ctaButton.textContent = "返回首頁";
            ctaButton.href = "homepage.html";
        }
    } catch (error) {
        // 無法確認登入狀態時，維持預設的「前往登入/註冊」連結。
    }
});
