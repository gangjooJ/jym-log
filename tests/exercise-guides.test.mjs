import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
const context = vm.createContext({ window: {} });
const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
for (const file of ["exercise-catalog", "exercise-guides"])
  vm.runInContext(read("js/" + file + ".js"), context);
const {
  exerciseCatalog: catalog,
  exerciseGuides: { resolve, guides },
} = context.window.JYMLog;
test("가이드의 종목과 기구가 카탈로그와 일치하고 중복 없음", () => {
  assert.equal(guides.length, 21);
  assert.equal(new Set(guides.map((g) => g.templateId)).size, 9);
  assert.equal(new Set(guides.map((g) => g.templateId + ":" + g.equipment)).size, 21);
  assert.equal(new Set(guides.map((g) => g.id)).size, guides.length);
  for (const guide of guides) {
    const template = catalog.getTemplateById(guide.templateId);
    assert.ok(template.recommendedEquipment.includes(guide.equipment));
    assert.equal(resolve(guide), guide);
  }
});
test("기존 운동 별칭과 기구를 구분하고 미지원 기구, 직접 만든 운동은 숨김", () => {
  assert.equal(resolve({ name: "바벨 컬" }).id, "barbell-curl");
  assert.equal(resolve({ name: "덤벨컬" }).id, "biceps-curl");
  assert.equal(resolve({ name: "OHP", equipment: "dumbbell" }).id, "dumbbell-press");
  assert.equal(resolve({ templateId: "bench-press", equipment: "machine" }), null);
  assert.equal(resolve({ templateId: "bench-press", equipment: "other" }), null);
  assert.equal(resolve({ name: "벤치프레스", source: "custom" }), null);
  assert.equal(resolve({ templateId: "invalid", name: "벤치프레스" }), null);
});
test("오프라인 캐시에 가이드와 모든 로컬 의존성 포함", () => {
  const shell = vm.runInNewContext(read("sw.js") + ";APP_SHELL", { self: { addEventListener() {} } });
  const index = "./labs/anatomy/index.html";
  assert.ok(shell.includes(index));
  for (const [, rel] of read(index).matchAll(/<script src="([^"]+)"/g)) {
    const url = new URL(rel, "https://localhost/jym-log/labs/anatomy/index.html");
    assert.ok(shell.includes(url.pathname.replace("/jym-log/", "./")), rel);
  }
  for (const path of shell) assert.ok(existsSync(new URL("../" + path, import.meta.url)), path);
});
