(() => {
  "use strict";

  window.JYMLog = window.JYMLog || {};

  const instances = new WeakMap();
  const VALUE_DESCRIPTOR = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
  let popover = null;
  let activeInstance = null;
  let activeOptionIndex = -1;
  let globalListenersReady = false;
  let bodyObserver = null;

  function ensurePopover() {
    if (popover && popover.isConnected) return popover;
    popover = document.createElement("div");
    popover.id = "customSelectPopover";
    popover.className = "custom-select-popover";
    popover.setAttribute("role", "listbox");
    popover.hidden = true;
    document.body.appendChild(popover);
    return popover;
  }

  function getOptionText(select) {
    const selected = select.selectedOptions?.[0] || select.options[select.selectedIndex] || select.options[0];
    return selected ? selected.textContent.trim() : "";
  }

  function positionPopover() {
    if (!activeInstance || !popover || popover.hidden) return;
    const triggerRect = activeInstance.trigger.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    const vh = window.innerHeight || document.documentElement.clientHeight || 800;
    const pad = 12;
    const gap = 6;

    const minWidth = Math.min(Math.max(triggerRect.width, 140), vw - pad * 2);
    popover.style.minWidth = `${Math.round(minWidth)}px`;
    popover.style.maxWidth = `${Math.max(140, vw - pad * 2)}px`;

    const spaceBelow = vh - triggerRect.bottom - pad - gap;
    const spaceAbove = triggerRect.top - pad - gap;
    const openAbove = spaceBelow < 200 && spaceAbove > spaceBelow;

    const availableHeight = Math.max(120, Math.min(260, openAbove ? spaceAbove : spaceBelow));
    popover.style.maxHeight = `${Math.round(availableHeight)}px`;
    popover.classList.toggle("is-above", openAbove);

    // Measure actual popover dimensions after setting constraints
    const popRect = popover.getBoundingClientRect();
    let left = triggerRect.left;
    if (left + popRect.width > vw - pad) {
      left = vw - pad - popRect.width;
    }
    if (left < pad) {
      left = pad;
    }
    popover.style.left = `${Math.round(left)}px`;

    if (openAbove) {
      const top = Math.max(pad, triggerRect.top - gap - popRect.height);
      popover.style.top = `${Math.round(top)}px`;
    } else {
      const top = Math.min(vh - pad - popRect.height, triggerRect.bottom + gap);
      popover.style.top = `${Math.max(pad, Math.round(top))}px`;
    }
  }

  function updateActiveOption(nextIndex) {
    if (!popover) return;
    const items = [...popover.querySelectorAll(".custom-select-option:not(:disabled)")];
    if (items.length === 0) {
      activeOptionIndex = -1;
      return;
    }
    const wrapped = ((nextIndex % items.length) + items.length) % items.length;
    activeOptionIndex = wrapped;
    items.forEach((el, idx) => {
      const isActive = idx === wrapped;
      el.classList.toggle("is-active", isActive);
      if (isActive) {
        el.scrollIntoView?.({ block: "nearest" });
      }
    });
  }

  function closePopover(restoreFocus = false) {
    if (!popover || popover.hidden) return;
    const prev = activeInstance;
    activeInstance = null;
    activeOptionIndex = -1;
    popover.hidden = true;
    popover.classList.remove("is-above");
    popover.replaceChildren();
    if (prev) {
      prev.trigger.setAttribute("aria-expanded", "false");
      if (restoreFocus && prev.trigger.isConnected && !prev.trigger.disabled) {
        prev.trigger.focus({ preventScroll: true });
      }
    }
  }

  function selectOptionValue(instance, value) {
    const { select } = instance;
    const changed = select.value !== value;
    if (VALUE_DESCRIPTOR?.set) {
      VALUE_DESCRIPTOR.set.call(select, value);
    } else {
      select.value = value;
    }
    instance.sync();
    closePopover(true);
    if (changed) {
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  function openPopover(instance) {
    if (instance.select.disabled) return;
    if (activeInstance === instance && popover && !popover.hidden) {
      closePopover(true);
      return;
    }
    closePopover(false);
    const pop = ensurePopover();
    activeInstance = instance;
    instance.trigger.setAttribute("aria-expanded", "true");

    const options = [...instance.select.options];
    pop.replaceChildren();

    let selectedEnabledIdx = 0;
    let enabledCounter = 0;

    options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "custom-select-option";
      btn.setAttribute("role", "option");
      btn.dataset.value = opt.value;
      btn.disabled = opt.disabled;

      const isSelected = opt.value === instance.select.value;
      btn.setAttribute("aria-selected", String(isSelected));
      if (isSelected) {
        btn.classList.add("is-selected");
        if (!opt.disabled) {
          selectedEnabledIdx = enabledCounter;
        }
      }
      if (!opt.disabled) {
        enabledCounter += 1;
      }

      const labelSpan = document.createElement("span");
      labelSpan.className = "custom-select-option-label";
      labelSpan.textContent = opt.textContent.trim();
      btn.appendChild(labelSpan);

      if (isSelected) {
        const check = document.createElement("span");
        check.className = "custom-select-check";
        check.setAttribute("aria-hidden", "true");
        check.textContent = "✓";
        btn.appendChild(check);
      }

      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        if (opt.disabled) return;
        selectOptionValue(instance, opt.value);
      });

      pop.appendChild(btn);
    });

    const ariaLabel =
      instance.select.getAttribute("aria-label") ||
      instance.select.labels?.[0]?.textContent?.trim() ||
      "옵션 선택";
    pop.setAttribute("aria-label", ariaLabel);
    pop.hidden = false;
    positionPopover();
    updateActiveOption(selectedEnabledIdx);

    const selectedEl = pop.querySelector(".custom-select-option.is-selected");
    selectedEl?.scrollIntoView?.({ block: "nearest" });
  }

  function initGlobalListeners() {
    if (globalListenersReady) return;
    globalListenersReady = true;

    document.addEventListener(
      "pointerdown",
      (event) => {
        if (!activeInstance || !popover || popover.hidden) return;
        const target = event.target;
        if (popover.contains(target) || activeInstance.trigger.contains(target)) {
          return;
        }
        closePopover(false);
      },
      true
    );

    window.addEventListener(
      "keydown",
      (event) => {
        if (!activeInstance || !popover || popover.hidden) return;
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopImmediatePropagation();
          closePopover(true);
          return;
        }
        const items = [...popover.querySelectorAll(".custom-select-option:not(:disabled)")];
        if (event.key === "ArrowDown") {
          event.preventDefault();
          event.stopImmediatePropagation();
          updateActiveOption(activeOptionIndex + 1);
        } else if (event.key === "ArrowUp") {
          event.preventDefault();
          event.stopImmediatePropagation();
          updateActiveOption(activeOptionIndex - 1);
        } else if (event.key === "Enter" || event.key === " ") {
          if (items[activeOptionIndex]) {
            event.preventDefault();
            event.stopImmediatePropagation();
            selectOptionValue(activeInstance, items[activeOptionIndex].dataset.value);
          }
        } else if (event.key === "Tab") {
          closePopover(false);
        }
      },
      true
    );

    window.addEventListener("resize", () => {
      if (activeInstance) positionPopover();
    });

    window.addEventListener(
      "scroll",
      (event) => {
        if (!activeInstance || !popover || popover.hidden) return;
        if (event.target === popover || popover.contains(event.target)) return;
        positionPopover();
      },
      true
    );

    window.addEventListener("jym-log:layer-close", () => closePopover(false));
  }

  function enhance(select) {
    if (!(select instanceof HTMLSelectElement)) return null;
    if (select.dataset.nativeSelect === "true") return null;
    if (select.multiple || select.size > 1) return null;
    if (instances.has(select)) {
      const existing = instances.get(select);
      existing.sync();
      return existing;
    }

    initGlobalListeners();

    const wrapper = document.createElement("div");
    wrapper.className = "custom-select-wrap";
    if (select.id) {
      wrapper.dataset.selectFor = select.id;
    }

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "custom-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");

    const labelSpan = document.createElement("span");
    labelSpan.className = "custom-select-label";

    const chevron = document.createElement("span");
    chevron.className = "custom-select-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "▾";

    trigger.append(labelSpan, chevron);

    if (select.parentNode) {
      select.parentNode.insertBefore(wrapper, select);
    }
    wrapper.append(trigger, select);

    select.classList.add("custom-select-native");
    select.setAttribute("tabindex", "-1");
    select.dataset.customSelectReady = "true";

    const sync = () => {
      const text = getOptionText(select);
      labelSpan.textContent = text || "선택";
      const isDisabled = Boolean(select.disabled);
      trigger.disabled = isDisabled;
      trigger.hidden = Boolean(select.hidden);
      wrapper.hidden = Boolean(select.hidden);

      const accessibleName =
        select.getAttribute("aria-label") ||
        select.labels?.[0]?.textContent?.trim() ||
        "";
      if (accessibleName) {
        trigger.setAttribute("aria-label", `${accessibleName}: ${text || "선택"}`);
      }

      if (activeInstance === instance && popover && !popover.hidden) {
        if (isDisabled) {
          closePopover(false);
        }
      }
    };

    const instance = { select, wrapper, trigger, sync };
    instances.set(select, instance);

    // Intercept programmatic select.value = ... assignments
    if (VALUE_DESCRIPTOR?.get && VALUE_DESCRIPTOR?.set) {
      try {
        Object.defineProperty(select, "value", {
          configurable: true,
          enumerable: true,
          get() {
            return VALUE_DESCRIPTOR.get.call(this);
          },
          set(val) {
            VALUE_DESCRIPTOR.set.call(this, val);
            sync();
          }
        });
      } catch {
        // Fallback: rely on change/mutation listeners
      }
    }

    // Intercept programmatic select.disabled = ... assignments
    const disabledDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "disabled");
    if (disabledDesc?.get && disabledDesc?.set) {
      try {
        Object.defineProperty(select, "disabled", {
          configurable: true,
          enumerable: true,
          get() {
            return disabledDesc.get.call(this);
          },
          set(val) {
            disabledDesc.set.call(this, val);
            sync();
          }
        });
      } catch {
        // Ignore
      }
    }

    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openPopover(instance);
    });

    trigger.addEventListener("keydown", (event) => {
      if (select.disabled) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openPopover(instance);
      }
    });

    select.addEventListener("change", sync);
    select.addEventListener("input", sync);

    const observer = new MutationObserver(() => {
      sync();
    });
    observer.observe(select, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["disabled", "selected", "hidden", "aria-label"]
    });

    sync();
    return instance;
  }

  function enhanceAll(root = document) {
    if (!root?.querySelectorAll) return 0;
    const selects = [...root.querySelectorAll("select")];
    selects.forEach(enhance);
    return selects.length;
  }

  function syncAll(root = document) {
    if (!root?.querySelectorAll) return 0;
    const selects = [...root.querySelectorAll("select")];
    selects.forEach((select) => (instances.get(select) || enhance(select))?.sync());
    return selects.length;
  }

  function startObserver() {
    if (bodyObserver || !document.body) return;
    bodyObserver = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.tagName === "SELECT") {
            enhance(node);
          } else if (node.querySelectorAll) {
            node.querySelectorAll("select").forEach(enhance);
          }
        }
      }
    });
    bodyObserver.observe(document.body, { childList: true, subtree: true });
  }

  function initialize() {
    enhanceAll(document);
    startObserver();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initialize, { once: true });
  } else {
    initialize();
  }

  window.JYMLog.customSelect = Object.freeze({
    enhance,
    enhanceAll,
    syncAll,
    close: () => closePopover(false)
  });
})();
