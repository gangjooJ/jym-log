window.JYMLog = window.JYMLog || {};

window.JYMLog.dialog = (() => {
  "use strict";

  const LAYER_ID = "app-dialog";

  function validatePromptValue(value, options = {}) {
    const raw = typeof value === "string" ? value : String(value ?? "");

    if (typeof options.validate === "function") {
      const result = options.validate(raw);
      return typeof result === "string" ? result : "";
    }

    if (options.required === true && !raw.trim()) {
      return options.requiredMessage || "값을 입력해 주세요.";
    }

    return "";
  }

  let initialized = false;
  let modal = null;
  let titleEl = null;
  let descriptionEl = null;
  let fieldEl = null;
  let inputLabelEl = null;
  let inputEl = null;
  let errorEl = null;
  let actionsEl = null;
  let cancelBtn = null;
  let confirmBtn = null;

  let activeRequest = null;
  const pendingQueue = [];

  function setError(message) {
    if (!errorEl || !inputEl) {
      return;
    }

    const text = String(message || "").trim();
    if (text) {
      errorEl.textContent = text;
      errorEl.hidden = false;
      inputEl.setAttribute("aria-invalid", "true");
    } else {
      errorEl.textContent = "";
      errorEl.hidden = true;
      inputEl.removeAttribute("aria-invalid");
    }
  }

  function finishActive(result) {
    const request = activeRequest;
    activeRequest = null;

    if (!request) {
      return;
    }

    setError("");

    const layerManager = window.JYMLog.layerManager;
    if (layerManager?.isOpen(LAYER_ID)) {
      layerManager.close(LAYER_ID);
    } else if (modal) {
      modal.classList.remove("show");
      modal.setAttribute("aria-hidden", "true");
    }

    request.resolve(result);

    if (pendingQueue.length > 0) {
      const next = pendingQueue.shift();
      window.setTimeout(() => {
        presentRequest(next);
      }, 0);
    }
  }

  function cancelActiveDialog() {
    if (!activeRequest) {
      return;
    }

    if (activeRequest.type === "confirm") {
      finishActive(false);
    } else if (activeRequest.type === "prompt") {
      finishActive(null);
    } else {
      finishActive(undefined);
    }
  }

  function confirmActiveDialog() {
    if (!activeRequest) {
      return;
    }

    if (activeRequest.type === "prompt") {
      const value = inputEl ? inputEl.value : "";
      const errorMessage = validatePromptValue(value, activeRequest.options);

      if (errorMessage) {
        setError(errorMessage);
        inputEl?.focus({ preventScroll: true });
        inputEl?.select?.();
        return;
      }

      finishActive(value);
      return;
    }

    if (activeRequest.type === "confirm") {
      finishActive(true);
      return;
    }

    finishActive(undefined);
  }

  function ensureInitialized() {
    if (initialized) {
      return Boolean(modal && titleEl && descriptionEl && confirmBtn && cancelBtn);
    }

    modal = document.getElementById("appDialogModal");
    if (!modal) {
      return false;
    }

    titleEl = document.getElementById("appDialogTitle");
    descriptionEl = document.getElementById("appDialogDescription");
    fieldEl = document.getElementById("appDialogField");
    inputLabelEl = document.getElementById("appDialogInputLabel");
    inputEl = document.getElementById("appDialogInput");
    errorEl = document.getElementById("appDialogError");
    actionsEl = document.getElementById("appDialogActions");
    cancelBtn = document.getElementById("appDialogCancelBtn");
    confirmBtn = document.getElementById("appDialogConfirmBtn");

    cancelBtn?.addEventListener("click", () => {
      cancelActiveDialog();
    });

    confirmBtn?.addEventListener("click", () => {
      confirmActiveDialog();
    });

    inputEl?.addEventListener("input", () => {
      if (errorEl && !errorEl.hidden) {
        setError("");
      }
    });

    inputEl?.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        confirmActiveDialog();
      }
    });

    window.JYMLog.layerManager?.register({
      id: LAYER_ID,
      element: modal,
      showClass: "show",
      closeOnBackdrop: true,
      allowStack: true,
      initialFocus: () => (activeRequest?.type === "prompt" && inputEl ? inputEl : confirmBtn),
      onRequestClose: () => {
        cancelActiveDialog();
        return false;
      }
    });

    initialized = true;
    return Boolean(titleEl && descriptionEl && confirmBtn && cancelBtn);
  }

  function presentRequest(request) {
    if (!ensureInitialized()) {
      console.warn("[JYM Log] 공통 앱 다이얼로그를 표시할 수 없습니다.");
      request.resolve(
        request.type === "confirm" ? false : request.type === "prompt" ? null : undefined
      );
      return;
    }

    if (activeRequest) {
      pendingQueue.push(request);
      return;
    }

    activeRequest = request;
    const { type, options } = request;

    const defaultTitle =
      type === "confirm" ? "확인" : type === "prompt" ? "입력" : "알림";
    const defaultConfirmLabel =
      type === "alert" ? "확인" : options.tone === "danger" ? "삭제" : "확인";

    titleEl.textContent = String(options.title || defaultTitle);
    descriptionEl.textContent = String(options.description || "");
    descriptionEl.hidden = !descriptionEl.textContent;

    const isPrompt = type === "prompt";
    if (fieldEl) {
      fieldEl.hidden = !isPrompt;
    }

    if (isPrompt && inputEl) {
      const labelText = String(options.inputLabel || "").trim();
      if (inputLabelEl) {
        inputLabelEl.textContent = labelText;
        inputLabelEl.hidden = !labelText;
      }

      inputEl.value = String(options.defaultValue ?? "");
      inputEl.placeholder = String(options.placeholder || "");

      if (Number.isFinite(Number(options.maxLength)) && Number(options.maxLength) > 0) {
        inputEl.maxLength = Number(options.maxLength);
      } else {
        inputEl.removeAttribute("maxlength");
      }
    }

    setError("");

    const isAlert = type === "alert";
    cancelBtn.hidden = isAlert;
    cancelBtn.textContent = String(options.cancelLabel || "취소");
    actionsEl?.classList.toggle("is-single", isAlert);

    confirmBtn.textContent = String(options.confirmLabel || defaultConfirmLabel);
    if (options.tone === "danger") {
      confirmBtn.dataset.tone = "danger";
    } else {
      confirmBtn.removeAttribute("data-tone");
    }

    const layerManager = window.JYMLog.layerManager;
    const opened = layerManager ? layerManager.open(LAYER_ID) : false;

    if (!opened) {
      activeRequest = null;
      if (layerManager) {
        request.resolve(
          type === "confirm" ? false : type === "prompt" ? null : undefined
        );
        return;
      }

      activeRequest = request;
      modal.classList.add("show");
      modal.setAttribute("aria-hidden", "false");
    }

    if (isPrompt && inputEl) {
      window.requestAnimationFrame(() => {
        if (activeRequest === request) {
          inputEl.focus({ preventScroll: true });
          inputEl.select?.();
        }
      });
    }
  }

  function openDialog(type, options) {
    const normalizedOptions =
      typeof options === "string" ? { description: options } : options || {};

    return new Promise((resolve) => {
      presentRequest({ type, options: normalizedOptions, resolve });
    });
  }

  function confirm(options) {
    return openDialog("confirm", options);
  }

  function prompt(options) {
    return openDialog("prompt", options);
  }

  function alert(options) {
    return openDialog("alert", options);
  }

  return Object.freeze({
    confirm,
    prompt,
    alert,
    validatePromptValue
  });
})();
