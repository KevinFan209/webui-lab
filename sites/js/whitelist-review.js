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

let allRequests = [];
const pendingChanges = {};
const saveButton = document.getElementById("review-save-btn");

function isDirty() {
    return Object.keys(pendingChanges).length > 0;
}

function updateSaveButtonState() {
    const dirty = isDirty();
    saveButton.disabled = !dirty;
    saveButton.classList.toggle("dirty", dirty);
}

function stageStatusChange(request, newStatus) {
    if (newStatus === request.status) {
        delete pendingChanges[request.index];
    } else {
        pendingChanges[request.index] = newStatus;
    }
    updateSaveButtonState();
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

    if (Object.prototype.hasOwnProperty.call(pendingChanges, request.index)) {
        card.classList.add("pending-change");
        const badge = document.createElement("div");
        badge.className = "review-card-pending-badge";
        badge.textContent = "尚未儲存";
        card.append(badge);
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

function createApprovedPlayerItem(request) {
    const item = document.createElement("li");
    item.className = "approved-player-item";

    const summary = document.createElement("div");
    summary.textContent = `${request.minecraft_id}（${request.submitted_at}）`;
    item.append(summary);

    if (request.note) {
        const note = document.createElement("div");
        note.className = "review-card-note";
        note.textContent = request.note;
        item.append(note);
    }

    const actions = document.createElement("div");
    actions.className = "approved-player-actions";

    const toPendingButton = document.createElement("button");
    toPendingButton.type = "button";
    toPendingButton.textContent = "退回待審核";
    toPendingButton.addEventListener("click", function () {
        submitReviewNow(request.index, "pending");
    });
    actions.append(toPendingButton);

    const toBlacklistButton = document.createElement("button");
    toBlacklistButton.type = "button";
    toBlacklistButton.textContent = "加入黑名單";
    toBlacklistButton.addEventListener("click", function () {
        submitReviewNow(request.index, "blacklisted");
    });
    actions.append(toBlacklistButton);

    item.append(actions);
    return item;
}

function createBlacklistItem(request) {
    const item = document.createElement("li");
    item.className = "blacklist-item";

    const summary = document.createElement("div");
    summary.textContent = `${request.minecraft_id}（${request.submitted_at}）`;
    item.append(summary);

    if (request.note) {
        const note = document.createElement("div");
        note.className = "review-card-note";
        note.textContent = request.note;
        item.append(note);
    }

    const actions = document.createElement("div");
    actions.className = "approved-player-actions";

    const toPendingButton = document.createElement("button");
    toPendingButton.type = "button";
    toPendingButton.textContent = "移出黑名單（退回待審核）";
    toPendingButton.addEventListener("click", function () {
        submitReviewNow(request.index, "pending");
    });
    actions.append(toPendingButton);

    item.append(actions);
    return item;
}

function render() {
    const columns = {
        pending: document.getElementById("review-list-pending"),
        approved: document.getElementById("review-list-approved"),
        rejected: document.getElementById("review-list-rejected")
    };
    Object.values(columns).forEach(function (list) { list.innerHTML = ""; });

    const approvedPlayersList = document.getElementById("approved-players-list");
    approvedPlayersList.innerHTML = "";

    const blacklistList = document.getElementById("blacklist-list");
    blacklistList.innerHTML = "";

    allRequests.slice().reverse().forEach(function (request) {
        const hasPendingChange = Object.prototype.hasOwnProperty.call(pendingChanges, request.index);

        if (request.status === "blacklisted" && !hasPendingChange) {
            blacklistList.append(createBlacklistItem(request));
            return;
        }

        if (request.status === "approved" && !hasPendingChange) {
            approvedPlayersList.append(createApprovedPlayerItem(request));
            return;
        }

        const effectiveStatus = hasPendingChange ? pendingChanges[request.index] : request.status;
        const column = Object.prototype.hasOwnProperty.call(columns, effectiveStatus)
            ? columns[effectiveStatus]
            : columns.pending;
        column.append(createRequestCard(request));
    });

    if (approvedPlayersList.children.length === 0) {
        const emptyItem = document.createElement("li");
        emptyItem.className = "approved-player-empty";
        emptyItem.textContent = "目前沒有已核准的玩家";
        approvedPlayersList.append(emptyItem);
    }

    if (blacklistList.children.length === 0) {
        const emptyItem = document.createElement("li");
        emptyItem.className = "approved-player-empty";
        emptyItem.textContent = "目前沒有黑名單玩家";
        blacklistList.append(emptyItem);
    }

    updateSaveButtonState();
}

async function loadReviewRequests() {
    try {
        const response = await fetch("/api/whitelist-requests");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.error || "無法載入白名單申請");
        }
        allRequests = data;
    } catch (error) {
        const pendingList = document.getElementById("review-list-pending");
        pendingList.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入白名單申請，請重新整理頁面";
        pendingList.append(errorItem);
        return;
    }

    render();
}

async function submitReviewNow(index, status) {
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
        delete pendingChanges[index];
        updateSaveButtonState();
        loadReviewRequests();
    }
}

async function saveChanges() {
    const entries = Object.entries(pendingChanges);
    if (entries.length === 0) {
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "儲存中...";

    const results = await Promise.all(
        entries.map(function ([index, status]) {
            return fetch("/api/whitelist-requests/review", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ index: Number(index), status: status })
            })
                .then(function (response) { return response.ok; })
                .catch(function () { return false; });
        })
    );

    saveButton.textContent = "儲存變更";

    if (results.some(function (ok) { return !ok; })) {
        alert("部分變更儲存失敗，請重新整理頁面確認目前狀態");
    }

    entries.forEach(function ([index]) { delete pendingChanges[index]; });
    updateSaveButtonState();
    loadReviewRequests();
}

document.addEventListener("DOMContentLoaded", async function () {
    const isAdmin = await ensureAdminAccess();
    if (!isAdmin) {
        return;
    }
    loadReviewRequests();

    saveButton.addEventListener("click", saveChanges);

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
            const request = allRequests.find(function (r) { return r.index === index; });
            if (!request) {
                return;
            }
            stageStatusChange(request, column.dataset.status);
            render();
        });
    });

    window.addEventListener("beforeunload", function (event) {
        if (isDirty()) {
            event.preventDefault();
            event.returnValue = "";
        }
    });
});
