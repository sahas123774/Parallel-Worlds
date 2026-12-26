const root = document.documentElement,
  choir = !!document.getElementById("world");
const bar = document.createElement("div");
bar.id = "views";
bar.innerHTML =
  '<button type="button" id="cameraMode"></button><button type="button" id="expand"></button>';
document.body.append(bar);
const [cam, full] = bar.children;
const key = choir ? "pwChoirCamera" : "pwAdventureCamera";
let third = (localStorage.getItem(key) || (choir ? "back" : "eyes")) === "back";
function refresh() {
  root.dataset.camera = third ? "back" : "eyes";
  cam.textContent = "C · " + (third ? "Third person" : "First person");
  cam.title = third ? "Switch to first person" : "Switch to third person";
  full.textContent = document.fullscreenElement
    ? "G · Exit fullscreen"
    : "G · Fullscreen";
}
cam.onclick = () => {
  third = !third;
  localStorage.setItem(key, third ? "back" : "eyes");
  refresh();
  cam.blur();
};
full.onclick = async () => {
  full.blur();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await root.requestFullscreen();
  } catch {
    full.textContent = "Use F11 for fullscreen";
  }
};
document.addEventListener("fullscreenchange", refresh);
window.addEventListener(
  "keydown",
  (e) => {
    if (
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      e.target.matches?.("input,textarea,select,[contenteditable]")
    )
      return;
    if (e.code === "KeyG" || e.code === "KeyC") {
      e.stopImmediatePropagation();
      e.preventDefault();
      (e.code === "KeyG" ? full : cam).click();
    }
  },
  true,
);
refresh();
