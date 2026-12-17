function formatCreatedAt(isoString) {
    const date = new Date(isoString);
    return date.toLocaleString("zh-TW", { hour12: false });
}

async function loadBuilds() {
    const list = document.getElementById("build-list");

    try {
        const response = await fetch("/api/builds");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const builds = await response.json();

        list.innerHTML = "";
        builds.forEach(function (build) {
            const item = document.createElement("li");
            item.className = "build-card";

            const image = document.createElement("img");
            image.className = "build-image";
            image.src = build.image_path;
            image.alt = build.title;
            image.loading = "lazy";
            item.append(image);

            const title = document.createElement("p");
            title.className = "build-title";
            title.textContent = build.title;
            item.append(title);

            if (build.description) {
                const description = document.createElement("div");
                description.className = "build-description";
                description.textContent = build.description;
                item.append(description);
            }

            const meta = document.createElement("div");
            meta.className = "build-meta";
            meta.textContent = `${build.username} · ${formatCreatedAt(build.created_at)}`;
            item.append(meta);

            const actions = document.createElement("div");
            actions.className = "build-actions";

            const likeBtn = document.createElement("button");
            likeBtn.type = "button";
            likeBtn.className = "build-like-btn";
            likeBtn.dataset.liked = String(build.liked_by_me);
            likeBtn.textContent = `👍 ${build.like_count}`;
            likeBtn.addEventListener("click", async function () {
                try {
                    const response = await fetch(`/api/builds/${build.id}/like`, {
                        method: "POST",
                    });
                    if (redirectToLoginIfUnauthorized(response)) {
                        return;
                    }
                    if (response.ok) {
                        loadBuilds();
                    } else {
                        const data = await response.json();
                        alert(data.error);
                    }
                } catch (error) {
                    alert("按讚失敗，請稍後再試");
                }
            });
            actions.append(likeBtn);

            if (build.can_delete) {
                const deleteBtn = document.createElement("button");
                deleteBtn.type = "button";
                deleteBtn.className = "build-delete-btn";
                deleteBtn.textContent = "刪除";
                deleteBtn.addEventListener("click", async function () {
                    try {
                        const response = await fetch(`/api/builds/${build.id}`, {
                            method: "DELETE",
                        });
                        if (redirectToLoginIfUnauthorized(response)) {
                            return;
                        }
                        if (response.ok) {
                            loadBuilds();
                        } else {
                            const data = await response.json();
                            alert(data.error);
                        }
                    } catch (error) {
                        alert("刪除失敗，請稍後再試");
                    }
                });
                actions.append(deleteBtn);
            }

            item.append(actions);
            list.append(item);
        });
    } catch (error) {
        list.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入作品列表，請重新整理頁面";
        list.append(errorItem);
    }
}

document.addEventListener("DOMContentLoaded", function () {
    loadBuilds();

    const buildForm = document.getElementById("build-form");
    buildForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(buildForm);
        const submitBtn = buildForm.querySelector("button[type=submit]");
        submitBtn.disabled = true;

        try {
            const response = await fetch("/api/builds", {
                method: "POST",
                body: formData,
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                buildForm.reset();
                loadBuilds();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("上傳作品失敗，請稍後再試");
        } finally {
            submitBtn.disabled = false;
        }
    });
});
