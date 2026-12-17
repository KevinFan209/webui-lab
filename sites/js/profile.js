const ROLE_LABELS = {
    admin: "管理員",
    player: "玩家",
};

function formatJoinedAt(isoString) {
    const date = new Date(isoString);
    return `加入時間：${date.toLocaleDateString("zh-TW")}`;
}

document.addEventListener("DOMContentLoaded", async function () {
    const skinImg = document.getElementById("profile-skin");
    const noSkinHint = document.getElementById("profile-no-skin-hint");
    const usernameEl = document.getElementById("profile-username");
    const roleBadge = document.getElementById("profile-role-badge");
    const joinedAtEl = document.getElementById("profile-joined-at");
    const bioEl = document.getElementById("profile-bio");
    const bioForm = document.getElementById("profile-bio-form");

    const params = new URLSearchParams(window.location.search);
    let targetUsername = params.get("user");

    try {
        const meResponse = await fetch("/api/me");
        if (redirectToLoginIfUnauthorized(meResponse)) {
            return;
        }
        if (!meResponse.ok) {
            return;
        }
        const me = await meResponse.json();
        if (!targetUsername) {
            targetUsername = me.username;
        }
        const isOwnProfile = targetUsername === me.username;

        const profileResponse = await fetch(`/api/users/${encodeURIComponent(targetUsername)}/profile`);
        if (redirectToLoginIfUnauthorized(profileResponse)) {
            return;
        }
        if (!profileResponse.ok) {
            usernameEl.textContent = "找不到這位玩家";
            return;
        }
        const profile = await profileResponse.json();

        usernameEl.textContent = profile.username;
        roleBadge.textContent = ROLE_LABELS[profile.role] || profile.role;
        joinedAtEl.textContent = formatJoinedAt(profile.created_at);
        bioEl.textContent = profile.bio || (isOwnProfile ? "還沒寫自我介紹" : "這位玩家還沒寫自我介紹");

        if (profile.minecraft_username) {
            skinImg.src = `https://minotar.net/body/${encodeURIComponent(profile.minecraft_username)}/200.png`;
            skinImg.hidden = false;
        } else {
            noSkinHint.hidden = false;
        }

        if (isOwnProfile) {
            bioForm.hidden = false;
            bioForm.elements.bio.value = profile.bio || "";
        }
    } catch (error) {
        usernameEl.textContent = "無法載入玩家檔案，請重新整理頁面";
    }

    bioForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(bioForm);

        try {
            const response = await fetch("/api/me/profile", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ bio: formData.get("bio") }),
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                bioEl.textContent = data.bio || "還沒寫自我介紹";
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("儲存自我介紹失敗，請稍後再試");
        }
    });
});
