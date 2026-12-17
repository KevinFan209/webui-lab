document.addEventListener("DOMContentLoaded", function () {
    const serverStatusText = document.getElementById("server-status-text");
    const onlinePlayersContainer = document.getElementById("online-players");
    const whitelistForm = document.getElementById("whitelist-form");
    const minecraftUsernameForm = document.getElementById("minecraft-username-form");

    function renderOnlinePlayers(players, friendMinecraftUsernames) {
        onlinePlayersContainer.innerHTML = "";
        players.forEach(function (player) {
            const item = document.createElement("div");
            item.className = "online-player";
            if (friendMinecraftUsernames.has(player.username.toLowerCase())) {
                item.classList.add("online-player-friend");
            }

            const avatar = document.createElement("img");
            avatar.className = "online-player-avatar";
            avatar.src = `https://crafatar.com/avatars/${player.uuid}?size=32&overlay`;
            avatar.alt = player.username;
            avatar.loading = "lazy";

            const name = document.createElement("span");
            name.textContent = player.username;

            item.append(avatar, name);
            onlinePlayersContainer.append(item);
        });
    }

    async function loadServerStatus() {
        try {
            const response = await fetch("/api/status");
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (!data.online) {
                serverStatusText.textContent = "伺服器離線";
                onlinePlayersContainer.innerHTML = "";
                return;
            }

            serverStatusText.textContent =
                `伺服器在線：${data.players_online} / ${data.players_max} 位玩家`;

            const players = data.players || [];
            let friendMinecraftUsernames = new Set();
            if (players.length > 0) {
                try {
                    const friendsResponse = await fetch("/api/friends");
                    if (friendsResponse.ok) {
                        const friends = await friendsResponse.json();
                        friendMinecraftUsernames = new Set(
                            friends
                                .filter(function (friend) { return friend.minecraft_username; })
                                .map(function (friend) { return friend.minecraft_username.toLowerCase(); })
                        );
                    }
                } catch (error) {
                    // 抓不到好友名單時，仍然顯示線上玩家，只是不標示好友。
                }
            }
            renderOnlinePlayers(players, friendMinecraftUsernames);
        } catch (error) {
            serverStatusText.textContent = "無法取得伺服器狀態，請稍後再試";
        }
    }

    async function loadCurrentUserInfo() {
        const currentUserLink = document.getElementById("current-user-link");
        try {
            const response = await fetch("/api/me");
            if (!response.ok) {
                return;
            }
            const data = await response.json();
            if (data.minecraft_username) {
                minecraftUsernameForm.elements.minecraft_username.value = data.minecraft_username;
            }
            if (currentUserLink) {
                currentUserLink.textContent = `👤 ${data.username}`;
            }
        } catch (error) {
            // 抓不到目前使用者資訊時，欄位留空、連結文字留空即可，不影響其他功能。
        }
    }

    loadServerStatus();
    loadCurrentUserInfo();

    whitelistForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(whitelistForm);
        const minecraftId = formData.get("minecraft_id");
        const note = formData.get("note");

        try {
            const response = await fetch("/api/whitelist-apply", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    minecraft_id: minecraftId,
                    note: note
                })
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                alert(data.message);
                whitelistForm.reset();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("申請失敗，請稍後再試");
        }
    });

    minecraftUsernameForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(minecraftUsernameForm);
        const minecraftUsername = formData.get("minecraft_username");

        try {
            const response = await fetch("/api/me/minecraft-username", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ minecraft_username: minecraftUsername })
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                alert("已更新你的 Minecraft 名稱");
                loadServerStatus();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("更新失敗，請稍後再試");
        }
    });
});
