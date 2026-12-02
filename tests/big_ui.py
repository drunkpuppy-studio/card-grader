import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8768/index.html'); await pg.wait_for_timeout(800)
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick', '/tmp/big.jpg'); await pg.wait_for_timeout(6000)
        print('working image', await pg.evaluate('cur().img.width+"x"+cur().img.height'), 'px/mm', await pg.evaluate('CV.quadStats(cur().quad).pxPerMm.toFixed(1)'))
        await pg.click('#ol-apply'); await pg.wait_for_timeout(1500)
        print((await pg.inner_text('#readout')).replace('\n',' ')[:200])
        print(errs); await b.close()
asyncio.run(main())
