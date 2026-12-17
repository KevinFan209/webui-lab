function formatEventTime(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString("zh-TW", { hour12: false });
}

function createEventItem(event, isAdmin, isPast) {
    const item = document.createElement("li");

    const title = document.createElement("p");
    title.className = "event-title";
    title.textContent = event.title;
    item.append(title);

    const time = document.createElement("div");
    time.className = "event-time";
    time.textContent = formatEventTime(event.event_time);
    item.append(time);

    if (event.location) {
        const location = document.createElement("div");
        location.className = "event-location";
        location.textContent = `地點：${event.location}`;
        item.append(location);
    }

    if (event.description) {
        const description = document.createElement("div");
        description.className = "event-description";
        description.textContent = event.description;
        item.append(description);
    }

    const meta = document.createElement("div");
    meta.className = "event-meta";
    meta.textContent = `由 ${event.created_by} 建立 · ${event.signup_count} 人報名`;
    item.append(meta);

    const actions = document.createElement("div");
    actions.className = "event-actions";

    if (!isPast) {
        const signupBtn = document.createElement("button");
        signupBtn.type = "button";
        signupBtn.className = "event-signup-btn";
        signupBtn.dataset.signedUp = String(event.signed_up_by_me);
        signupBtn.textContent = event.signed_up_by_me ? "已報名（點擊取消）" : "報名參加";
        signupBtn.addEventListener("click", async function () {
            try {
                const response = await fetch(`/api/events/${event.id}/signup`, {
                    method: "POST",
                });
                if (redirectToLoginIfUnauthorized(response)) {
                    return;
                }
                if (response.ok) {
                    loadEvents(isAdmin);
                } else {
                    const data = await response.json();
                    alert(data.error);
                }
            } catch (error) {
                alert("報名失敗，請稍後再試");
            }
        });
        actions.append(signupBtn);
    }

    if (isAdmin) {
        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.className = "event-delete-btn";
        deleteBtn.textContent = "取消活動";
        deleteBtn.addEventListener("click", async function () {
            try {
                const response = await fetch(`/api/events/${event.id}`, {
                    method: "DELETE",
                });
                if (redirectToLoginIfUnauthorized(response)) {
                    return;
                }
                if (response.ok) {
                    loadEvents(isAdmin);
                } else {
                    const data = await response.json();
                    alert(data.error);
                }
            } catch (error) {
                alert("取消活動失敗，請稍後再試");
            }
        });
        actions.append(deleteBtn);
    }

    item.append(actions);
    return item;
}

async function loadEvents(isAdmin) {
    const upcomingList = document.getElementById("upcoming-event-list");
    const pastList = document.getElementById("past-event-list");

    try {
        const response = await fetch("/api/events");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const events = await response.json();
        const now = new Date();

        const upcomingEvents = events
            .filter(function (event) { return new Date(event.event_time) >= now; })
            .sort(function (a, b) { return new Date(a.event_time) - new Date(b.event_time); });
        const pastEvents = events
            .filter(function (event) { return new Date(event.event_time) < now; })
            .sort(function (a, b) { return new Date(b.event_time) - new Date(a.event_time); });

        upcomingList.innerHTML = "";
        upcomingEvents.forEach(function (event) {
            upcomingList.append(createEventItem(event, isAdmin, false));
        });

        pastList.innerHTML = "";
        pastEvents.forEach(function (event) {
            pastList.append(createEventItem(event, isAdmin, true));
        });
    } catch (error) {
        upcomingList.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入活動列表，請重新整理頁面";
        upcomingList.append(errorItem);
    }
}

document.addEventListener("DOMContentLoaded", async function () {
    const eventForm = document.getElementById("event-form");
    let isAdmin = false;

    try {
        const meResponse = await fetch("/api/me");
        if (meResponse.ok) {
            const me = await meResponse.json();
            isAdmin = me.role === "admin";
            eventForm.hidden = !isAdmin;
        }
    } catch (error) {
        // 拿不到使用者資訊時，維持預設的非 admin 畫面即可。
    }

    loadEvents(isAdmin);

    eventForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(eventForm);
        const eventTimeLocal = formData.get("event_time");

        try {
            const response = await fetch("/api/events", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    title: formData.get("title"),
                    description: formData.get("description") || "",
                    location: formData.get("location") || "",
                    event_time: new Date(eventTimeLocal).toISOString(),
                }),
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                eventForm.reset();
                loadEvents(isAdmin);
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("建立活動失敗，請稍後再試");
        }
    });
});
