async function ensureAdminAccess() {
    try {
        const response = await fetch("/api/me");
        if (redirectToLoginIfUnauthorized(response)) {
            return false;
        }
        const data = await response.json();
        if (!response.ok || data.role !== "admin") {
            alert("只有管理員能使用白名單審核頁");
            window.location.href = "homepage.html";
            return false;
        }
        return true;
    } catch (error) {
        console.error("無法確認管理員權限", error);
        return true;
    }
}

async function loadReviewRequests() {
    const reviewList = document.getElementById("review-list");
    let requests;

    try {
        const response = await fetch("/api/whitelist-requests");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || "無法載入白名單申請");
        }
        requests = data;
    } catch (error) {
        reviewList.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入白名單申請，請重新整理頁面";
        reviewList.append(errorItem);
        return;
    }

    reviewList.innerHTML = "";
    requests.slice().reverse().forEach(function (request) {
        const item = document.createElement("li");

        const summary = document.createElement("div");
        summary.textContent = `${request.minecraft_id}（${request.submitted_at}）`;
        item.append(summary);

        if (request.note) {
            const note = document.createElement("div");
            note.textContent = request.note;
            item.append(note);
        }

        const status = document.createElement("div");
        status.className = `status-badge status-${request.status}`;
        status.textContent = request.status;
        item.append(status);

        const actions = document.createElement("div");
        actions.className = "review-actions";

        const approveButton = document.createElement("button");
        approveButton.textContent = "核准";
        approveButton.addEventListener("click", function () {
            submitReview(request.index, "approved");
        });
        actions.append(approveButton);

        const rejectButton = document.createElement("button");
        rejectButton.textContent = "拒絕";
        rejectButton.addEventListener("click", function () {
            submitReview(request.index, "rejected");
        });
        actions.append(rejectButton);

        item.append(actions);
        reviewList.append(item);
    });
}

async function submitReview(index, status) {
    try {
        const response = await fetch("/api/whitelist-requests/review", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ index: index, status: status })
        });
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const data = await response.json();

        if (response.ok) {
            loadReviewRequests();
        } else {
            alert(data.error);
        }
    } catch (error) {
        alert("更新審核狀態失敗，請稍後再試");
    }
}

document.addEventListener("DOMContentLoaded", async function () {
    const isAdmin = await ensureAdminAccess();
    if (!isAdmin) {
        return;
    }
    loadReviewRequests();
});
