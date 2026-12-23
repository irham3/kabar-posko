// Picks the demo role before the first paint: a family sees the public board, a volunteer
// also gets the desk. Without this script both show. It is a view, not access control.
document.documentElement.dataset.view = new URLSearchParams(location.search).get("view") === "volunteer" ? "volunteer" : "family";
