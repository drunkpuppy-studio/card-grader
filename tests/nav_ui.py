import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8768/pregrade.html'); await pg.wait_for_timeout(800)
        t = lambda: pg.inner_text('#nav-title')
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick','/tmp/wear.png'); await pg.wait_for_timeout(2500); print('photo ->', await t())
        await pg.click('#nav-back'); await pg.wait_for_timeout(400); print('back ->', await t())
        await pg.click('#nav-back'); await pg.wait_for_timeout(400); print('back ->', await t(), '| binder visible', await pg.is_visible('#binder'))
        # retake path keeps photo
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick','/tmp/wear.png'); await pg.wait_for_timeout(2500)
        await pg.click('#ol-retake'); await pg.wait_for_timeout(400); print('retake ->', await t())
        await pg.click('#nav-back'); await pg.wait_for_timeout(400); print('back (from retake) ->', await t())
        # browser back twice
        await pg.go_back(); await pg.wait_for_timeout(400); print('browser back ->', await t())
        await pg.go_back(); await pg.wait_for_timeout(400); print('browser back ->', await t(), '| binder visible', await pg.is_visible('#binder'))
        print(errs); await b.close()
asyncio.run(main())
