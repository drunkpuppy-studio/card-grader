import asyncio, json, os, re
from playwright.async_api import async_playwright
NM='/home/claude/ocrtest/node_modules/'
async def cdn(route):
    u=route.request.url
    if 'tesseract.min.js' in u: p=NM+'tesseract.js/dist/tesseract.min.js'
    elif 'worker.min.js' in u: p=NM+'tesseract.js/dist/worker.min.js'
    elif 'tesseract.js-core' in u: p=NM+'tesseract.js-core/'+u.split('/')[-1]
    elif 'eng.traineddata' in u: p=NM+'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'
    else: print('CDN?',u); return await route.abort()
    ct='application/wasm' if p.endswith('.wasm') else 'application/javascript' if p.endswith('.js') else 'application/octet-stream'
    await route.fulfill(status=200, body=open(p,'rb').read(), headers={'content-type':ct,'access-control-allow-origin':'*'})
seen=[]
async def tcg(route):
    u=route.request.url; seen.append(u)
    if '/cards?localId=050' in u: body=[{'id':'swsh4-050','localId':'050','name':'Raikou','image':''},{'id':'sv1-050','localId':'050','name':'Pikachu','image':''},{'id':'cc30-050','localId':'050','name':'Raikou','image':''}]
    elif '/cards?name=' in u and 'raikou' in u.lower(): body=[{'id':'swsh4-050','localId':'050','name':'Raikou','image':''},{'id':'swsh12-055','localId':'055','name':'Raikou','image':''},{'id':'cc30-050','localId':'050','name':'Raikou','image':''}]
    elif '/cards/swsh4-050' in u: body={'id':'swsh4-050','name':'Raikou','set':{'id':'swsh4','name':'Vivid Voltage','cardCount':{'official':185,'total':203}}}
    elif '/cards/cc30-050' in u: body={'id':'cc30-050','name':'Raikou','set':{'id':'cc30','name':'30th Celebration: Classic Collection','cardCount':{'official':30,'total':30}}}
    elif '/cards?name=' in u and 'gengar' in u.lower(): body=[{'id':'m30-090','localId':'090','name':'Gengar ex','image':''}]
    elif '/cards/m30-090' in u: body={'id':'m30-090','name':'Gengar ex','set':{'id':'m30','name':'30th Celebration','cardCount':{'official':128}}}
    elif '/cards?name=' in u and 'ultra' not in u.lower() and 'jolteon' not in u.lower(): body=[]
    elif '/cards?name=' in u and 'jolteon' in u.lower(): body=[{'id':'sv10-032','localId':'032','name':'Jolteon','image':''},{'id':'swsh7-043','localId':'043','name':'Jolteon','image':''}]
    elif '/cards/sv10-032' in u: body={'id':'sv10-032','name':'Jolteon','set':{'id':'sv10','name':'Test Set','cardCount':{'official':103}},'pricing':{'tcgplayer':{'updated':'2026-11-20','normal':{'marketPrice':0.5}}}}
    elif '/cards?name=' in u:
        body=[{'id':'cel30-128','localId':'128','name':'Ultra Ball','image':''},{'id':'swsh1-186','localId':'186','name':'Ultra Ball','image':''},{'id':'xyz-128','localId':'128','name':'Ultra Ball','image':''}]
    elif '/cards/xyz-128' in u: body={'id':'xyz-128','set':{'id':'xyz','name':'Other','cardCount':{'official':99}}}
    elif '/cards/cel30-128' in u: body={'id':'cel30-128','name':'Ultra Ball','set':{'id':'cel30','name':'30th Celebration','cardCount':{'official':128}},'pricing':{'tcgplayer':{'updated':'2026-11-20','holofoil':{'marketPrice':3.1}}}}
    else: body=[]
    await route.fulfill(status=200, body=json.dumps(body), headers={'content-type':'application/json'})
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        pg = await b.new_page(viewport={'width':390,'height':844}); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('console '+m.text) if m.type=='error' else None)
        await pg.route('**/cdn.jsdelivr.net/**', cdn); await pg.route('**/api.tcgdex.net/**', tcg)
        await pg.goto('http://127.0.0.1:8768/pregrade.html'); await pg.wait_for_timeout(800)
        await pg.click('#tabs button[data-tab="grade"]'); await pg.wait_for_timeout(400)
        await pg.set_input_files('#f-pick',__import__('sys').argv[1]); await pg.wait_for_timeout(2500)
        await pg.click('#ol-apply'); await pg.wait_for_timeout(600); await pg.click('#rv-next'); await pg.wait_for_timeout(600)
        await pg.click('#skip-back'); await pg.wait_for_timeout(1000)
        for i in range(40):
            await pg.wait_for_timeout(500)
            st = await pg.evaluate('state.idTried')
            if st and st!='busy': break
        print('idTried', st, 'guess', await pg.evaluate('JSON.stringify(state.idGuess)'))
        await pg.locator('#price-body').screenshot(path='/tmp/multi.png')
        print('ref', await pg.evaluate('JSON.stringify(state.ref)'), '| name', await pg.input_value('#cardname'))
        print('tcgdex calls', [re.sub('https://api.tcgdex.net/v2/en','',u) for u in seen])
        print(errs[:5]); await b.close()
asyncio.run(main())
