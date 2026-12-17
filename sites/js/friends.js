async function loadFriendMapLocations() {
    try {
        const response = await fetch("/api/friends/map-locations");
        if (!response.ok) {
            return new Map();
        }
        const locations = await response.json();
        return new Map(locations.map(function (location) { return [location.friend_username, location]; }));
    } catch (error) {
        return new Map();
    }
}

async function loadFriends() {
    const friendsList = document.getElementById("friends-list");

    try {
        const response = await fetch("/api/friends");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const friends = await response.json();
        const locationsByFriend = await loadFriendMapLocations();

        friendsList.innerHTML = "";
        friends.forEach(function (friend) {
            const friendItem = document.createElement("li");
            friendItem.classList.add("clickable-list-item");

            const nameSpan = document.createElement("span");
            nameSpan.textContent = friend.username;
            friendItem.append(nameSpan);

            const profileLink = document.createElement("button");
            profileLink.type = "button";
            profileLink.className = "friend-profile-link";
            profileLink.textContent = "👤 檔案";
            profileLink.title = `查看 ${friend.username} 的檔案`;
            profileLink.addEventListener("click", function (event) {
                event.stopPropagation();
                window.location.href = `profile.html?user=${encodeURIComponent(friend.username)}`;
            });
            friendItem.append(profileLink);

            const location = locationsByFriend.get(friend.username);
            if (location) {
                const mapLink = document.createElement("button");
                mapLink.type = "button";
                mapLink.className = "friend-map-link";
                mapLink.textContent = "📍 地圖";
                mapLink.title = `在地圖上找 ${friend.username}`;
                mapLink.addEventListener("click", function (event) {
                    event.stopPropagation();
                    const params = new URLSearchParams({
                        world: location.map,
                        x: location.x,
                        y: location.y,
                        z: location.z
                    });
                    window.location.href = `map.html?${params.toString()}`;
                });
                friendItem.append(mapLink);
            }

            friendItem.addEventListener("click", function () {
                openFriendChat(friend.username);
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
