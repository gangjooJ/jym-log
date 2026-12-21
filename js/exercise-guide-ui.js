(() => {
  "use strict";
  const { guides } = window.JYMLog.exerciseGuides;
  const dialog = document.getElementById("exerciseGuideDialog");
  const close = document.getElementById("closeExerciseGuide");
  const status = document.getElementById("exerciseGuideStatus");
  let frame;
  let opener;
  function open(button) {
    const guide = guides.find((g) => g.id === button.dataset.guideId);
    if (!guide || dialog.open || frame) return;
    opener = button;
    document.getElementById("exerciseGuideTitle").textContent = guide.name + " · 3D 시범";
    status.textContent = "운동 가이드를 준비하고 있어요.";
    status.hidden = false;
    frame = document.createElement("iframe");
    frame.title = guide.name + " 3D 운동 가이드";
    frame.src = "./labs/anatomy/index.html#" + guide.id;
    frame.addEventListener("load", ({ target }) => {
      if (target !== frame) return;
      const doc = target.contentDocument;
      if (!doc?.getElementById("muscles")?.childElementCount) {
        target.hidden = true;
        status.textContent = "가이드를 열 수 없어요. 연결을 확인한 뒤 다시 시도해 주세요.";
        return;
      }
      status.hidden = true;
      doc.body.classList.toggle("night", document.documentElement.dataset.theme === "dark");
      doc.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          dialog.close();
        }
      });
    });
    dialog.append(frame);
    dialog.showModal();
    close.focus({ preventScroll: true });
  }
  document.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-guide-id]");
    if (button) open(button);
  });
  close.onclick = () => dialog.close();
  dialog.addEventListener("close", () => {
    frame?.remove();
    frame = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
})();
