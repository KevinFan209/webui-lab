async function loadGroups() {
    const groupsList = document.getElementById("groups-list");

    try {
        const response = await fetch("/api/groups");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const groups = await response.json();

        groupsList.innerHTML = "";
        groups.forEach(function (group) {
            const groupItem = document.createElement("li");
            groupItem.textContent = group.name;
            groupItem.classList.add("clickable-list-item");
            groupItem.addEventListener("click", function () {
                openGroupChat(group.id, group.name, groupItem);
            });
            groupsList.append(groupItem);
        });
    } catch (error) {
        groupsList.innerHTML = "";
        const errorItem = document.createElement("li");
        errorItem.textContent = "無法載入群組列表，請重新整理頁面";
        groupsList.append(errorItem);
    }
}

document.addEventListener("DOMContentLoaded", function () {
    loadGroups();

    const createGroupForm = document.getElementById("create-group-form");
    createGroupForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(createGroupForm);
        const groupName = formData.get("group_name");

        try {
            const response = await fetch("/api/groups/create", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: groupName
                })
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                createGroupForm.elements.group_name.value = "";
                loadGroups();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("建立群組失敗，請稍後再試");
        }
    });

    const joinGroupForm = document.getElementById("join-group-form");
    joinGroupForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const formData = new FormData(joinGroupForm);
        const groupName = formData.get("group_name");

        try {
            const response = await fetch("/api/groups/join", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    group_name: groupName
                })
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                alert(`已成功加入群組${groupName}`);
                joinGroupForm.elements.group_name.value = "";
                loadGroups();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("加入群組失敗，請稍後再試");
        }
    });
});
