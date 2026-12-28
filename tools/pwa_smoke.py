"""Offline upgrade regression using a temporary loopback origin without Firebase."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class Local(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        if self.path == "/previous-sw.js":
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript")
            self.end_headers()
            self.wfile.write(b"self.onactivate=e=>e.waitUntil(self.clients.claim());")
            return
        super().do_GET()

    def log_message(self, *args):
        pass


def check(browser, url):
    context = browser.new_context(viewport={"width": 360, "height": 800}, has_touch=True, is_mobile=True)
    context.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page = context.new_page()
    page.set_default_timeout(10000)
    page.goto(url+"mobile-test.html")
    expect(page.locator("#target")).to_contain_text("82.5kg")
    page.add_script_tag(url=url+"js/config.js?v=v071")
    page.add_script_tag(url=url+"js/storage.js")
    page.evaluate("""async () => {
      const s=JYMLog.storage;
      s.activateUser('a',{});
      const state={started:true, startedAt:1234, sets:{'0-0':{weight:82.5,reps:8,done:true,rir:1,kind:'work'}}};
      s.save(state); s.savePendingSync('a',state,7);
      await caches.open('other-app');
      await caches.open('jym-log-v0.3.0');
      await caches.open('jym-log-v0.4.0');
      await caches.open('jym-log-v0.4.1');
      await caches.open('jym-log-v0.4.2');
      await caches.open('jym-log-v0.4.3');
      await caches.open('jym-log-v0.5.0');
      await caches.open('jym-log-v0.5.1');
      await caches.open('jym-log-v0.5.2');
      await caches.open('jym-log-v0.5.3');
      await caches.open('jym-log-v0.6.0');
      await caches.open('jym-log-v0.7.0');
      await navigator.serviceWorker.register('./previous-sw.js');
    }""")
    page.wait_for_function("navigator.serviceWorker.controller !== null")
    page.evaluate("navigator.serviceWorker.register('./sw.js').then(()=>true)")
    page.evaluate("""async () => {
        const reg=await navigator.serviceWorker.getRegistration();
        for(let i=0; i<200 && !reg.waiting; i++) await new Promise(resolve=>setTimeout(resolve,50));
        if(!reg.waiting) throw Error("New worker did not reach waiting");
        reg.waiting.postMessage({type:'SKIP_WAITING'});
    }""")
    page.wait_for_function("navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js') && navigator.serviceWorker.controller.state === 'activated'")
    keys = page.evaluate("caches.keys()")
    assert "other-app" in keys and "jym-log-v0.3.0" not in keys and "jym-log-v0.4.0" not in keys and "jym-log-v0.4.1" not in keys and "jym-log-v0.4.2" not in keys and "jym-log-v0.4.3" not in keys and "jym-log-v0.5.0" not in keys and "jym-log-v0.5.1" not in keys and "jym-log-v0.5.2" not in keys and "jym-log-v0.5.3" not in keys and "jym-log-v0.6.0" not in keys and "jym-log-v0.7.0" not in keys and "jym-log-v0.7.1" in keys, keys
    context.set_offline(True)
    page.reload()
    expect(page.locator("#target")).to_contain_text("82.5kg")
    page.add_script_tag(url=url+"js/config.js?v=v071")
    page.add_script_tag(url=url+"js/storage.js")
    page.add_script_tag(url=url+"js/workout.js?v=v071")
    assert page.evaluate("""() => {
      const s=JYMLog.storage;
      if(s.activateUser('b',null) || s.loadPendingSync('b')) return false;
      const state=s.activateUser('a',null);
      JYMLog.workout.replaceState(state,false);
      const set=JYMLog.workout.getSet(0,0);
      return set.weight===82.5 && set.rir===1 && set.done && s.loadPendingSync('a').baseRevision===7;
    }""")
    page.locator("header a").tap()
    expect(page.locator("h1")).to_have_text("벤치프레스")
    page.locator('[data-equipment=cable]').tap()
    expect(page.locator("[data-equipment=cable]")).to_have_attribute("aria-pressed","true")
    context.close()
    print("PASS offline sample, service worker, queue, workout recovery and 3D")


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), Local) as server, sync_playwright() as p:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with p.chromium.launch(args=["--enable-unsafe-swiftshader"]) as browser:
                check(browser, "http://127.0.0.1:%s/" % server.server_port)
        finally:
            server.shutdown()
