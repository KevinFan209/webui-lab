async function loadFriends() {
    const friendsList = document.getElementById("friends-list");

    try {
        const response = await fetch("/api/friends");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const friends = await response.json();

        friendsList.innerHTML = "";
        friends.forEach(function (friend) {
            const friendItem = document.createElement("li");
            friendItem.textContent = friend.username;
            friendItem.classList.add("clickable-list-item");
            friendItem.addEventListener("click", function () {
                openFriendChat(friend.username, friendItem);
            });
            friendsList.append(friendItem);
        });
    } catch (error) {
        friendsList.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入好友列表，請重新整理頁面";
        friendsList.append(errorItem);
    }
}

document.addEventListener("DOMContentLoaded", function () {
    loadFriends();

    const addFriendForm = document.getElementById("add-friend-form");
    addFriendForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(addFriendForm);
        const friendUsername = formData.get("friend_username");

        try {
            const response = await fetch("/api/friends/add", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    friend_username: friendUsername
                })
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                alert(`已成功將${friendUsername}加入好友`);
                addFriendForm.elements.friend_username.value = "";
                loadFriends();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("加好友失敗，請稍後再試");
        }
    });
});
