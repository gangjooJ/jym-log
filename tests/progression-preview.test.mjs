import test from "node:test";
import assert from "node:assert/strict";
import { preview } from "../js/progression-preview.js";

const plan = { key: "bench-v1", mode: "fixed", weight: 80, step: 5, sets: 2, min: 8, max: 8 };
const range = { ...plan, key: "db-v1", mode: "range", weight: 30, step: 2.5, sets: 3, max: 12 };
function row(time, reps, p = plan) {
  return { time, sessionId: String(time), key: p.key,
    sets: reps.map(r => ({ kind: "work", done: true, weight: p.weight, reps: r })) };
}
const success = t => row(t, [8, 9]);
const miss = t => row(t, [8, 7]);
const run = (...rows) => preview(plan, rows);

test("두 회차 초과 달성 후 한 단계 증량", () => {
  assert.deepEqual(run(success(2), success(1)),
    { action: "increase", reason: "confirmed", nextWeight: 85, repsPerSet: 8, streak: 2 });
  assert.equal(run(row(2, [8, 8]), success(1)).reason, "repeat");
});
test("중복 기록과 충돌", () => {
  assert.equal(run(success(1), success(1)).streak, 1);
  assert.equal(run(success(1), miss(1)).reason, "conflict");
  assert.equal(run(success(1), success(2)).reason, "order");
});
test("워밍업 제외, RIR 0과 미입력 구별", () => {
  const a = success(2);
  a.sets.unshift({ kind: "warmup", weight: 40, reps: 5 });
  assert.equal(run(a, success(1)).action, "increase");
  a.sets.at(-1).rir = 0;
  assert.equal(run(a, success(1)).reason, "limit");
  a.sets.at(-1).rir = 5;
  assert.equal(run(a).reason, "invalid");
});
test("미완료에 저장된 기본값은 성공이나 미달로 세지 않음", () => {
  const a = success(3);
  a.sets[0].done = false;
  assert.equal(run(a).reason, "incomplete");
  assert.equal(run(miss(4), a, miss(2), miss(1)).streak, 1);
  assert.equal(run(miss(3), miss(2), miss(1)).action, "review");
});
test("중단 및 목표 변경은 연속 기록의 경계", () => {
  assert.equal(run({ ...success(2), stopReason: "pain" }).reason, "stopped");
  assert.equal(run(success(3), { ...success(2), key: "old" }, success(1)).streak, 1);
  assert.equal(run({ ...success(2), key: "old" }).reason, "target-changed");
});
test("반복 범위 내 총 1회 추가 및 상한 달성 후 초기화", () => {
  const r = t => row(t, [12, 12, 12], range);
  assert.deepEqual(preview(range, [row(1, [12, 11, 10], range)]).targets, [12, 12, 10]);
  assert.equal(preview(range, [r(2), r(1)]).nextWeight, 32.5);
  assert.equal(preview(range, [r(2), r(1)]).repsPerSet, 8);
});
test("장비 간격 10% 경계 및 25% 점프", () => {
  for (const [weight, step, action] of [[10, 2.5, "review"], [40, 5, "review"],
      [25, 2.5, "increase"], [80, 1.25, "increase"]]) {
    const p = { ...plan, weight, step };
    assert.equal(preview(p, [2, 1].map(t => row(t, [8, 9], p))).action, action);
  }
});
test("수동 모드와 불완전한 입력 보호", () => {
  assert.equal(preview({mode: "manual"}, []).reason, "manual");
  assert.equal(run().reason, "missing-history");
  assert.equal(preview({...plan, step: 0}, [success(1)]).reason, "invalid-plan");
  for (const change of [{weight: 75}, {kind: undefined}, {reps: NaN}, {reps: 8.5}]) {
    const a = success(2);
    Object.assign(a.sets[0], change);
    assert.equal(run(a, success(1)).reason, "invalid");
  }
});
test("연속 성공 구간 밖에서 발견한 동일 세션 충돌도 차단", () => {
  assert.equal(run(success(3), success(2), miss(1), miss(3)).reason, "conflict");
});
test("반복 수 증가도 RIR 0이면 보류", () => {
  const a = row(1, [12, 11, 10], range);
  a.sets.at(-1).rir = 0;
  assert.equal(preview(range, [a]).reason, "limit");
});
test("연속 성공 기준은 1~10회로 개별 설정", () => {
  assert.equal(preview({...plan, requiredSuccesses: 1}, [success(1)]).action, "increase");
  assert.equal(preview({...plan, requiredSuccesses: 3}, [success(2), success(1)]).action, "hold");
  assert.equal(preview({...plan, requiredSuccesses: 11}, [success(1)]).reason, "invalid-plan");
});
