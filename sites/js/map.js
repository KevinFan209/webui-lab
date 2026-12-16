document.addEventListener("DOMContentLoaded", function () {
    const mapFrame = document.getElementById("map-frame");
    const params = new URLSearchParams(window.location.search);
    const world = params.get("world");
    const x = parseFloat(params.get("x"));
    const y = parseFloat(params.get("y"));
    const z = parseFloat(params.get("z"));

    const isValidWorld = world && /^[A-Za-z0-9_]+$/.test(world);
    const hasValidPosition = Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z);

    if (isValidWorld && hasValidPosition) {
        mapFrame.src =
            `/map/#${world}:${Math.round(x)}:${Math.round(y)}:${Math.round(z)}:100:0:0:0:0:perspective`;
    }
});
