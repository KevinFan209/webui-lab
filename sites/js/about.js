document.addEventListener("DOMContentLoaded", async function () {
    const backLink = document.getElementById("about-back-link");
    const ctaButton = document.getElementById("about-cta-button");
    const sidebarMenu = document.getElementById("about-sidebar-menu");
    const sidebarHint = document.getElementById("about-sidebar-hint");

    try {
        const response = await fetch("/api/me");
        if (response.ok) {
            backLink.textContent = "返回首頁";
            backLink.href = "homepage.html";
            ctaButton.textContent = "返回首頁";
            ctaButton.href = "homepage.html";
        } else {
            sidebarMenu.hidden = true;
            sidebarHint.hidden = false;
        }
    } catch (error) {
        // 無法確認登入狀態時，視同未登入，隱藏選單只顯示提示文字。
        sidebarMenu.hidden = true;
        sidebarHint.hidden = false;
    }
});
