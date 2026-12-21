"""Optional end-to-end check with Chromium and synthetic packets in the USB format."""
import re
import threading
from playwright.sync_api import expect, sync_playwright

from test_bridge import serial_line, server


def run():
    # A single writer plays the part of the USB link. No demo input handlers.
    load = [0]*4
    stop = threading.Event()

    def feed():
        while not stop.wait(.10):
            server.parse_line(serial_line(load.copy()))

    httpd = server.make_server(0)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    threading.Thread(target=feed, daemon=True).start()
    url = 'http://127.0.0.1:%s' % httpd.server_port
    errors = []
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            page = browser.new_page()
            page.set_default_timeout(5000)
            page.on('pageerror', lambda exc: errors.append(str(exc)))
            page.goto(url+'/therapist')

            def button(label):
                return page.get_by_role('button', name=label, exact=True)

            def wait(text, timeout=7000):
                page.get_by_text(text, exact=True).first.wait_for(state='visible', timeout=timeout)

            def fits():
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')

            assert 'Demo mode' not in page.locator('body').inner_text()
            button('Add').click()
            page.get_by_label('Practice alias').fill('Robin')
            button('Add patient').click()
            button('Edit plan').click()
            page.get_by_label('Weekly goal agreed with patient').select_option('2')
            for name in ['Steady hold', 'Target trail', 'Side catch']:
                page.get_by_label(name+' duration').select_option('15')
            page.get_by_label('Side catch difficulty').select_option('1')
            button('Move Target trail up').click()
            button('Save plan').click()
            button('Open Robin’s routine').click()
            wait('3 exercises / 45 s of practice')
            for width in (320,390,600,1024,1366):
                page.set_viewport_size({'width':width,'height':820})
                fits()
            button('Start routine').click()
            wait('Getting ready')
            load[:] = [200000]*4
            wait('Move the dot left')
            load[:] = [220000,180000,220000,180000]
            wait('1 target')
            load[:] = [200000]*4
            wait('2 targets')
            wait('Take a break',20000)
            button('Start next').click()
            wait('Inside the ring · Hold steady')
            load[:] = [0]*4
            wait('Paused')
            expect(button('Resume')).to_be_disabled()
            load[:] = [200000]*4
            expect(button('Resume')).to_be_enabled()
            wait('Board ready. Resume when you and your therapist are ready.')
            button('Resume').click()
            wait('Inside the ring · Hold steady')
            wait('Take a break',20000)
            button('Start next').click()
            wait('Move the paddle left')
            load[:] = [220000,180000,220000,180000]
            wait('1 of 1 caught')
            wait('Routine complete',20000)
            wait('First routine complete')
            button('Hard').click()
            button('My progress').click()
            wait('1 of 2 practice days')
            wait('Personal bests')
            page.reload()
            wait('Hello, Robin')
            button('Therapist').click()
            page.get_by_label('Compare exercise and settings').select_option('catch/15/1')
            wait('Repeat these settings to compare results.')
            page.locator('summary').first.click()
            text=page.locator('main').inner_text()
            for expected in ['Hard','3 of 3 exercises completed','2 targets','1 pause','of 6 caught']:
                assert expected in text, text
            assert not re.search(r'\b(HX711|tare|CoP|load cell|mm/s)\b',text,re.I)
            page.get_by_label('Search patients').fill('Guest')
            page.locator('#roster button').click()
            wait('Your first practice will appear here.')
            page.get_by_label('Search patients').fill('Robin')
            page.locator('#roster button').click()
            button('Archive profile').click()
            button('Archive').click()
            button('Archived').click()
            button('Restore profile').click()
            wait('Open Robin’s routine')
            page.set_viewport_size({'width':320,'height':760})
            fits()
            assert not errors,errors
            browser.close()
    finally:
        stop.set()
        httpd.shutdown()
        httpd.server_close()


if __name__=='__main__':
    run()
    print('PASS supervised browser flow with synthetic serial input')
