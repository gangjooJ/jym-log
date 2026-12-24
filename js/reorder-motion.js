(() => {
  "use strict";

  window.JYMLog = window.JYMLog || {};

  const DEFAULT_DURATION = 220;
  const DEFAULT_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
  const AUTO_SCROLL_EDGE = 64;
  const AUTO_SCROLL_MAX_SPEED = 11;
  const CANCEL_MOVE_PX = 8;

  const activeFlipCleanup = new WeakMap();
  const activeHighlightTimers = new WeakMap();
  let currentDrag = null;

  function prefersReducedMotion() {
    return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  }

  function defaultGetKey(el, index) {
    return (
      el?.dataset?.reorderKey ||
      el?.dataset?.setId ||
      el?.dataset?.entryId ||
      el?.dataset?.routineIndex ||
      String(index)
    );
  }

  function getItems(container, itemSelector) {
    if (!container || !itemSelector) return [];
    return [...container.querySelectorAll(itemSelector)].filter(
      (el) => el.isConnected && !el.classList.contains("is-reorder-source-hidden")
    );
  }

  function clearElementFlip(el) {
    const prev = activeFlipCleanup.get(el);
    if (prev) {
      prev();
      activeFlipCleanup.delete(el);
    }
  }

  function applyHighlight(el, duration) {
    if (!el || prefersReducedMotion()) return;
    const prevTimer = activeHighlightTimers.get(el);
    if (prevTimer) {
      window.clearTimeout(prevTimer);
    }
    el.classList.add("is-reorder-moved");
    const timer = window.setTimeout(() => {
      el.classList.remove("is-reorder-moved");
      activeHighlightTimers.delete(el);
    }, Math.max(260, duration + 180));
    activeHighlightTimers.set(el, timer);
  }

  function capture(container, options = {}) {
    const snapshot = new Map();
    if (!container || prefersReducedMotion()) return snapshot;
    const itemSelector = options.itemSelector || "[data-reorder-key]";
    const getKey = typeof options.getKey === "function" ? options.getKey : defaultGetKey;
    const items = getItems(container, itemSelector);
    items.forEach((el, index) => {
      const key = getKey(el, index);
      if (key != null && key !== "") {
        snapshot.set(String(key), el.getBoundingClientRect());
      }
    });
    return snapshot;
  }

  function playFlip(container, snapshot, options = {}) {
    if (!container || prefersReducedMotion()) return;
    const itemSelector = options.itemSelector || "[data-reorder-key]";
    const getKey = typeof options.getKey === "function" ? options.getKey : defaultGetKey;
    const duration = Number.isFinite(Number(options.duration)) ? Number(options.duration) : DEFAULT_DURATION;
    const easing = options.easing || DEFAULT_EASING;
    const movedKey = options.movedKey != null ? String(options.movedKey) : null;
    const overrideRects = options.overrideRects instanceof Map ? options.overrideRects : null;

    const items = getItems(container, itemSelector);
    const animations = [];

    items.forEach((el, index) => {
      const key = String(getKey(el, index));
      const prevRect = overrideRects?.get(key) || snapshot?.get(key);
      if (!prevRect) return;

      clearElementFlip(el);
      const nextRect = el.getBoundingClientRect();
      const dx = prevRect.left - nextRect.left;
      const dy = prevRect.top - nextRect.top;

      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) {
        if (movedKey && key === movedKey) {
          applyHighlight(el, duration);
        }
        return;
      }

      el.style.willChange = "transform";
      el.style.transition = "none";
      el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      animations.push({ el, key });
    });

    if (animations.length === 0) {
      if (movedKey) {
        const hit = items.find((el, index) => String(getKey(el, index)) === movedKey);
        if (hit) applyHighlight(hit, duration);
      }
      return;
    }

    // Force layout flush so the inverted transform commits before transitioning to 0
    void container.offsetHeight;

    animations.forEach(({ el, key }) => {
      if (movedKey && key === movedKey) {
        applyHighlight(el, duration);
      }

      let finished = false;
      let timerId = null;

      const cleanup = () => {
        if (finished) return;
        finished = true;
        if (timerId !== null) {
          window.clearTimeout(timerId);
          timerId = null;
        }
        el.removeEventListener("transitionend", onEnd);
        el.style.transform = "";
        el.style.transition = "";
        el.style.willChange = "";
        if (activeFlipCleanup.get(el) === cleanup) {
          activeFlipCleanup.delete(el);
        }
      };

      const onEnd = (event) => {
        if (event.target === el && event.propertyName === "transform") {
          cleanup();
        }
      };

      activeFlipCleanup.set(el, cleanup);
      el.addEventListener("transitionend", onEnd);
      el.style.transition = `transform ${duration}ms ${easing}`;
      el.style.transform = "translate3d(0, 0, 0)";
      timerId = window.setTimeout(cleanup, duration + 90);
    });
  }

  function syncCloneFormValues(source, clone) {
    const srcControls = source.querySelectorAll("input, select, textarea");
    const cloneControls = clone.querySelectorAll("input, select, textarea");
    srcControls.forEach((ctrl, idx) => {
      const target = cloneControls[idx];
      if (!target) return;
      if (ctrl instanceof HTMLInputElement && (ctrl.type === "checkbox" || ctrl.type === "radio")) {
        target.checked = ctrl.checked;
      } else {
        target.value = ctrl.value;
      }
    });
  }

  function setGlobalDragLock(locked) {
    document.documentElement?.classList.toggle("is-reordering-active", locked);
    document.body?.classList.toggle("is-reordering-active", locked);
    document.documentElement?.classList.toggle("is-set-reordering", locked);
    document.body?.classList.toggle("is-set-reordering", locked);
    if (!locked) {
      document.body?.classList.remove("routine-drag-active");
    }
  }

  function isDragging() {
    return Boolean(currentDrag && currentDrag.active);
  }

  function resolveScrollContainer(option, fallback) {
    if (typeof option === "function") {
      return option() || null;
    }
    if (option instanceof Element) {
      return option;
    }
    return fallback || null;
  }

  function attachDrag(container, options = {}) {
    if (!container) return () => {};
    const itemSelector = options.itemSelector || "[data-reorder-key]";
    const handleSelector = options.handleSelector || "[data-reorder-handle]";
    const getKey = typeof options.getKey === "function" ? options.getKey : defaultGetKey;
    const canDrag = typeof options.canDrag === "function" ? options.canDrag : () => true;
    const longPressMs = Number(options.longPressMs) > 0 ? Number(options.longPressMs) : 0;
    const ignoreSelector =
      options.ignoreSelector ||
      "input, select, textarea, button, a, label, .numeric-scrubber";
    const onCommit = typeof options.onCommit === "function" ? options.onCommit : () => {};

    let state = null;

    function stopAutoScroll() {
      if (state && state.autoScrollRaf !== null) {
        window.cancelAnimationFrame(state.autoScrollRaf);
        state.autoScrollRaf = null;
      }
    }

    function teardown(restoreDom = true) {
      if (!state) return;
      const s = state;
      state = null;
      if (currentDrag === s) {
        currentDrag = null;
      }
      if (s.longPressTimer !== null) {
        window.clearTimeout(s.longPressTimer);
        s.longPressTimer = null;
      }
      if (s.autoScrollRaf !== null) {
        window.cancelAnimationFrame(s.autoScrollRaf);
        s.autoScrollRaf = null;
      }
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("touchmove", onActiveTouchMove);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("visibilitychange", onVisibilityChange);

      if (s.active) {
        setGlobalDragLock(false);
        s.container.classList.remove("is-reordering-list");
        if (s.floating?.isConnected) {
          s.floating.remove();
        }
        if (s.placeholder?.isConnected) {
          s.placeholder.remove();
        }
        if (restoreDom && s.sourceItem?.isConnected) {
          s.sourceItem.classList.remove("is-reorder-source-hidden");
        }
        s.sourceItem = null;
        s.floating = null;
        s.placeholder = null;
      }
    }

    function getCurrentIndex() {
      if (!state || !state.placeholder?.isConnected) return state?.fromIndex ?? -1;
      const children = [...state.container.querySelectorAll(`${itemSelector}, [data-reorder-placeholder="true"]`)].filter(
        (el) => !el.classList.contains("is-reorder-source-hidden")
      );
      return children.indexOf(state.placeholder);
    }

    function updatePosition(clientX, clientY) {
      if (!state || !state.active || !state.floating || !state.placeholder) return;
      state.lastClientX = clientX;
      state.lastClientY = clientY;

      const rawDx = clientX - state.startX;
      const dx = Math.max(-18, Math.min(18, rawDx * 0.25));
      const dy = clientY - state.startY;
      state.floating.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.02)`;

      const floatRect = state.floating.getBoundingClientRect();
      const floatMidY = floatRect.top + floatRect.height / 2;

      const siblings = getItems(state.container, itemSelector).filter((el) => el !== state.sourceItem);
      if (siblings.length === 0) return;

      let insertBeforeEl = null;
      for (const sibling of siblings) {
        const sRect = sibling.getBoundingClientRect();
        const sMidY = sRect.top + sRect.height / 2;
        if (floatMidY < sMidY) {
          insertBeforeEl = sibling;
          break;
        }
      }

      const currentNext = state.placeholder.nextElementSibling;
      const unchanged =
        insertBeforeEl === null
          ? siblings[siblings.length - 1].compareDocumentPosition(state.placeholder) &
              Node.DOCUMENT_POSITION_FOLLOWING
          : currentNext === insertBeforeEl;

      if (unchanged) return;

      const flipSnap = capture(state.container, { itemSelector, getKey });
      if (insertBeforeEl) {
        state.container.insertBefore(state.placeholder, insertBeforeEl);
      } else {
        const lastSibling = siblings[siblings.length - 1];
        lastSibling.after(state.placeholder);
      }
      playFlip(state.container, flipSnap, {
        itemSelector,
        getKey,
        duration: 210
      });
    }

    function stepAutoScroll() {
      if (!state || !state.active) return;
      const scroller = state.scrollContainer;
      let delta = 0;

      if (scroller && scroller !== document.body && scroller !== document.documentElement) {
        const r = scroller.getBoundingClientRect();
        const distTop = state.lastClientY - r.top;
        const distBottom = r.bottom - state.lastClientY;
        if (distTop < AUTO_SCROLL_EDGE) {
          const factor = 1 - Math.max(0, distTop) / AUTO_SCROLL_EDGE;
          delta = -Math.ceil(factor * AUTO_SCROLL_MAX_SPEED);
        } else if (distBottom < AUTO_SCROLL_EDGE) {
          const factor = 1 - Math.max(0, distBottom) / AUTO_SCROLL_EDGE;
          delta = Math.ceil(factor * AUTO_SCROLL_MAX_SPEED);
        }
        if (delta !== 0) {
          const before = scroller.scrollTop;
          scroller.scrollTop += delta;
          if (scroller.scrollTop !== before) {
            updatePosition(state.lastClientX, state.lastClientY);
          }
        }
      } else {
        const vh = window.innerHeight || 800;
        if (state.lastClientY < AUTO_SCROLL_EDGE) {
          const factor = 1 - Math.max(0, state.lastClientY) / AUTO_SCROLL_EDGE;
          delta = -Math.ceil(factor * AUTO_SCROLL_MAX_SPEED);
        } else if (state.lastClientY > vh - AUTO_SCROLL_EDGE) {
          const factor = 1 - Math.max(0, vh - state.lastClientY) / AUTO_SCROLL_EDGE;
          delta = Math.ceil(factor * AUTO_SCROLL_MAX_SPEED);
        }
        if (delta !== 0) {
          const before = window.scrollY;
          window.scrollBy(0, delta);
          if (window.scrollY !== before) {
            updatePosition(state.lastClientX, state.lastClientY);
          }
        }
      }

      state.autoScrollRaf = window.requestAnimationFrame(stepAutoScroll);
    }

    function activateDrag() {
      if (!state || state.active) return;
      const items = getItems(container, itemSelector);
      const fromIndex = items.indexOf(state.sourceItem);
      if (fromIndex < 0 || items.length <= 1) {
        teardown(true);
        return;
      }

      state.active = true;
      state.fromIndex = fromIndex;
      state.key = String(getKey(state.sourceItem, fromIndex));
      state.scrollContainer = resolveScrollContainer(options.scrollContainer, null);

      // Flush any in-flight FLIP transform on items before measuring drag start geometry
      items.forEach((el) => clearElementFlip(el));

      const rect = state.sourceItem.getBoundingClientRect();
      const computed = window.getComputedStyle(state.sourceItem);

      const clone = state.sourceItem.cloneNode(true);
      syncCloneFormValues(state.sourceItem, clone);
      clone.classList.add("reorder-floating-card");
      clone.setAttribute("data-reorder-floating", "true");
      clone.setAttribute("aria-hidden", "true");
      clone.style.left = `${rect.left}px`;
      clone.style.top = `${rect.top}px`;
      clone.style.width = `${rect.width}px`;
      clone.style.height = `${rect.height}px`;
      clone.style.transform = "translate3d(0, 0, 0) scale(1.02)";
      document.body.appendChild(clone);

      const placeholder = document.createElement("div");
      placeholder.className = "reorder-placeholder";
      placeholder.setAttribute("data-reorder-placeholder", "true");
      placeholder.setAttribute("aria-hidden", "true");
      placeholder.style.height = `${rect.height}px`;
      if (computed.borderRadius && computed.borderRadius !== "0px") {
        placeholder.style.borderRadius = computed.borderRadius;
      }

      state.floating = clone;
      state.placeholder = placeholder;

      state.sourceItem.after(placeholder);
      state.sourceItem.classList.add("is-reorder-source-hidden");

      setGlobalDragLock(true);
      container.classList.add("is-reordering-list");

      window.addEventListener("touchmove", onActiveTouchMove, { passive: false });
      window.addEventListener("keydown", onKeyDown, true);
      window.addEventListener("blur", onWindowBlur);
      document.addEventListener("visibilitychange", onVisibilityChange);

      try {
        navigator.vibrate?.(18);
      } catch {
        // Ignore unsupported vibration API
      }

      state.autoScrollRaf = window.requestAnimationFrame(stepAutoScroll);
    }

    function onActiveTouchMove(event) {
      if (state?.active) {
        event.preventDefault();
      }
    }

    function onKeyDown(event) {
      if (event.key === "Escape" && state?.active) {
        event.preventDefault();
        event.stopImmediatePropagation();
        teardown(true);
      }
    }

    function onWindowBlur() {
      teardown(true);
    }

    function onVisibilityChange() {
      if (document.hidden) {
        teardown(true);
      }
    }

    function onPointerMove(event) {
      if (!state || event.pointerId !== state.pointerId) return;
      if (!state.active) {
        const dist = Math.hypot(event.clientX - state.startX, event.clientY - state.startY);
        if (dist > CANCEL_MOVE_PX) {
          teardown(true);
        }
        return;
      }
      event.preventDefault();
      updatePosition(event.clientX, event.clientY);
    }

    function commitDrop() {
      if (!state) return;
      if (!state.active) {
        teardown(true);
        return;
      }
      const fromIndex = state.fromIndex;
      const toIndex = getCurrentIndex();
      const key = state.key;
      const dropRect = state.floating?.getBoundingClientRect() || null;

      stopAutoScroll();
      teardown(true);

      if (toIndex >= 0 && toIndex !== fromIndex) {
        onCommit({ fromIndex, toIndex, key, dropRect });
      }
    }

    function onPointerUp(event) {
      if (!state || event.pointerId !== state.pointerId) return;
      commitDrop();
    }

    function onPointerCancel(event) {
      if (!state || event.pointerId !== state.pointerId) return;
      teardown(true);
    }

    function onPointerDown(event) {
      if (currentDrag) return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (!canDrag()) return;
      if (!(event.target instanceof Element)) return;

      const handle = event.target.closest(handleSelector);
      const isHandle = Boolean(handle && container.contains(handle));

      if (!isHandle) {
        if (!longPressMs) return;
        if (event.target.closest(ignoreSelector)) return;
      }

      const item = event.target.closest(itemSelector);
      if (!item || !container.contains(item)) return;

      const items = getItems(container, itemSelector);
      if (items.length <= 1) return;

      if (isHandle) {
        event.preventDefault();
      }

      state = {
        container,
        sourceItem: item,
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        lastClientX: event.clientX,
        lastClientY: event.clientY,
        fromIndex: items.indexOf(item),
        key: "",
        active: false,
        floating: null,
        placeholder: null,
        longPressTimer: null,
        autoScrollRaf: null,
        scrollContainer: null
      };
      currentDrag = state;

      window.addEventListener("pointermove", onPointerMove, { passive: false });
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerCancel);

      if (isHandle) {
        activateDrag();
      } else {
        state.longPressTimer = window.setTimeout(() => {
          if (state && !state.active) {
            state.longPressTimer = null;
            activateDrag();
          }
        }, longPressMs);
      }
    }

    function onContextMenu(event) {
      if (state) {
        event.preventDefault();
      }
    }

    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("contextmenu", onContextMenu);

    return () => {
      teardown(true);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("contextmenu", onContextMenu);
    };
  }

  window.JYMLog.reorderMotion = Object.freeze({
    prefersReducedMotion,
    capture,
    playFlip,
    attachDrag,
    isDragging
  });
})();
