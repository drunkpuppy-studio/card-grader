import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://127.0.0.1:8768/index.html'); await pg.wait_for_timeout(800)
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick', sys.argv[1]); await pg.wait_for_timeout(2500)
        q0 = await pg.evaluate('JSON.stringify(rv.olQuad)')
        await pg.evaluate('rv.olQuad[2][0]+=9; rv.olQuad[2][1]-=7; rv.olQuad[0][0]-=6; drawReview()')
        await pg.click('#ol-snap'); await pg.wait_for_timeout(500)
        q1 = await pg.evaluate('JSON.stringify(rv.olQuad)')
        import json; a=json.loads(q0); c=json.loads(q1)
        print('corner error after snap (px):', [round(((a[i][0]-c[i][0])**2+(a[i][1]-c[i][1])**2)**.5,2) for i in range(4)])
        await pg.click('#ol-apply'); await pg.wait_for_timeout(800)
        for lid in ['oL','iL','oR','iB']:
            v0 = await pg.evaluate(f"linePos(cur(),'{lid}')")
            await pg.evaluate(f"rv.sel='{lid}'; setLine(cur(),'{lid}', linePos(cur(),'{lid}')+4); drawReview()")
            await pg.click('#nudge-snap'); await pg.wait_for_timeout(200)
            v1 = await pg.evaluate(f"linePos(cur(),'{lid}')")
            await pg.evaluate(f"rv.sel='{lid}'; setLine(cur(),'{lid}', linePos(cur(),'{lid}')-5); drawReview()")
            await pg.click('#nudge-snap'); await pg.wait_for_timeout(200)
            v2 = await pg.evaluate(f"linePos(cur(),'{lid}')")
            print(lid, 'auto', round(v0,2), '| moved +0.4mm then snap', round(v1,2), '| moved -0.5mm then snap', round(v2,2), '| diff mm', round((v1-v0)/10,3), round((v2-v0)/10,3))
        print(errs); await b.close()
asyncio.run(main())
