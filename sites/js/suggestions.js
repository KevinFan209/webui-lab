const STATUS_LABELS = {
    open: "待處理",
    accepted: "已採納",
    rejected: "已婉拒",
};

function formatCreatedAt(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString("zh-TW", { hour12: false });
}

async function loadSuggestions(isAdmin) {
    const list = document.getElementById("suggestion-list");

    try {
        const response = await fetch("/api/suggestions");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const suggestions = await response.json();

        list.innerHTML = "";
        suggestions.forEach(function (suggestion) {
            const item = document.createElement("li");

            const header = document.createElement("div");
            header.className = "suggestion-header";

            const title = document.createElement("p");
            title.className = "suggestion-title";
            title.textContent = suggestion.title;
            header.append(title);

            const statusBadge = document.createElement("span");
            statusBadge.className = "suggestion-status-badge";
            statusBadge.dataset.status = suggestion.status;
            statusBadge.textContent = STATUS_LABELS[suggestion.status] || suggestion.status;
            header.append(statusBadge);

            item.append(header);

            const content = document.createElement("div");
            content.className = "suggestion-content";
            content.textContent = suggestion.content;
            item.append(content);

            const meta = document.createElement("div");
            meta.className = "suggestion-meta";
            meta.textContent = `${suggestion.username} · ${formatCreatedAt(suggestion.created_at)}`;
            item.append(meta);

            const actions = document.createElement("div");
            actions.className = "suggestion-actions";

            const voteBtn = document.createElement("button");
            voteBtn.type = "button";
            voteBtn.className = "suggestion-vote-btn";
            voteBtn.dataset.voted = String(suggestion.voted_by_me);
            voteBtn.textContent = `👍 ${suggestion.vote_count}`;
            voteBtn.addEventListener("click", async function () {
                try {
                    const voteResponse = await fetch(`/api/suggestions/${suggestion.id}/vote`, {
                        method: "POST",
                    });
                    if (redirectToLoginIfUnauthorized(voteResponse)) {
                        return;
                    }
                    if (voteResponse.ok) {
                        loadSuggestions(isAdmin);
                    } else {
                        const data = await voteResponse.json();
                        alert(data.error);
                    }
                } catch (error) {
                    alert("投票失敗，請稍後再試");
                }
            });
            actions.append(voteBtn);

            if (isAdmin) {
                const statusSelect = document.createElement("select");
                statusSelect.className = "suggestion-status-select";
                Object.keys(STATUS_LABELS).forEach(function (statusKey) {
                    const option = document.createElement("option");
                    option.value = statusKey;
                    option.textContent = STATUS_LABELS[statusKey];
                    if (statusKey === suggestion.status) {
                        option.selected = true;
                    }
                    statusSelect.append(option);
                });
                statusSelect.addEventListener("change", async function () {
                    try {
                        const statusResponse = await fetch(`/api/suggestions/${suggestion.id}/status`, {
                            method: "POST",
                            headers: {
                                "Content-Type": "application/json",
                            },
                            body: JSON.stringify({ status: statusSelect.value }),
                        });
                        if (redirectToLoginIfUnauthorized(statusResponse)) {
                            return;
                        }
                        if (statusResponse.ok) {
                            loadSuggestions(isAdmin);
                        } else {
                            const data = await statusResponse.json();
                            alert(data.error);
                        }
                    } catch (error) {
                        alert("更新狀態失敗，請稍後再試");
                    }
                });
                actions.append(statusSelect);
            }

            item.append(actions);
            list.append(item);
        });
    } catch (error) {
        list.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入意見箱，請重新整理頁面";
        list.append(errorItem);
    }
}

document.addEventListener("DOMContentLoaded", async function () {
    const suggestionForm = document.getElementById("suggestion-form");
    let isAdmin = false;

    try {
        const meResponse = await fetch("/api/me");
        if (meResponse.ok) {
            const me = await meResponse.json();
            isAdmin = me.role === "admin";
        }
    } catch (error) {
        // 拿不到使用者資訊時，視同非 admin 畫面即可。
    }

    loadSuggestions(isAdmin);

    suggestionForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(suggestionForm);

        try {
            const response = await fetch("/api/suggestions", {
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
                suggestionForm.reset();
                loadSuggestions(isAdmin);
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("送出意見失敗，請稍後再試");
        }
    });
});
