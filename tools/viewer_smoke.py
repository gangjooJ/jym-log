"""Test the independent 3D guide on a mobile viewport, without network or login."""
import argparse
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def check(browser, path, width, height):
    errors, remote = [], []
    page = browser.new_page(viewport=dict(width=width, height=height),
                            has_touch=True, is_mobile=True, reduced_motion='reduce')
    page.route('http**://**', lambda route: route.abort())
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda r: remote.append(r.url) if r.url.startswith('http') else None)
    page.goto(path.resolve().as_uri())
    canvas = page.locator('canvas')
    expect(canvas).to_be_visible()
    page.wait_for_function("document.querySelector('#phase').textContent.length > 0")
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not remote
    page.locator('.group button').nth(1).tap()
    page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
    rect = canvas.bounding_box()
    canvas.tap(position={'x': rect['width']*.46, 'y': rect['height']*.29})
    expect(page.locator('#hover')).to_contain_text('대흉근')
    menu = page.locator('nav button')
    expect(menu).to_have_count(9)
    assert len(set(menu.all_inner_texts())) == 9
    assert not any('덤벨' in title for title in menu.all_inner_texts())
    gear = page.locator('.gear button')
    expect(gear).to_have_count(3)
    expect(gear.nth(1)).to_have_attribute('aria-pressed','true')
    page.locator('#time').evaluate("el=>{el.value=350;el.dispatchEvent(new Event('input'))}")
    frames = set()
    for n in range(3):
        gear.nth(n).tap()
        expect(page.locator('#time')).to_have_value('350')
        expect(page.locator('.group button').nth(1)).to_have_attribute('aria-pressed','true')
        expect(page.locator('#hover')).to_contain_text('대흉근')
        frames.add(canvas.screenshot())
    assert len(frames)==3
    tested=0
    for i in range(9):
        menu.nth(i).tap()
        expect(page.locator('h1')).to_have_text(menu.nth(i).inner_text())
        enabled = page.locator('.gear button:enabled')
        for button in enabled.all():
            button.tap()
            expect(button).to_have_attribute('aria-pressed','true')
            expect(page.locator('#category')).to_contain_text(button.inner_text())
            expect(page.locator('li').first).not_to_be_empty()
            tested+=1
        for marker, label in [(250, '수축'), (750, '이완')]:
            page.locator('#time').evaluate('''(el, marker) => {
                el.value = marker;
                el.dispatchEvent(new Event("input"));
            }''', marker)
            expect(page.locator('#phase')).to_have_text(label)
        assert page.locator('#muscles .muscle').count() >= 2
        assert page.locator('li').count() == 3
        assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
    assert tested == 21
    menu.nth(2).tap()
    expect(gear.nth(1)).to_be_disabled()
    expect(gear.nth(2)).to_be_disabled()
    menu.nth(5).tap()
    gear.first.tap()
    page.locator('#muscles button').first.tap()
    expect(page.locator('#hover')).to_contain_text('대둔근')
    expect(page.locator('.group button').last).to_have_attribute('aria-pressed', 'true')
    # At deadlift lockout, the glutes and hamstrings are adjacent primary regions.
    page.locator('#time').evaluate("el=>{el.value=500;el.dispatchEvent(new Event('input'))}")
    expect(page.locator('#phase')).to_have_text('이완')
    rect = canvas.bounding_box()
    for y, label in [(.566, '햄스트링'), (.46, '대둔근')]:
        canvas.tap(position={'x': rect['width']*.46, 'y': rect['height']*y})
        expect(page.locator('#hover')).to_contain_text(label)
        expect(page.locator('#hover')).to_contain_text('주동근')
    page.locator('#toggle').tap()
    expect(page.locator('#toggle')).to_have_text('강조 켜기')
    page.locator('#toggle').tap()
    menu.first.tap()
    page.locator('#time').evaluate("el=>{el.value=0;el.dispatchEvent(new Event('input'))}")
    expect(page.locator('#phase')).to_have_text('수축')
    start = canvas.screenshot()
    assert len(start) > 9000
    page.locator('#time').evaluate("el=>{el.value=500;el.dispatchEvent(new Event('input'))}")
    expect(page.locator('#phase')).to_have_text('이완')
    assert canvas.screenshot() != start
    page.locator('#speed').select_option('.5')
    page.locator('#play').tap()
    page.wait_for_function("document.querySelector('#time').value > 510")
    page.locator('#play').tap()
    expect(page.locator('#play')).to_have_attribute('aria-label', '재생')
    for button in ['plus','minus','reset','theme']:
        page.locator('#'+button).tap()
    expect(page.locator('body')).to_have_class('night')
    assert not errors, errors
    assert not remote, remote
    page.close()
    print(f'PASS {width}x{height} {path.name}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--engine', choices=['webkit', 'chromium'], required=True)
    parser.add_argument('--file', type=Path, default=ROOT / 'labs/anatomy/index.html')
    args = parser.parse_args()
    with sync_playwright() as p:
        chromium = args.engine == 'chromium'
        browser = getattr(p, args.engine).launch(args=['--enable-unsafe-swiftshader'] if chromium else [])
        for size in ([(360, 800), (412, 915)] if chromium else [(375, 812), (390, 844)]):
            check(browser, args.file, *size)
        browser.close()
