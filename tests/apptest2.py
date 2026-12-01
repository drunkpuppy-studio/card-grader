import asyncio, json
from playwright.async_api import async_playwright
LIST=[{"id":"sv10-041","localId":"041","name":"Kilowattrel","image":"https://assets.tcgdex.net/en/sv/sv10/041"},{"id":"sv02-077","localId":"077","name":"Kilowattrel","image":"https://assets.tcgdex.net/en/sv/sv02/077"}]
CARD={"id":"sv10-041","_x":1,"name":"Kilowattrel","localId":"041","set":{"name":"Destined Rivals","cardCount":{"official":182}},"pricing":{"tcgplayer":{"updated":"2026-11-21T08:00:00.000Z","unit":"USD","normal":{"lowPrice":0.05,"midPrice":0.2,"highPrice":2,"marketPrice":12.40},"reverse":{"marketPrice":0.45}},"cardmarket":{"updated":"2026-11-21T02:00:00.000Z","unit":"EUR","avg":0.1,"trend":0.12,"avg30":0.11}}}
PCS={"status":"success","products":[{"id":"9999","product-name":"Kilowattrel #41","console-name":"Pokemon Destined Rivals"}]}
PCP={"status":"success","id":"9999","product-name":"Kilowattrel #41","console-name":"Pokemon Destined Rivals","loose-price":18,"cib-price":250,"new-price":400,"graded-price":900,"box-only-price":1500,"manual-only-price":3200,"bgs-10-price":5000,"condition-17-price":2600,"condition-18-price":2400,"condition-19-price":4000,"condition-20-price":9000,"condition-21-price":2800}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR '+str(e)))
        async def tcg(route):
            u=route.request.url
            body = CARD if '/cards/' in u else LIST
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers={'access-control-allow-origin':'*'})
        async def pc(route):
            u=route.request.url
            await route.fulfill(status=200, content_type='application/json', body=json.dumps(PCS if '/api/products' in u else PCP), headers={'access-control-allow-origin':'*'})
        await pg.route('https://api.tcgdex.net/**', tcg); await pg.route('https://www.pricecharting.com/api/**', pc)
        await pg.route('https://assets.tcgdex.net/**', lambda r: r.fulfill(status=404))
        await pg.goto('http://127.0.0.1:8768/pregrade.html'); await pg.wait_for_timeout(1200)
        T = lambda: pg.inner_text('#nav-title')
        print('start:', await T(), '| empty shown', not await pg.is_hidden('#b-empty'))
        await pg.screenshot(path='a_binder_empty.png')
        # grade: tab
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(500)
        print('tab grade ->', await T(), '| back label', await pg.inner_text('#nav-back-label'), '| tabs visible', await pg.is_visible('#tabs'))
        await pg.set_input_files('#f-pick','photo.jpg'); await pg.wait_for_timeout(2500)
        print('photo ->', await T())
        await pg.click('#nav-back'); await pg.wait_for_timeout(400); print('back ->', await T())
        await pg.click('#nav-back'); await pg.wait_for_timeout(400); print('back ->', await T(), '(home)')
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(500)
        await pg.set_input_files('#f-pick','photo.jpg'); await pg.wait_for_timeout(2500)
        await pg.click('#ol-apply'); await pg.wait_for_timeout(800); print('apply ->', await T())
        await pg.click('#nav-back'); await pg.wait_for_timeout(400); print('back ->', await T())
        await pg.click('#ol-apply'); await pg.wait_for_timeout(500)
        await pg.click('#rv-next'); await pg.wait_for_timeout(400); print('next ->', await T())
        await pg.go_back(); await pg.wait_for_timeout(500); print('browser back ->', await T())
        await pg.click('#rv-next'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick','photo.jpg'); await pg.wait_for_timeout(2500)
        await pg.click('#ol-apply'); await pg.wait_for_timeout(600)
        print('back borders btn:', await pg.inner_text('#rv-next'))
        await pg.click('#rv-next'); await pg.wait_for_timeout(1000); print('results ->', await T(), '| save:', await pg.inner_text('#save'))
        await pg.click('#nav-back'); await pg.wait_for_timeout(400); print('back from results ->', await T())
        await pg.click('#rv-next'); await pg.wait_for_timeout(800)
        # price: link + prices without key
        await pg.fill('#cardname', 'Kilowattrel'); await pg.fill('#ps-num', '041'); await pg.click('#ps-go'); await pg.wait_for_timeout(600)
        print('picks:', await pg.locator('.pick').count(), '|', (await pg.inner_text('#ps-out'))[:200])
        print(errs[-3:])
        await pg.locator('.pick').first.click(); await pg.wait_for_timeout(800)
        print('price (free):', (await pg.inner_text('#price-body')).replace('\n',' | ')[:900])
        await pg.locator('#price-body').screenshot(path='a_price.png')
        await pg.click('#save'); await pg.wait_for_timeout(1500); print('saved ->', await T(), '| save:', await pg.inner_text('#save'), '| toast:', await pg.inner_text('#toast'))
        await pg.screenshot(path='a_card.png', full_page=False)
        await pg.click('#nav-back'); await pg.wait_for_timeout(800)
        print('binder:', await T(), '|', await pg.inner_text('#b-stats'), '| pockets filled', await pg.locator('.pocket.filled').count())
        await pg.screenshot(path='a_binder.png')
        # settings: add key, reopen card, refresh prices
        await pg.click('#tabs button[data-tab="prefs"]'); await pg.wait_for_timeout(400)
        await pg.fill('#pc-token','TESTKEY'); await pg.click('#pc-save'); print('prefs:', await T(), '|', await pg.inner_text('#pc-status'), '|', await pg.inner_text('#data-status'))
        await pg.click('#tabs button[data-tab="binder"]'); await pg.wait_for_timeout(600)
        await pg.locator('.pocket.filled').first.click(); await pg.wait_for_timeout(2500)
        print('reopen ->', await T(), '| lines F', await pg.evaluate("JSON.stringify(Object.values(state.sides.front.b).map(v=>+(v/10).toFixed(2)))"))
        await pg.click('#price-refresh'); await pg.wait_for_timeout(1000)
        print('price (key):', (await pg.inner_text('#price-body')).replace('\n',' | ')[:420])
        # edit lines from a saved card then come back and save
        await pg.click('#edit-front'); await pg.wait_for_timeout(800); print('edit ->', await T(), '| btn', await pg.inner_text('#rv-next'))
        await pg.click('#nudge-plus'); await pg.click('#rv-next'); await pg.wait_for_timeout(800); print('updated ->', await T(), '| save:', await pg.inner_text('#save'))
        await pg.click('#nav-back'); await pg.wait_for_timeout(400); print('unsaved prompt:', await pg.is_visible('#sheet'), await pg.inner_text('#sheet-text'))
        await pg.click('#sheet-cancel'); await pg.click('#save'); await pg.wait_for_timeout(1500); print('save:', await pg.inner_text('#save'))
        await pg.screenshot(path='a_card2.png', full_page=True)
        await pg.click('#delete-card'); await pg.wait_for_timeout(200); await pg.click('#sheet-ok'); await pg.wait_for_timeout(800)
        print('after delete ->', await T(), '|', await pg.inner_text('#b-stats'))
        print(errs); await b.close()
asyncio.run(main())
