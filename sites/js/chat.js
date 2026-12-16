async function loadMessages() {
    const chatMessages = document.getElementById("chat-messages");

    try {
        const response = await fetch("/api/chat");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const messages = await response.json();

        chatMessages.innerHTML = "";
        messages.forEach(function (message) {
            const messageElement = document.createElement("div");
            messageElement.textContent = `${message.username}: ${message.message}`;
            chatMessages.append(messageElement);
        });
    } catch (error) {
        console.error("載入聊天訊息失敗", error);
    }
}

document.addEventListener("DOMContentLoaded", function () {
    loadMessages();
    setInterval(loadMessages, 3000);

    const chatForm = document.getElementById("chat-form");
    chatForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(chatForm);
        const message = formData.get("message");
        if (message === "") {
            return;
        }

        try {
            const response = await fetch("/api/chat", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ message })
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                chatForm.elements.message.value = "";
                loadMessages();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("訊息送出失敗，請稍後再試");
        }
    });
});
