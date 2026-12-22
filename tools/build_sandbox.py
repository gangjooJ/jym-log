"""Build the full mobile RC with isolated browser storage, never production Firebase."""
from pathlib import Path
import re
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]


def build(dest):
    dest.mkdir(parents=True, exist_ok=True)
    if any(dest.iterdir()):
        raise ValueError("Use an empty build directory")
    for folder in ("css", "assets", "js", "labs/anatomy"):
        shutil.copytree(ROOT/folder, dest/folder)
    for name in ("index.html", "mobile-test.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "sw.js"):
        shutil.copy2(ROOT/name, dest/name)
    shutil.copy2(ROOT/"tools/sandbox/local-store.js",dest/"js/local-store.js")
    for path in [*dest.glob("js/*.js"), dest/"index.html",dest/"sw.js"]:
        text=path.read_text()
        if path.name=="config.js":
            text=text.split("  firebase:")[0].replace('"JYM Log"', '"JYM RC.2"')+'  firebase: Object.freeze({local:true})\n});\n'
        text=re.sub(r'https://www\.gstatic\.com/firebasejs/[^/]+/firebase-[\w-]+\.js', './local-store.js',text)
        if path.name=="sw.js":
            text=text.replace('const APP_SHELL = [','const APP_SHELL = [\n  "./js/local-store.js",')
        if path.name=="index.html":
            text=text.replace('내 운동 기록을<br>\n      어디서든 이어가세요.', 'JYM-LOG RC.2<br>전체 앱 테스트')
            text=re.sub(r'(<p class="auth-description">).*?</p>',r'\1이 기기의 브라우저에만 저장됩니다. 실제 계정의 운동 기록과 분리됩니다.</p>',text,flags=re.S)
            text=re.sub(r'(<p class="auth-policy">).*?</p>',r'\1브라우저 데이터를 지우면 기록이 사라집니다. 테스트용 데이터만 입력하세요.</p>',text,flags=re.S)
            text=text.replace('aria-hidden="true">G</span>', 'aria-hidden="true">▶</span>')
            text=text.replace('<title>JYM Log</title>','<title>JYM-LOG RC.2 · 기기 내 테스트</title>')
        for old,new in [('Google 계정으로 로그인해 주세요.', '테스트 시작하기를 눌러 주세요.'),('동기화됨','기기에 저장됨'),('Google로 계속하기','테스트 시작하기'),('Google 계정','테스트 프로필'),('Google 로그인','테스트 시작'),('클라우드','테스트 저장소'),('Firestore 운동','로컬 운동')]:
            text=text.replace(old,new)
        if "www.gstatic.com/firebasejs" in text or "AIza" in text:
            raise ValueError(path)
        path.write_text(text)


if __name__=="__main__":
    build(Path(sys.argv[1]))
