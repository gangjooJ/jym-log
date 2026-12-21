import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync, existsSync } from "node:fs";
import { compareSession } from "../js/progression-comparison.js";

const file = (name) => new URL("../" + name, import.meta.url);
const read = (name) => readFileSync(file(name), "utf8");
function setup() {
  const auth = { currentUser: { uid: "a" } },
    events = [],
    writes = [],
    documents = new Map();
  const app = {};
  const context = vm.createContext({
    window: { JYMLog: app, dispatchEvent: (e) => events.push(e) },
    CustomEvent: class {
      constructor(type, { detail }) {
        this.type = type;
        this.detail = detail;
      }
    },
    console,
    auth,
    db: {},
    Timestamp: { fromMillis: (n) => n },
    serverTimestamp: () => 42,
    doc: (_, ...parts) => parts.join("/"),
    setDoc: (key, data) =>
      new Promise((resolve) =>
        writes.push({
          key,
          data,
          finish() {
            documents.set(key, data);
            resolve();
          },
        }),
      ),
    getDoc: async (key) => ({
      id: key.split("/").at(-1),
      exists: () => documents.has(key),
      data: () => documents.get(key),
    }),
  });
  for (const name of ["exercise-catalog", "progression-policy", "progression-engine"])
    vm.runInContext(read("js/" + name + ".js"), context);
  const ex = app.progressionPolicy.normalizeRoutineExercise(
    {
      name: "벤치프레스",
      id: "bench",
      equipment: "barbell",
      sets: 2,
      min: 8,
      max: 8,
      weight: 80,
      incrementKind: "list",
      availableWeights: [75, 80, 82.5, 90],
      progressionPolicy: { strategy: "load", recommendationMode: "adaptive", requiredSuccesses: 1 },
    },
    { routineId: "main" },
  );
  app.workout = { exercises: [ex], validateWorkoutCompletion: () => ({ valid: true }) };
  for (const name of ["sessions", "history"]) {
    const code = read("js/" + name + ".js")
      .replace(/import\s*\{[^}]*\}\s*from\s*"[^"]+";/g, "")
      .replace(/export\s*\{[^}]*\};?/g, "");
    vm.runInContext("(()=>{" + code + "})();", context);
  }
  const state = {
    started: true,
    completed: true,
    startedAt: 1000,
    completedAt: 2000,
    routineId: "main",
    fatigue: 4,
    sets: Object.fromEntries(
      [8, 9].map((reps, i) => ["0-" + i, { reps, weight: 80, rir: 1, kind: "work", done: true }]),
    ),
  };
  return { auth, app, ex, state, writes, events, save: app.sessions.saveCompletedWorkoutSession };
}

test("운동 저장과 재조회 후 원래 중량 목록과 추천 근거 유지", async () => {
  const { save, state, writes, ex, app } = setup();
  const request = save(state);
  assert.equal(request, save(state));
  assert.equal(writes.length, 1);
  writes[0].finish();
  const id = await request;
  const item = await app.history.loadWorkoutSessionById(id);
  const session = { ...item, userId: "a", routineId: "main" };
  const result = compareSession({ userId: "a", sessionId: id, exercise: ex, sessions: [session], app });
  assert.equal(result.candidate.nextWeight, 82.5);
  assert.deepEqual([...result.evidence[0].reps], [8, 9]);
  ex.availableWeights.pop();
  assert.deepEqual([...item.exercises[0].progressionSnapshot.availableWeights], [75, 80, 82.5, 90]);
});

test("동일 시작 시각의 계정별 저장 분리와 이전 계정의 늦은 응답 차단", async () => {
  const { save, state, writes, auth, events, app } = setup();
  const first = save(state);
  auth.currentUser = { uid: "b" };
  const second = save({ ...state, stopReason: "pain" });
  assert.deepEqual(
    writes.map((w) => w.key),
    ["users/a/workoutSessions/session-1000", "users/b/workoutSessions/session-1000"],
  );
  writes.forEach((w) => w.finish());
  await assert.rejects(first, /계정/);
  const id = await second;
  assert.equal(events.length, 1);
  assert.equal((await app.history.loadWorkoutSessionById(id)).stopReason, "pain");
  const late = app.history.loadWorkoutSessionById(id);
  auth.currentUser = null;
  await assert.rejects(late, /계정/);
  await assert.rejects(save(state), /로그인/);
});

test("버전과 오프라인 자원 목록이 실제 페이지·모듈 주소와 일치", () => {
  const ctx = { window: {}, self: { addEventListener() {} } };
  vm.runInNewContext(read("js/config.js"), ctx);
  const { shell, cache } = vm.runInNewContext(read("sw.js") + ";({shell:APP_SHELL,cache:CACHE_NAME})", ctx);
  assert.equal(cache, "jym-log-" + ctx.window.JYMLog.config.version);
  const root = "https://local.test/jym-log/";
  const urls = new Set(shell.map((path) => new URL(path, root).href));
  for (const path of shell) {
    const f = path.split("?")[0];
    assert.ok(existsSync(file(f)), path);
    if (!/\.(html|js)$/.test(f) || f.endsWith("three.min.js")) continue;
    const refs = f.endsWith(".html")
      ? /(?:src|href)="(\.\.?\/[^"]+)"/g
      : /(?:from\s*|import\s*\(?\s*)"(\.\.?\/[^"]+\.js[^"]*)"/g;
    for (const [, ref] of read(f).matchAll(refs)) {
      const url = new URL(ref, new URL(path, root));
      url.hash = "";
      assert.ok(urls.has(url.href), path + " → " + ref);
    }
  }
});
