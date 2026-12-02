# Optional local acceptance. Requires Python Playwright and its installed browsers.
# BROWSERS=chromium,firefox,webkit; WEBKIT_EXECUTABLE may name a local WebKit launcher.
from playwright.sync_api import sync_playwright
import subprocess, time, json, pathlib, os, socket, urllib.request, tempfile

root = str(pathlib.Path(__file__).resolve().parents[1])
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
origin = f'http://127.0.0.1:{port}'
artifacts = pathlib.Path(os.environ.get('FORGE_ARTIFACTS', tempfile.mkdtemp(prefix='forge-lab-')))
artifacts.mkdir(parents=True, exist_ok=True)
log = open(artifacts / 'server.log', 'w')
server = subprocess.Popen(['node', 'tools/serve.mjs'], cwd=root,
                          env=os.environ | {'PORT': str(port)}, stdout=log, stderr=subprocess.STDOUT)
try:
    deadline = time.monotonic() + 10
    while True:
        if server.poll() is not None:
            raise RuntimeError('Local server exited; see ' + str(artifacts / 'server.log'))
        try:
            with urllib.request.urlopen(origin + '/powerforge/forge-lab.html', timeout=1) as response:
                assert response.status == 200
            break
        except OSError:
            if time.monotonic() >= deadline:
                raise RuntimeError('Local server did not become ready')
            time.sleep(.05)
    with sync_playwright() as pw:
        for engine in os.environ.get('BROWSERS', 'chromium,firefox,webkit').split(','):
            options = {'headless': True}
            if engine == 'webkit' and os.environ.get('WEBKIT_EXECUTABLE'):
                options['executable_path'] = os.environ['WEBKIT_EXECUTABLE']
            browser = getattr(pw, engine).launch(**options)
            for width in [390, 1280]:
                page = browser.new_page(viewport={'width': width, 'height': 960})
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(origin + '/powerforge/forge-lab.html')
                # A browser/security policy can reject Worker synchronously. Recover immediately.
                page.evaluate('() => {window.realWorker=window.Worker;window.Worker=class{constructor(){throw Error("worker denied")}};}')
                page.click('#buildLab')
                assert 'could not start' in page.locator('#labStatus').inner_text()
                assert page.locator('#buildLab').is_enabled()
                assert page.locator('#cancelLab').is_disabled()
                assert page.locator('#queryLab').is_disabled()
                page.evaluate('window.Worker=window.realWorker;delete window.realWorker')
                page.click('#buildLab')
                page.wait_for_selector('#queryLab:enabled', timeout=30000)
                # Search must execute this page's real action, not absent encounter controls.
                page.click('.ux-search-trigger')
                commands = page.locator('#ux-options').inner_text()
                assert 'Export SQLite database' in commands
                assert 'Forge a new creature' not in commands
                page.locator('.ux-command input').fill('beat Leech')
                page.locator('.ux-command input').press('Enter')
                page.wait_for_function("document.querySelector('#labResultCount').textContent.startsWith('96 matching')")
                # Pagination replaces the buttons. Keyboard focus must survive that replacement.
                page.locator('[data-page=next]').focus()
                page.keyboard.press('Enter')
                assert 'page 2 of 10' in page.locator('#labResultCount').inner_text()
                assert page.evaluate('document.activeElement.dataset.page') == 'next'
                for _ in range(8):
                    page.keyboard.press('Enter')
                assert 'page 10 of 10' in page.locator('#labResultCount').inner_text()
                assert page.evaluate('document.activeElement.dataset.page') == 'previous'
                for _ in range(9):
                    page.keyboard.press('Enter')
                assert 'page 1 of 10' in page.locator('#labResultCount').inner_text()
                assert page.evaluate('document.activeElement.dataset.page') == 'next'
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'viewport overflow'
                page.screenshot(path=str(artifacts / f'{engine}-{width}-results.png'), full_page=True)
                with page.expect_download() as downloaded:
                    page.locator('[data-intent=download]').first.click()
                record = json.loads(pathlib.Path(downloaded.value.path()).read_text())
                assert record['config']['foe'] == 'leech'
                assert 'fuse' not in record['actions']
                with page.expect_download() as downloaded:
                    page.click('#exportLab')
                assert pathlib.Path(downloaded.value.path()).read_bytes().startswith(b'SQLite format 3')
                # Cancelling encounter replacement must preserve both URL and saved encounter.
                prior = page.evaluate('localStorage.getItem("kiroween.powerforge.replay.v1")')
                def dismiss(dialog): dialog.dismiss()
                page.on('dialog', dismiss)
                page.locator('[data-intent=open]').first.click()
                assert page.url.endswith('/powerforge/forge-lab.html')
                assert page.evaluate('localStorage.getItem("kiroween.powerforge.replay.v1")') == prior
                page.remove_listener('dialog', dismiss)
                page.on('dialog', lambda dialog: dialog.accept())
                page.locator('[data-intent=open]').first.click()
                page.wait_for_url('**/powerforge/')
                assert page.locator('#foe').input_value() == 'leech'
                assert page.locator('#replayProof').inner_text().startswith(str(len(record['actions'])))
                page.goto(origin + '/powerforge/forge-lab.html')
                page.click('#buildLab')
                page.click('#cancelLab')
                assert 'Cancelled' in page.locator('#labStatus').inner_text()
                assert page.locator('#queryLab').is_disabled()
                assert 'Build the complete matrix' in page.locator('#labSql').text_content()
                page.click('#buildLab')
                page.wait_for_selector('#queryLab:enabled', timeout=30000)
                page.select_option('#labPolicy', 'first-guard')
                page.select_option('#labResult', 'lost')
                page.fill('#labHp', '108')
                page.click('#queryLab')
                page.wait_for_function("document.querySelector('#labResultCount').textContent.startsWith('No matches')")
                assert not [error for error in errors if 'ViewTransition opt-in disabled' not in error], errors
                page.goto(origin + '/powerforge/tales.html')
                page.wait_for_function("document.querySelector('#taleProof').textContent.startsWith('0 steps')")
                page.locator('#taleChoices button').first.click()
                page.wait_for_function("document.querySelector('#taleProof').textContent.startsWith('1 steps')")
                page.click('.ux-search-trigger')
                assert 'Export tale record' in page.locator('#ux-options').inner_text()
                assert 'Forge a new creature' not in page.locator('#ux-options').inner_text()
                page.locator('.ux-command input').fill('Undo last tale step')
                page.locator('.ux-command input').press('Enter')
                page.wait_for_function("document.querySelector('#taleProof').textContent.startsWith('0 steps')")
                page.click('.ux-search-trigger')
                page.locator('.ux-command input').fill('Export tale record')
                with page.expect_download() as downloaded:
                    page.locator('.ux-command input').press('Enter')
                assert json.loads(pathlib.Path(downloaded.value.path()).read_text())['steps'] == []
                page.click('.ux-search-trigger')
                page.locator('.ux-command input').fill('Export tale comic strip')
                with page.expect_download() as downloaded:
                    page.locator('.ux-command input').press('Enter')
                assert 'POWERFORGE FORGE TALES' in pathlib.Path(downloaded.value.path()).read_text()
                assert not [error for error in errors if 'ViewTransition opt-in disabled' not in error], errors
                page.close()
                print(engine, width, 'PASS Tales commands + worker recovery / lab commands / keyboard paging / filters / replay cancel+open / SQLite / rebuild / empty / layout')
            browser.close()
    print('Evidence:', artifacts)
finally:
    server.terminate()
    server.wait(timeout=10)
    log.close()
