import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.route('**/api.tcgdex.net/**', lambda r: r.fulfill(status=200, body='[]', headers={'content-type':'application/json'}))
        await pg.goto('http://127.0.0.1:8768/pregrade.html'); await pg.wait_for_timeout(800)
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick','/tmp/c60.png'); await pg.wait_for_timeout(2500)
        await pg.click('#ol-apply'); await pg.wait_for_timeout(800)
        print('readout', (await pg.inner_text('#readout')).replace('\n',' ')[:160])
        await pg.click('#rv-next'); await pg.wait_for_timeout(600)
        await pg.click('#skip-back'); await pg.wait_for_timeout(1500)
        print('title', await pg.inner_text('#nav-title'), '| banner visible', await pg.is_visible('#bl'))
        if await pg.is_visible('#bl'):
            await pg.locator('#bl').screenshot(path='bl.png'); print(await pg.inner_text('#bl'))
        print(errs); await b.close()
asyncio.run(main())
