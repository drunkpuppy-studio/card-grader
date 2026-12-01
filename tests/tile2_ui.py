import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}, device_scale_factor=2); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8768/pregrade.html'); await pg.wait_for_timeout(800)
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick','/tmp/wear.png'); await pg.wait_for_timeout(2500)
        vis = lambda ids: asyncio.gather(*[pg.is_visible(i) for i in ids])
        ids=['#rv-outline','#ol-retake','#ol-cancel','#ol-apply','#rv-next','#rv-retake','#rv-reset']
        print('outline step', dict(zip(ids, await vis(ids))))
        await pg.click('#ctb-0'); await pg.wait_for_timeout(200)
        # pinch out around a point lower-right of the tile centre, then slide down (pan along the left edge)
        await pg.evaluate('''() => { const c=document.querySelector('#ct-0'), r=c.getBoundingClientRect(), mx=r.x+r.width*0.3, my=r.y+r.height*0.75;
          const ev=(t,id,x,y)=>c.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch'}));
          ev('pointerdown',11,mx-15,my); ev('pointerdown',12,mx+15,my); ev('pointermove',11,mx-60,my); ev('pointermove',12,mx+60,my);
          ev('pointermove',11,mx-60,my-40); ev('pointermove',12,mx+60,my-40); ev('pointerup',11,mx-60,my-40); ev('pointerup',12,mx+60,my-40); }''')
        await pg.wait_for_timeout(200)
        print('tile view', await pg.evaluate('JSON.stringify(rv.tileV[0])'))
        await pg.locator('.ctiles').screenshot(path='t2_tiles.png')
        await pg.locator('.stepnav').screenshot(path='t2_nav_ol.png')
        await pg.click('#ol-apply'); await pg.wait_for_timeout(800)
        print('borders step', dict(zip(ids, await vis(ids))))
        await pg.locator('.stepnav').screenshot(path='t2_nav_bd.png')
        await pg.click('#rv-outline'); await pg.wait_for_timeout(400)
        print('after ‹ Corners:', await pg.inner_text('#nav-title'), dict(zip(ids, await vis(ids))))
        print(errs); await b.close()
asyncio.run(main())
