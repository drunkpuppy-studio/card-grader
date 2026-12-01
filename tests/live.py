import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-video-capture=/home/claude/grader/cam.mjpeg'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, permissions=['camera'])
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and 'TUNNEL' not in m.text else None)
        await pg.goto('http://127.0.0.1:8768/pregrade.html'); await pg.wait_for_timeout(1200)
        await pg.click('#start')
        for i in range(60):
            await pg.wait_for_timeout(100)
            if not await pg.is_hidden('#review'): print('auto-captured after ~%.1fs'%((i+1)*0.1)); break
            if i in (1,3): print('say:', await pg.inner_text('#say'), '| checks:', (await pg.inner_text('#checks')).replace('\n',' '))
            if i==3: await pg.screenshot(path='d_live.png')
        print('live visible was', 'review' if not await pg.is_hidden('#review') else 'capture')
        if not await pg.is_hidden('#review'):
            print('stage', await pg.inner_text('#rv-stage'))
            await pg.click('#ol-apply'); await pg.wait_for_timeout(600)
            print('readout', (await pg.inner_text('#readout')).replace('\n',' '))
        print(errs)
        await b.close()
asyncio.run(main())
