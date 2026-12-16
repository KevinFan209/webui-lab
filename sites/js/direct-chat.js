let chatTarget = null; // { type: "friend", username } | { type: "group", id, name }

function targetToUrl(target) {
    if (target.type === "friend") {
        return `/api/friends/${encodeURIComponent(target.username)}/messages`;
    }
    return `/api/groups/${target.id}/messages`;
}

function highlightSelected(listItem) {
    document.querySelectorAll(".friends-list li, .groups-list li").forEach(function (li) {
        li.classList.remove("chat-target-active");
    });
    if (listItem) {
        listItem.classList.add("chat-target-active");
    }
}

function openFriendChat(username, listItem) {
    chatTarget = { type: "friend", username: username };
    highlightSelected(listItem);
    document.getElementById("direct-chat-title").textContent = `與 ${username} 的私訊`;
    document.getElementById("direct-chat-form").hidden = false;
    loadDirectMessages();
}

function openGroupChat(groupId, groupName, listItem) {
    chatTarget = { type: "group", id: groupId, name: groupName };
    highlightSelected(listItem);
    document.getElementById("direct-chat-title").textContent = `${groupName}（群組聊天室）`;
    document.getElementById("direct-chat-form").hidden = false;
    loadDirectMessages();
}

async function loadDirectMessages() {
    if (!chatTarget) {
        return;
    }
    const messagesBox = document.getElementById("direct-chat-messages");

    try {
        const response = await fetch(targetToUrl(chatTarget));
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const data = await response.json();

        messagesBox.innerHTML = "";
        if (!response.ok) {
            const errorItem = document.createElement("div");
            errorItem.textContent = data.error || "無法載入訊息";
            messagesBox.append(errorItem);
            return;
        }
        data.forEach(function (message) {
            const messageElement = document.createElement("div");
            messageElement.textContent = `${message.username}: ${message.message}`;
            messagesBox.append(messageElement);
        });
    } catch (error) {
        console.error("載入私訊/群組聊天失敗", error);
    }
}

document.addEventListener("DOMContentLoaded", function () {
    setInterval(function () {
        if (chatTarget) {
            loadDirectMessages();
        }
    }, 3000);

    const directChatForm = document.getElementById("direct-chat-form");
    directChatForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!chatTarget) {
            return;
        }

        const formData = new FormData(directChatForm);
        const message = formData.get("message");
        if (message === "") {
            return;
        }

        try {
            const response = await fetch(targetToUrl(chatTarget), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ message: message })
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                directChatForm.elements.message.value = "";
                loadDirectMessages();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("訊息送出失敗，請稍後再試");
        }
    });
});
