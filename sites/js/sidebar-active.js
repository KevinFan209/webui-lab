// 把 sidebar 裡「指向目前這一頁」的連結反白（文字/背景顏色互換），讓使用者知道自己在哪一頁。
// 純靠比對連結的 href 檔名跟目前網址的檔名，不需要後端配合，所以每個有 sidebar 的頁面都能直接套用。
(function highlightActiveSidebarLink() {
    const currentPage = location.pathname.split("/").pop() || "homepage.html";

    document.querySelectorAll(".sidebar-link").forEach(function (link) {
        if (link.getAttribute("href") === currentPage) {
            link.classList.add("sidebar-link-active");
        }
    });
})();
