import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        await pg.route('**/api.tcgdex.net/**', lambda r: r.fulfill(status=200, body='[]', headers={'content-type':'application/json'}))
        await pg.goto('http://127.0.0.1:8768/pregrade.html'); await pg.wait_for_timeout(800)
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick','/tmp/wear.png'); await pg.wait_for_timeout(2500)
        await pg.click('#ol-apply'); await pg.wait_for_timeout(800)
        await pg.click('#rv-next'); await pg.wait_for_timeout(800)   # to back
        # skip back: use same photo
        await pg.set_input_files('#f-pick','/tmp/wear.png'); await pg.wait_for_timeout(2500)
        await pg.click('#ol-apply'); await pg.wait_for_timeout(800)
        await pg.click('#rv-next'); await pg.wait_for_timeout(1500)
        print('stage', await pg.inner_text('#nav-title'))
        print('savebar hidden before save:', await pg.is_hidden('#savebar'), await pg.inner_text('#save'))
        await pg.locator('#defects').screenshot(path='d_defects.png')
        await pg.fill('#cardname','Test card'); await pg.click('#save'); await pg.wait_for_timeout(1500)
        print('after save: savebar hidden', await pg.is_hidden('#savebar'), '| tag:', await pg.inner_text('#ch-saved'), await pg.is_visible('#ch-saved'))
        await pg.click('#defects .defect button[data-v="0"]'); await pg.wait_for_timeout(500)
        print('after change: savebar hidden', await pg.is_hidden('#savebar'), await pg.inner_text('#save'), '| tag visible', await pg.is_visible('#ch-saved'))
        await pg.screenshot(path='d_change.png')
        print(errs); await b.close()
asyncio.run(main())
