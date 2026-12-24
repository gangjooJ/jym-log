"""Exercise the standalone test build in an empty, network-isolated mobile browser."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
from build_sandbox import build


def check(browser, root):
    context = browser.new_context(viewport={"width": 375, "height": 812}, has_touch=True,
                            is_mobile=True, service_workers="block", accept_downloads=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda err: errors.append(str(err)))

    def serve(route):
        url = urlsplit(route.request.url)
        if url.netloc != "127.0.0.1:8777":
            errors.append(url.netloc)
            return route.abort()
        path = (root / (url.path.lstrip("/") or "index.html")).resolve()
        if path.is_relative_to(root) and path.is_file():
            return route.fulfill(path=path)
        return route.fulfill(status=404)

    context.route("**/*", serve)
    context.set_default_timeout(10000)
    el = page.locator
    page.goto("http://127.0.0.1:8777/")
    el("#googleLoginBtn").tap()
    el("#startWorkoutBtn").tap()
    el("#setList .set-done-btn").first.tap()
    snapshot = page.evaluate("JSON.stringify(JYMLog.workout.state)")
    el("#workoutMoreBtn").tap()
    el("#manageWorkoutRoutines").tap()
    expect(el("#addExerciseBtn")).to_be_disabled()
    el("#createRoutineBtn").tap()
    expect(el("#appDialogModal")).to_be_visible()
    el("#appDialogInput").fill("하체 테스트")
    el("#appDialogConfirmBtn").tap()
    expect(el("#appDialogModal")).to_be_hidden()
    expect(el("#routineNameInput")).to_have_value("하체 테스트")
    el("#routineList .routine-edit-btn").first.tap()
    expect(el("#exerciseNameInput")).to_be_focused()
    el("#exerciseWeightInput").fill("35")
    el("#saveExerciseEditorBtn").tap()
    page.wait_for_function("JYMLog.routines.editingRoutine.exercises[0].weight === 35")
    el("#routineSelector").select_option("main")
    expect(el("#addExerciseBtn")).to_be_disabled()
    el("#duplicateRoutineBtn").tap()
    expect(el("#appDialogModal")).to_be_visible()
    el("#appDialogInput").fill("복제 테스트")
    el("#appDialogConfirmBtn").tap()
    expect(el("#appDialogModal")).to_be_hidden()
    expect(el("#routineNameInput")).to_have_value("복제 테스트")
    el("#resumeCurrentWorkout").tap()
    assert page.evaluate("JSON.stringify(JYMLog.workout.state)") == snapshot
    # Embedded browsers may suppress native confirm dialogs.
    page.evaluate("window.confirm = () => false")
    el("#workoutMoreBtn").tap()
    el("#cancelWorkoutBtn").tap()
    expect(el("#cancelWorkoutDescription")).to_contain_text("완료한 1세트")
    el("#keepWorkoutBtn").tap()
    expect(el("#cancelWorkoutModal")).to_be_hidden()
    el("#navBackBtn").tap()
    el("#cancelFromLeaveBtn").tap()
    expect(el("#cancelWorkoutModal")).to_be_visible()
    page.keyboard.press("Escape")
    expect(el("#cancelWorkoutModal")).to_be_hidden()
    assert page.evaluate("JSON.stringify(JYMLog.workout.state)") == snapshot
    el("#finishWorkoutBtn").tap()
    el("#confirmFinishBtn").tap()
    expect(el("#recommendationList .progression-item").first).to_contain_text("벤치프레스")
    el(".replay-panel summary").tap()
    expect(el(".replay-panel")).to_contain_text("최근 1회")
    el('#screen-summary [data-nav="home"]').tap()
    el("#startWorkoutBtn").tap()
    el("#setList .set-done-btn").first.tap()
    el("#workoutMoreBtn").tap()
    el("#cancelWorkoutBtn").tap()
    el("#confirmCancelWorkoutBtn").tap()
    expect(el("#startWorkoutBtn")).to_be_visible()
    assert page.evaluate("!JYMLog.workout.state.started && !JYMLog.workout.hasActiveRestTimer()")
    # Reopen in the same browser storage with a fresh navigation history.
    page.close()
    page = context.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    el = page.locator
    page.goto("http://127.0.0.1:8777/")
    expect(el("#startWorkoutBtn")).to_be_visible()
    assert page.evaluate("!JYMLog.workout.state.started && JYMLog.routines.routines.length === 3")
    el('.nav-btn[data-nav="settings"]').tap()
    with page.expect_download() as export:
        el("#exportBackupBtn").tap()
    backup = json.loads(export.value.path().read_text(encoding="utf-8-sig"))
    assert len(backup["cloud"]["workoutSessions"]) == 1
    def select(data):
        el("#backupFileInput").set_input_files({"name":"workout.json","mimeType":"application/json",
                                               "buffer":json.dumps(data).encode()})
    select({**backup, "user":{"uid":"different"}})
    expect(el("#backupInspectionMeta")).to_contain_text("계정")
    select(backup)
    expect(el("#restoreBackupBtn")).to_be_enabled()
    el("#restoreBackupBtn").tap()
    expect(el("#appDialogModal")).to_be_visible()
    el("#appDialogConfirmBtn").tap()
    expect(el("#appDialogInput")).to_be_visible()
    el("#appDialogInput").fill("틀린값")
    el("#appDialogConfirmBtn").tap()
    expect(el("#appDialogError")).to_be_visible()
    el("#appDialogInput").fill("복원")
    # WebKit reports the safety download as an interrupted navigation.
    with page.expect_download() as safety:
        el("#appDialogConfirmBtn").tap()
    before = json.loads(safety.value.path().read_text(encoding="utf-8-sig"))
    assert before["cloud"]["workoutSessions"] == backup["cloud"]["workoutSessions"]
    page.wait_for_function("""() => document.getElementById('backupMessage')?.textContent
                           .includes('백업 복원 완료 · 루틴 3개 · 운동 기록 1개')""", timeout=20000)
    expect(el("#mainApp")).to_be_visible()
    result = page.evaluate("async () => (await JYMLog.backup.buildUserBackup()).cloud")
    assert result["workoutSessions"] == backup["cloud"]["workoutSessions"]
    assert result["routines"] == backup["cloud"]["routines"]
    assert not errors, errors
    print("PASS independent routine creation, editing, duplication, resume, cancellation, session replay, backup export, account check, restore and reload")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--engine", choices=["chromium","webkit"], required=True)
    engine = parser.parse_args().engine
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        root = Path(folder)
        build(root)
        with getattr(pw,engine).launch() as browser:
            check(browser,root)
