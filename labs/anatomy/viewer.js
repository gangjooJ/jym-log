(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  // Gear swaps reuse one scene, one movement profile and the current camera.
  const profiles = {
    "biceps-curl": [
      "Biceps curl",
      ["biceps"],
      ["brachialis", "forearm"],
      [84, 0, 232, 228, 37, 7],
      "팔꿈치를 굽혀 가슴 쪽으로 당깁니다.",
      "상체를 고정하고 팔을 천천히 폅니다.",
    ],
    "bench-press": [
      "Bench press",
      ["pec"],
      ["triceps", "delt"],
      [60, -58, 205, 258, 53, 28],
      "팔꿈치를 굽히며 가슴 양옆으로 내립니다.",
      "가슴 위로 밀어 올립니다.",
    ],
    "back-squat": [
      "Back squat",
      ["quads", "glutes"],
      ["spine"],
      [85, 0, 237, 226, 41, 9],
      "무릎과 고관절을 함께 굽혀 앉습니다.",
      "발바닥을 지지하며 무릎과 고관절을 폅니다.",
    ],
    "overhead-press": [
      "Overhead press",
      ["delt"],
      ["triceps", "traps"],
      [115, 0, 310, 222, 33, 5],
      "머리 위로 밀어 올립니다.",
      "어깨 높이까지 천천히 내립니다.",
    ],
    "lat-pulldown": [
      "Lat pulldown",
      ["lat"],
      ["biceps"],
      [95, -38, 243, 152, 151, 9],
      "팔꿈치를 몸 옆으로 내리며 바를 가슴 위쪽으로 당깁니다.",
      "팔을 천천히 펴며 시작 위치로 돌아갑니다.",
    ],
    deadlift: [
      "Deadlift",
      ["glutes", "hams"],
      ["quads", "spine"],
      [85, 0, 237, 226, 133, 9],
      "무릎과 고관절을 펴며 일어섭니다.",
      "엉덩이를 뒤로 보내며 다시 내립니다.",
    ],
    "barbell-row": [
      "Bent-over row",
      ["lat", "traps"],
      ["biceps", "spine"],
      [67, 18, 224, 238, 52, 9],
      "상체 기울기를 유지하며 아랫배 쪽으로 당깁니다.",
      "팔을 펴며 시작 자세로 돌아갑니다.",
    ],
    "romanian-deadlift": [
      "Romanian deadlift",
      ["hams", "glutes"],
      ["spine"],
      [76, 8, 247, 234, 60, 8],
      "무릎을 살짝 굽히고 엉덩이를 뒤로 보냅니다.",
      "고관절을 펴며 처음 자세로 돌아옵니다.",
    ],
    "triceps-pushdown": [
      "Triceps pushdown",
      ["triceps"],
      ["forearm"],
      [91, 0, 219, 143, 57, 8],
      "팔꿈치를 펴며 바를 허벅지 쪽으로 내립니다.",
      "상완의 위치를 유지하며 팔꿈치를 다시 굽힙니다.",
    ],
  };
  const setup = {
    "biceps-curl": "양손에 덤벨을 들고 팔꿈치를 몸 옆에 둡니다.",
    "barbell-curl": "손바닥이 앞을 향하도록 바벨을 잡습니다.",
    "cable-curl": "낮은 도르래를 마주 보고 양손으로 손잡이를 하나씩 잡습니다.",
    "bench-press": "벤치에 누워 가슴 위에서 바벨을 잡습니다.",
    "dumbbell-bench": "벤치에 누워 양손에 덤벨을 하나씩 듭니다.",
    "cable-bench": "두 도르래 사이의 벤치에 누워 양쪽 손잡이를 잡습니다.",
    "back-squat": "바벨을 등 위에 지지하고 양발을 벌립니다.",
    "overhead-press": "바벨을 어깨 앞에 두고 몸통을 고정합니다.",
    "dumbbell-press": "덤벨을 양쪽 어깨 높이에 둡니다.",
    "cable-press": "양쪽 아래에서 올라오는 손잡이를 어깨 높이에 둡니다.",
    "lat-pulldown": "앉아서 양손으로 머리 위의 바를 잡습니다.",
    deadlift: "정강이 앞의 바벨을 양손으로 잡습니다.",
    "dumbbell-deadlift": "양손에 덤벨을 들고 다리 앞쪽에 둡니다.",
    "cable-deadlift": "낮은 도르래를 마주 보고 양쪽 손잡이를 다리 앞에 둡니다.",
    "barbell-row": "바벨을 양손으로 잡고 엉덩이를 뒤로 보냅니다.",
    "dumbbell-row": "덤벨을 하나씩 쥐고 상체를 앞으로 기울입니다.",
    "cable-row": "낮은 도르래의 손잡이를 하나씩 잡고 상체를 기울입니다.",
    "romanian-deadlift": "바벨을 허벅지 앞에 둡니다.",
    "dumbbell-rdl": "양손에 든 덤벨을 허벅지 가까이 둡니다.",
    "cable-rdl": "양쪽 낮은 도르래에서 손잡이를 당겨 허벅지 앞에 둡니다.",
    "triceps-pushdown": "케이블 바를 양손으로 잡고 팔꿈치를 몸 옆에 둡니다.",
  };
  const data = JYMLog.exerciseGuides.guides.map((guide) => {
    const [en, primary, secondary, view, second, third] = profiles[guide.templateId];
    const lower = guide.id === "bench-press" ? "바를 가슴 쪽으로 천천히 내립니다." : second;
    return { ...guide, en, primary, secondary, view, cues: [setup[guide.id], lower, third] };
  });
  const gearButtons = [...document.querySelectorAll(".gear button")];
  const variant = (templateId, equipment) =>
    data.find((g) => g.templateId === templateId && g.equipment === equipment);
  let preferred;
  const names = {
    pec: ["대흉근", "Pectoralis major"],
    delt: ["삼각근", "Deltoid"],
    triceps: ["상완삼두근", "Triceps brachii"],
    biceps: ["상완이두근", "Biceps brachii"],
    brachialis: ["상완근", "Brachialis"],
    forearm: ["전완근군", "Forearm muscles"],
    quads: ["대퇴사두근", "Quadriceps"],
    hams: ["햄스트링", "Hamstrings"],
    glutes: ["대둔근", "Gluteus maximus"],
    gluteMed: ["중둔근", "Gluteus medius"],
    adductors: ["내전근군", "Hip adductors"],
    spine: ["척추기립근", "Erector spinae"],
    lat: ["광배근", "Latissimus dorsi"],
    traps: ["승모근", "Trapezius"],
    calves: ["종아리근", "Calf muscles"],
    abs: ["복직근", "Rectus abdominis"],
    oblique: ["복사근", "Obliques"],
  };
  const icon = (d) => '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>';
  const canvas = $("canvas"),
    time = $("#time"),
    views = [...document.querySelectorAll(".group button")];
  const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let current,
    playing = !reduced,
    highlight = true,
    selected = "",
    phase = 0.25,
    last = 0,
    frame = 0,
    dirty = true;
  let renderer, scene, camera, controls, actor, shadow;
  function updateColors() {
    $("#toggle").textContent = highlight ? "강조 끄기" : "강조 켜기";
    $("#hover").textContent = selected
      ? names[selected].join(" · ") +
        " · " +
        (current.primary.includes(selected)
          ? "주동근"
          : current.secondary.includes(selected)
            ? "협력근"
            : "위치 확인")
      : "드래그로 회전 · 근육을 눌러 확인";
    for (const el of $("#muscles").children) el.setAttribute("aria-pressed", el.dataset.id === selected);
    if (actor) {
      const primary = new THREE.Color(0xe73845),
        secondary = new THREE.Color(0xf18d29),
        detail = new THREE.Color(0x477aff);
      function accent(id) {
        if (!highlight || !id || (selected && id !== selected)) return null;
        return current.primary.includes(id)
          ? primary
          : current.secondary.includes(id)
            ? secondary
            : selected
              ? detail
              : null;
      }
      for (const m of actor.muscles) {
        const { regions, rgb, tones, id, color } = m.userData;
        if (!regions) {
          m.material.color.copy(accent(id) ?? new THREE.Color(color));
          continue;
        }
        const colors = m.geometry.attributes.color;
        colors.array.set(rgb);
        for (let k = 0; k < regions.length; k++) {
          const c = accent(regions[k]);
          if (c) {
            const alpha = m.userData.strength?.[k] ?? 1;
            const brightness = alpha * tones[k],
              rest = 1 - alpha;
            colors.setXYZ(
              k,
              c.r * brightness + rest * rgb[k * 3],
              c.g * brightness + rest * rgb[k * 3 + 1],
              c.b * brightness + rest * rgb[k * 3 + 2],
            );
          }
        }
        for (const [i, neighbors] of m.userData.borders) {
          for (let component = 0; component < 3; component++) {
            const offset = 3 * i + component;
            const sum = neighbors.reduce((value, k) => value + colors.array[3 * k + component], 0);
            colors.array[offset] = 0.39 * colors.array[offset] + 0.1525 * sum;
          }
        }
        colors.needsUpdate = true;
      }
    }
    dirty = true;
  }
  function select(id) {
    selected = id === selected ? "" : id;
    highlight = true;
    updateColors();
  }
  function choose(ex) {
    const sameMotion = current?.templateId === ex.templateId;
    current = ex;
    if (!sameMotion) {
      selected = "";
      phase = 0.25;
    }
    for (const b of gearButtons) {
      b.disabled = !variant(ex.templateId, b.dataset.equipment);
      b.setAttribute("aria-pressed", b.dataset.equipment === ex.equipment);
      b.title = b.disabled ? "이 운동에서 지원하지 않는 장비입니다." : b.textContent + " 시범";
    }
    dirty = true;
    for (const b of $("nav").children)
      b.setAttribute("aria-pressed", b.dataset.template === ex.templateId);
    $("h1").textContent = ex.name;
    $("#english").textContent = ex.en.toUpperCase();
    $("#category").textContent = ex.category + "  ·  " + ex.label;
    $("ol").innerHTML = ex.cues.map((s) => "<li>" + s + "</li>").join("");
    $("#muscles").replaceChildren();
    for (const id of [...ex.primary, ...ex.secondary]) {
      const b = document.createElement("button");
      b.className = "muscle";
      b.dataset.id = id;
      const primary = ex.primary.includes(id);
      b.innerHTML =
        '<i class="dot ' +
        (primary ? "" : "alt") +
        '"></i>' +
        names[id][0] +
        "<span>" +
        names[id][1] +
        "</span>";
      b.setAttribute("aria-label", (primary ? "주동근 " : "협력근 ") + names[id][0]);
      b.onclick = () => {
        select(id);
        if (!camera) return;
        const rear = ["triceps", "glutes", "hams", "spine", "lat", "traps"].includes(id);
        const angle = ex.templateId === "bench-press" ? (id === "triceps" ? 2 : 0) : rear ? 3 : 1;
        view(selected ? angle : 0);
        if (canvas.getBoundingClientRect().top < 0)
          canvas.scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
      };
      $("#muscles").append(b);
    }
    updateColors();
    if (!sameMotion) view(0);
  }
  function view(i) {
    views.forEach((b, k) => b.setAttribute("aria-pressed", i === k));
    if (!camera) return;
    const [y, z, h, w, az, el] = current.view;
    const a = ((i ? [0, 0, 90, 180][i] : az) * Math.PI) / 180,
      e = ((i ? 6 : el) * Math.PI) / 180;
    const span = Math.max(h, (i === 2 ? Math.min(200, w) : w) / camera.aspect);
    const r = span / (2 * Math.tan((camera.fov * Math.PI) / 360));
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.target.set(0, y, z);
    camera.position.set(
      Math.sin(a) * Math.cos(e) * r,
      y + Math.sin(e) * r,
      z + Math.cos(a) * Math.cos(e) * r,
    );
    controls.minDistance = r * 0.38;
    controls.maxDistance = r * 1.8;
    controls.update();
    dirty = true;
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    view(
      Math.max(
        0,
        views.findIndex((b) => b.getAttribute("aria-pressed") === "true"),
      ),
    );
  }
  function play(on) {
    playing = on;
    last = 0;
    $("#play").innerHTML = icon(on ? "M8 5v14M16 5v14" : "M6 4l13 8-13 8Z");
    $("#play").setAttribute("aria-label", on ? "일시정지" : "재생");
    dirty = true;
  }
  function draw(now) {
    if (playing && last) {
      // The slider keeps equal half-cycles while playback allows a slower return.
      const elapsed = phase < 0.5 ? phase * 3400 : 1700 + (phase - 0.5) * 4600;
      const ms = (elapsed + Math.min(now - last, 120) * Number($("#speed").value)) % 4000;
      phase = ms < 1700 ? ms / 3400 : 0.5 + (ms - 1700) / 4600;
    }
    last = now;
    if (playing || dirty) {
      // The hip and knee arcs already slow vertical travel near lockout.
      // Spend a little more of each half-cycle at the loaded end of the lift.
      const u = (1 - Math.cos(phase * 2 * Math.PI)) / 2;
      const bias =
        current.templateId === "back-squat"
          ? 0.26
          : current.templateId === "deadlift" || current.templateId === "romanian-deadlift"
            ? 0.22
            : current.templateId === "bench-press" || current.templateId === "overhead-press"
              ? 0.08
              : 0;
      const t = u - bias * u * (1 - u);
      actor.pose(current, t);
      shadow.position.z =
        current.templateId === "bench-press" ? -49 : current.templateId === "lat-pulldown" ? -24 : 0;
      time.value = Math.round(phase * 1000);
      // Phase follows the working muscles, including the downward pull of a pulldown.
      const text = phase < 0.5 ? "수축" : "이완";
      if ($("#phase").textContent !== text) $("#phase").textContent = text;
      actor.revealSide(camera.getWorldDirection(new THREE.Vector3()));
      renderer.render(scene, camera);
      dirty = false;
    }
    frame = requestAnimationFrame(draw);
  }
  function boot() {
    const T = THREE;
    renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(32, 1, 0.5, 2500);
    controls = new T.OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minPolarAngle = 0.15;
    controls.maxPolarAngle = 1.95;
    // A tap selects a muscle without clearing the selected camera.
    canvas.addEventListener("pointermove", (e) => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) {
        views.forEach((b) => b.setAttribute("aria-pressed", false));
        down = null;
      }
    });
    controls.addEventListener("change", () => (dirty = true));
    scene.add(new T.HemisphereLight(0xffffff, 0xb1a9a4, 1.26));
    for (const [x, y, z, power] of [
      [-4, 5, 4, 1.88],
      [2, 3, -4, 1.63],
      [3, 1, 2, 0.39],
    ]) {
      const light = new T.DirectionalLight(0xffffff, power);
      light.position.set(x, y, z);
      scene.add(light);
    }
    const tile = document.createElement("canvas");
    tile.width = tile.height = 256;
    const ctx = tile.getContext("2d"),
      gradient = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
    gradient.addColorStop(0, "#142d5299");
    gradient.addColorStop(0.55, "#24467444");
    gradient.addColorStop(1, "#31507f00");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    shadow = new T.Mesh(
      new T.PlaneGeometry(165, 115),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(tile), transparent: true, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    scene.add(shadow);
    actor = createAthlete(scene);
    updateColors();
    const ray = new T.Raycaster();
    let down;
    canvas.addEventListener("pointerdown", (e) => {
      down = e.isPrimary ? [e.clientX, e.clientY] : null;
    });
    canvas.addEventListener("pointerup", (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      down = null;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        {
          x: (2 * (e.clientX - rect.left)) / rect.width - 1,
          y: 1 - (2 * (e.clientY - rect.top)) / rect.height,
        },
        camera,
      );
      const hit = ray
        .intersectObjects(scene.children, true)
        .find((h) => !h.object.userData.passThrough && h.object.visible && h.object.parent.visible);
      const info = hit?.object.userData;
      if (!info?.regions) return select(info?.id || "");
      // Use the closest corner of the hit triangle on either side of a muscle boundary.
      const local = hit.object.worldToLocal(hit.point.clone());
      const p = new T.Vector3();
      const { a, b, c } = hit.face;
      const distance = (k) =>
        p.fromBufferAttribute(hit.object.geometry.attributes.position, k).distanceToSquared(local);
      const nearest = [a, b, c].reduce((best, k) => (distance(k) < distance(best) ? k : best));
      select(info.regions[nearest]);
    });
    new ResizeObserver(resize).observe(canvas);
    function resume() {
      cancelAnimationFrame(frame);
      last = 0;
      dirty = true;
      if (!document.hidden) frame = requestAnimationFrame(draw);
    }
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("pageshow", resume);
    window.addEventListener("pagehide", (e) => {
      cancelAnimationFrame(frame);
      if (e.persisted) return;
      controls.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
    });
    resize();
    resume();
  }
  for (const id of Object.keys(profiles)) {
    const b = document.createElement("button");
    const fallback = data.find((g) => g.templateId === id);
    b.dataset.template = id;
    b.textContent = fallback.name;
    b.onclick = () => choose(variant(id, preferred) || fallback);
    $("nav").append(b);
  }
  for (const b of gearButtons)
    b.onclick = () => {
      const ex = variant(current.templateId, b.dataset.equipment);
      if (ex) {
        preferred = ex.equipment;
        choose(ex);
      }
    };
  views.forEach((b, i) => (b.onclick = () => view(i)));
  $("#theme").innerHTML = icon("M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z");
  $("#theme").onclick = () => {
    const dark = document.body.classList.toggle("night");
    $("#theme").innerHTML = icon(
      dark
        ? "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0"
        : "M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z",
    );
  };
  $("#toggle").onclick = () => {
    highlight = !highlight;
    selected = "";
    updateColors();
  };
  $("#play").onclick = () => play(!playing);
  time.oninput = () => {
    play(false);
    phase = Number(time.value) / 1000;
  };
  $("#reset").innerHTML = icon("M3 10a9 9 0 1 1 2 8M3 4v6h6");
  $("#reset").onclick = () => view(0);
  for (const [id, factor] of [
    ["plus", 1.2],
    ["minus", 1 / 1.2],
  ]) {
    $("#" + id).innerHTML = icon("M5 12h14" + (id === "plus" ? "M12 5v14" : ""));
    $("#" + id).onclick = () => {
      camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, 0.65, 2.6);
      camera.updateProjectionMatrix();
      dirty = true;
    };
  }
  const requested = data.find((ex) => ex.id === location.hash.slice(1));
  if (window.self !== window.top && requested) document.body.classList.add("embedded");
  preferred = requested?.equipment || "dumbbell";
  choose(requested || variant("biceps-curl", preferred));
  play(playing);
  try {
    boot();
  } catch (error) {
    console.error(error);
    camera = null;
    for (const el of document.querySelectorAll(".stage,.timeline,.group,#toggle")) el.hidden = true;
    $("#failure").hidden = false;
  }
})();
