const ITEM_CATALOG = [
    { id: "diamond", name: "鑽石" },
    { id: "iron_ingot", name: "鐵錠" },
    { id: "gold_ingot", name: "金錠" },
    { id: "copper_ingot", name: "銅錠" },
    { id: "netherite_ingot", name: "獄髓錠" },
    { id: "netherite_scrap", name: "獄髓碎片" },
    { id: "emerald", name: "綠寶石" },
    { id: "coal", name: "煤炭" },
    { id: "redstone", name: "紅石" },
    { id: "lapis_lazuli", name: "青金石" },
    { id: "amethyst_shard", name: "紫水晶碎片" },
    { id: "quartz", name: "下界石英" },
    { id: "raw_iron", name: "鐵原礦" },
    { id: "raw_gold", name: "金原礦" },
    { id: "gold_nugget", name: "金粒" },
    { id: "iron_nugget", name: "鐵粒" },
    { id: "ender_pearl", name: "終界珍珠" },
    { id: "blaze_rod", name: "烈焰棒" },
    { id: "nether_star", name: "下界之星" },
    { id: "totem_of_undying", name: "不死圖騰" },
    { id: "elytra", name: "鞘翅" },
    { id: "diamond_sword", name: "鑽石劍" },
    { id: "diamond_pickaxe", name: "鑽石鎬" },
    { id: "diamond_helmet", name: "鑽石頭盔" },
    { id: "bow", name: "弓" },
    { id: "arrow", name: "箭" },
    { id: "trident", name: "三叉戟" },
    { id: "nautilus_shell", name: "鸚鵡螺殼" },
    { id: "heart_of_the_sea", name: "海之心" },
    { id: "enchanted_book", name: "附魔書" },
    { id: "name_tag", name: "命名牌" },
    { id: "saddle", name: "鞍" },
    { id: "book", name: "書" },
    { id: "paper", name: "紙" },
    { id: "string", name: "線" },
    { id: "feather", name: "羽毛" },
    { id: "gunpowder", name: "火藥" },
    { id: "slime_ball", name: "史萊姆球" },
    { id: "ghast_tear", name: "幽靈之淚" },
    { id: "phantom_membrane", name: "幻翼膜" },
    { id: "turtle_scute", name: "海龜鱗甲" },
    { id: "rabbit_foot", name: "兔子腳" },
    { id: "experience_bottle", name: "附魔之瓶" },
    { id: "bread", name: "麵包" },
    { id: "cooked_beef", name: "熟牛排" },
    { id: "golden_apple", name: "金蘋果" },
    { id: "prismarine_shard", name: "海磷石碎片" },
    { id: "prismarine_crystals", name: "海磷石晶體" },
    { id: "end_crystal", name: "終界水晶" },
    { id: "firework_rocket", name: "煙火火箭" }
];

const ITEM_ICON_BASE =
    "https://cdn.jsdelivr.net/gh/InventivetalentDev/minecraft-assets@1.21/assets/minecraft/textures/item/";

function itemIconUrl(itemId) {
    return `${ITEM_ICON_BASE}${itemId}.png`;
}

function findCatalogItemByName(name) {
    return ITEM_CATALOG.find(function (item) { return item.name === name; }) || null;
}

function parseItemText(text) {
    const match = /^(.*?)\s*x(\d+)$/.exec((text || "").trim());
    if (!match) {
        return null;
    }
    const catalogItem = findCatalogItemByName(match[1]);
    if (!catalogItem) {
        return null;
    }
    return { catalogItem, quantity: match[2] };
}

function appendItemLabel(container, text) {
    const parsed = parseItemText(text);
    if (parsed) {
        const icon = document.createElement("img");
        icon.className = "trade-item-icon";
        icon.src = itemIconUrl(parsed.catalogItem.id);
        icon.alt = parsed.catalogItem.name;
        icon.loading = "lazy";
        container.append(icon);
    }
    container.append(document.createTextNode(text));
}

async function loadTradePosts() {
    const tradeList = document.getElementById("trade-list");

    try {
        const response = await fetch("/api/trade-posts");
        if (redirectToLoginIfUnauthorized(response)) {
            return;
        }
        const posts = await response.json();

        tradeList.innerHTML = "";
        posts.forEach(function (post) {
            const item = document.createElement("li");

            const summary = document.createElement("div");
            summary.append(document.createTextNode(`${post.username}：`));
            appendItemLabel(summary, post.offer_item);
            summary.append(document.createTextNode(" 換 "));
            appendItemLabel(summary, post.want_item);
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
    const itemPickerModal = document.getElementById("item-picker-modal");
    const itemPickerGrid = document.getElementById("item-picker-grid");
    const selectedItems = { offer: null, want: null };
    let activeField = null;

    function updateHiddenValue(field) {
        const hiddenInput = document.getElementById(`${field}-item-value`);
        const quantityInput = document.getElementById(`${field}-quantity`);
        const item = selectedItems[field];
        hiddenInput.value = item ? `${item.name} x${quantityInput.value || "1"}` : "";
    }

    function openItemPicker(field) {
        activeField = field;
        itemPickerModal.hidden = false;
    }

    function closeItemPicker() {
        itemPickerModal.hidden = true;
        activeField = null;
    }

    function resetItemPickerField(field) {
        selectedItems[field] = null;
        document.getElementById(`${field}-preview-icon`).hidden = true;
        document.getElementById(`${field}-preview-text`).textContent = "點我選擇物品";
        document.getElementById(`${field}-quantity`).value = "1";
        updateHiddenValue(field);
    }

    ITEM_CATALOG.forEach(function (catalogItem) {
        const option = document.createElement("button");
        option.type = "button";
        option.className = "item-picker-option";
        option.title = catalogItem.name;

        const icon = document.createElement("img");
        icon.src = itemIconUrl(catalogItem.id);
        icon.alt = catalogItem.name;
        icon.loading = "lazy";

        const label = document.createElement("span");
        label.textContent = catalogItem.name;

        option.append(icon, label);
        option.addEventListener("click", function () {
            if (!activeField) {
                return;
            }
            selectedItems[activeField] = catalogItem;
            document.getElementById(`${activeField}-preview-icon`).src = itemIconUrl(catalogItem.id);
            document.getElementById(`${activeField}-preview-icon`).hidden = false;
            document.getElementById(`${activeField}-preview-text`).textContent = catalogItem.name;
            updateHiddenValue(activeField);
            closeItemPicker();
        });
        itemPickerGrid.append(option);
    });

    document.querySelectorAll(".item-picker-trigger").forEach(function (trigger) {
        trigger.addEventListener("click", function () {
            openItemPicker(trigger.dataset.field);
        });
    });

    document.getElementById("item-picker-close-btn").addEventListener("click", closeItemPicker);
    itemPickerModal.addEventListener("click", function (event) {
        if (event.target === itemPickerModal) {
            closeItemPicker();
        }
    });

    document.getElementById("offer-quantity").addEventListener("input", function () {
        updateHiddenValue("offer");
    });
    document.getElementById("want-quantity").addEventListener("input", function () {
        updateHiddenValue("want");
    });

    tradeForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (!selectedItems.offer || !selectedItems.want) {
            alert("請先選擇「我有什麼」跟「想換什麼」的物品");
            return;
        }

        const formData = new FormData(tradeForm);

        try {
            const response = await fetch("/api/trade-posts", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    offer_item: formData.get("offer_item"),
                    want_item: formData.get("want_item"),
                    note: formData.get("note")
                })
            });
            if (redirectToLoginIfUnauthorized(response)) {
                return;
            }
            const data = await response.json();

            if (response.ok) {
                tradeForm.reset();
                resetItemPickerField("offer");
                resetItemPickerField("want");
                loadTradePosts();
            } else {
                alert(data.error);
            }
        } catch (error) {
            alert("張貼交易失敗，請稍後再試");
        }
    });
});
