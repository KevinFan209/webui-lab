function formatCreatedAt(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString("zh-TW", { hour12: false });
}

async function loadAnnouncements(isAdmin) {
    const list = document.getElementById("announcement-list");

    try {
        const response = await fetch("/api/announcements");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const announcements = await response.json();

        list.innerHTML = "";
        announcements.forEach(function (announcement) {
            const item = document.createElement("li");

            const title = document.createElement("p");
            title.className = "announcement-title";
            title.textContent = announcement.title;
            item.append(title);

            const content = document.createElement("div");
            content.className = "announcement-content";
            content.textContent = announcement.content;
            item.append(content);

            const meta = document.createElement("div");
            meta.className = "announcement-meta";
            meta.textContent = `${announcement.author_username} · ${formatCreatedAt(announcement.created_at)}`;
            item.append(meta);

            if (isAdmin) {
                const deleteBtn = document.createElement("button");
                deleteBtn.type = "button";
                deleteBtn.className = "announcement-delete-btn";
                deleteBtn.textContent = "刪除";
                deleteBtn.addEventListener("click", async function () {
                    try {
                        const deleteResponse = await fetch(`/api/announcements/${announcement.id}`, {
                            method: "DELETE",
                        });
                        if (redirectToLoginIfUnauthorized(deleteResponse)) {
                            return;
                        }
                        if (deleteResponse.ok) {
                            loadAnnouncements(isAdmin);
                        } else {
                            const data = await deleteResponse.json();
                            alert(data.error);
                        }
                    } catch (error) {
                        alert("刪除公告失敗，請稍後再試");
                    }
                });
                item.append(deleteBtn);
            }

            list.append(item);
        });
    } catch (error) {
        list.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入公告欄，請重新整理頁面";
        list.append(errorItem);
    }
}

document.addEventListener("DOMContentLoaded", async function () {
    const announcementForm = document.getElementById("announcement-form");
    let isAdmin = false;

    try {
        const meResponse = await fetch("/api/me");
        if (meResponse.ok) {
            const me = await meResponse.json();
            isAdmin = me.role === "admin";
            announcementForm.hidden = !isAdmin;
        }
    } catch (error) {
        // 拿不到使用者資訊時，維持預設的非 admin 畫面即可。
    }

    loadAnnouncements(isAdmin);

    announcementForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(announcementForm);

        try {
            const response = await fetch("/api/announcements", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    title: formData.get("title"),
                    content: formData.get("content"),
                }),
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                announcementForm.reset();
                loadAnnouncements(isAdmin);
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("發佈公告失敗，請稍後再試");
        }
    });
});
