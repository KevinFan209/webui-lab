const tradeUsername = sessionStorage.getItem("username");

async function loadTradePosts() {
    const tradeList = document.getElementById("trade-list");

    try {
        const response = await fetch("/api/trade-posts");
        const posts = await response.json();

        tradeList.innerHTML = "";
        posts.forEach(function (post) {
            const item = document.createElement("li");

            const summary = document.createElement("div");
            summary.textContent = `${post.username}：${post.offer_item} 換 ${post.want_item}`;
            item.append(summary);

            if (post.note) {
                const note = document.createElement("div");
                note.textContent = post.note;
                item.append(note);
            }

            tradeList.append(item);
        });
    } catch (error) {
        tradeList.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入交易看板，請重新整理頁面";
        tradeList.append(errorItem);
    }
}

document.addEventListener("DOMContentLoaded", function () {
    loadTradePosts();

    const tradeForm = document.getElementById("trade-form");
    tradeForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(tradeForm);

        try {
            const response = await fetch("/api/trade-posts", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    username: tradeUsername,
                    offer_item: formData.get("offer_item"),
                    want_item: formData.get("want_item"),
                    note: formData.get("note")
                })
            });
            const data = await response.json();

            if (response.ok) {
                tradeForm.reset();
                loadTradePosts();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("張貼交易失敗，請稍後再試");
        }
    });
});
