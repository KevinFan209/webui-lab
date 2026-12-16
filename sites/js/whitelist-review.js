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

function createRequestCard(request) {
    const card = document.createElement("li");
    card.className = "review-card";
    card.draggable = true;
    card.dataset.index = request.index;

    const summary = document.createElement("div");
    summary.textContent = `${request.minecraft_id}（${request.submitted_at}）`;
    card.append(summary);

    if (request.note) {
        const note = document.createElement("div");
        note.className = "review-card-note";
        note.textContent = request.note;
        card.append(note);
    }

    card.addEventListener("dragstart", function (event) {
        event.dataTransfer.setData("text/plain", String(request.index));
        event.dataTransfer.effectAllowed = "move";
        card.classList.add("dragging");
    });
    card.addEventListener("dragend", function () {
        card.classList.remove("dragging");
    });

    return card;
}

async function loadReviewRequests() {
    const columns = {
        pending: document.getElementById("review-list-pending"),
        approved: document.getElementById("review-list-approved"),
        rejected: document.getElementById("review-list-rejected")
    };

    Object.values(columns).forEach(function (list) { list.innerHTML = ""; });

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
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入白名單申請，請重新整理頁面";
        columns.pending.append(errorItem);
        return;
    }

    requests.slice().reverse().forEach(function (request) {
        const status = Object.prototype.hasOwnProperty.call(columns, request.status)
            ? request.status
            : "pending";
        columns[status].append(createRequestCard(request));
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

        if (!response.ok) {
            alert(data.error);
        }
    } catch (error) {
        alert("更新審核狀態失敗，請稍後再試");
    } finally {
        loadReviewRequests();
    }
}

document.addEventListener("DOMContentLoaded", async function () {
    const isAdmin = await ensureAdminAccess();
    if (!isAdmin) {
        return;
    }
    loadReviewRequests();

    document.querySelectorAll(".review-column").forEach(function (column) {
        column.addEventListener("dragover", function (event) {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            column.classList.add("drag-over");
        });
        column.addEventListener("dragleave", function () {
            column.classList.remove("drag-over");
        });
        column.addEventListener("drop", function (event) {
            event.preventDefault();
            column.classList.remove("drag-over");
            const index = parseInt(event.dataTransfer.getData("text/plain"), 10);
            if (Number.isNaN(index)) {
                return;
            }
            submitReview(index, column.dataset.status);
        });
    });
});
