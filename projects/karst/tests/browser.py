# SPDX-License-Identifier: GPL-3.0-only
"""Exercise the packaged work with Chromium, including loading without WebGL 2."""
from argparse import ArgumentParser
import os
from pathlib import Path
from shutil import which
import struct
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

ap = ArgumentParser(description=__doc__)
ap.add_argument('url', nargs='?', default='http://127.0.0.1:5198/')
ap.add_argument('--portable', type=Path, help='Read the single HTML document with networking offline')
ap.add_argument('--captures', type=Path, help='Save key views for inspection')
ap.add_argument('--software', action='store_true', help='Use Linux Mesa without a GPU')
ap.add_argument('--case', choices=['live','touch','fallback'], action='append')
args = ap.parse_args()
block_gl = """(()=>{
    const open = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(kind,...other) {
        return kind==='webgl2' ? null : open.call(this,kind,...other)
    };
})()"""


def verify(browser, case):
    phone = case=='touch'
    fallback = case=='fallback'
    w, h = (390,844) if phone else (1080,720)
    context = browser.new_context(viewport={'width':w,'height':h}, is_mobile=phone,
                                  has_touch=phone, reduced_motion='reduce',accept_downloads=True)
    page = context.new_page()
    errors, requests = [], []
    page.set_default_timeout(300000)
    page.on('pageerror',lambda e:errors.append(str(e)[:300]))
    page.on('response',lambda r: errors.append(str(r.status)+' '+r.url[:120]) if r.status>=400 else None)
    page.on('request',lambda r:requests.append(r.url[:120]) if r.url.startswith(('http:','https:','file:')) else None)
    wait=page.wait_for_function
    value=page.evaluate
    press=page.keyboard.press
    def click(selector):
        button=page.locator(selector)
        button.tap() if phone else button.click()
    def snap(name):
        if args.captures:
            args.captures.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(args.captures/(case+'-'+name+'.png')),animations='disabled')
    if args.portable:
        context.set_offline(True)
        if fallback:
            value(block_gl)
        page.set_content(args.portable.read_text(encoding='utf-8'),wait_until='domcontentloaded')
    else:
        if fallback:
            page.add_init_script(block_gl)
        page.goto(args.url,wait_until='domcontentloaded')
    wait("document.body.dataset.ready!==undefined")
    mode = value('document.body.dataset.wwMode')
    print(case,mode,flush=True)
    if fallback and mode=='poster':
        assert page.locator('#fallback').is_visible() and page.locator('#failure').is_visible()
        assert value('Boolean(movie.poster) && !movie.controls')
        snap('poster')
    elif fallback:
        assert mode=='recording' and page.locator('#fallback').is_visible()
        assert page.locator('#hud').is_hidden() and page.locator('#back-live').is_hidden()
        assert page.locator('#failure').is_visible()
        wait("movie.readyState>=2 || movie.error")
        assert value("!movie.error && movie.paused && Math.abs(movie.duration-30)<.01")
        value("movie.play()")
        wait("movie.currentTime>.2")
        value("movie.pause()")
        press('Escape')
        assert value("document.querySelector('#fallback').open")
        snap('paused')
        for width,height in [(360,740),(740,360)]:
            page.set_viewport_size(dict(width=width,height=height))
            assert value("""() => {
              const a=movie.getBoundingClientRect(), b=document.querySelector('.film-status a').getBoundingClientRect();
              return a.width>160 && a.x>=0 && b.bottom<=innerHeight+1 && b.top>a.bottom && a.top>=0;
            }""")
            snap(str(width))
        value("movie.currentTime=29.8")
        wait("!movie.seeking && movie.readyState>=2")
        assert value("!movie.error")
    else:
        assert mode=='live', errors
        wait("loading.hidden && play.getAttribute('aria-label')==='재생'")
        assert value("!document.querySelector('#tour, #full') && play.ariaPressed==='false'")
        assert page.locator('#next-fork').text_content()=='다음'
        assert value("river.offsetWidth===branch.offsetWidth && river.offsetWidth>0")
        snap('opening')
        assert value("sound.getAttribute('aria-pressed')==='false'")
        assert value("document.querySelector('#photo + #fullscreen + #settings')!==null")
        if value('document.fullscreenEnabled') and not phone:
            click('#fullscreen')
            wait("document.fullscreenElement && document.querySelector('#fullscreen').getAttribute('aria-label')==='전체 화면 종료'")
            click('#fullscreen')
            wait("!document.fullscreenElement && document.querySelector('#fullscreen').getAttribute('aria-label')==='전체 화면'")
        click('#settings')
        assert value("sound.getAttribute('aria-pressed')==='true'")
        wait("panel.open && !notes.hidden && prefs.hidden")
        assert not page.locator('#panel [data-label="full"]').count()
        assert page.locator('#note0 .targets button span').all_text_contents()==['본길로 이동','가까이 보기','곁길 자동 탐험']
        snap('notebook')
        click('#options')
        page.select_option('#quality','smooth')
        page.select_option('#speed','1.5')
        assert not page.locator('#panel [data-watch]').count()
        assert page.locator('#return').inner_text()=='경로 중앙으로'
        snap('settings')
        click('#close')
        wait("!panel.open")
        assert value("play.getAttribute('aria-label')==='재생'")
        if phone:
            test_touch(page,click,wait,value,snap)
        else:
            test_desktop(page,click,wait,value,snap,press)
    assert not errors, errors
    if args.portable:
        assert not requests,requests
    context.close()
    print(case,'passed',flush=True)


def test_touch(page,click,wait,value,snap):
    click('#location')
    click('article:first-child .observe')
    wait("water.textContent==='수심'")
    snap('swim')
    station=value("pin.style.left")
    click('#settings')
    click('#close')
    wait("!panel.open")
    assert value("water.textContent==='수심' && pin.style.left") == station
    click('#settings')
    click('#options')
    click('#return')
    wait("!panel.open && water.textContent==='첫 호수 기준'")
    assert value("pin.style.left") == station
    click('#stops button:first-child')
    wait("water.textContent==='첫 호수 기준'")
    click('#branch')
    wait("branch.getAttribute('aria-pressed')==='true' && play.getAttribute('aria-pressed')==='true'")
    click('#river')
    wait("river.getAttribute('aria-pressed')==='true'")
    cdp=page.context.new_cdp_session(page)
    def send(kind,points):
        cdp.send('Input.dispatchTouchEvent',dict(type=kind,touchPoints=[
            dict(id=i,x=x,y=y,radiusX=3,radiusY=3) for i,x,y in points]))
    send('touchStart',[(1,69,425),(2,268,518)])
    send('touchMove',[(1,78,351),(2,309,481)])
    wait("!walk.hidden && parseFloat(pin.style.left)>.08")
    snap('turn')
    send('touchEnd',[])
    wait("walk.hidden")
    rect=page.locator('#descend').bounding_box()
    h=value("parseFloat(height.textContent)")
    send('touchStart',[(3,rect['x']+19,rect['y']+19)])
    wait(f"parseFloat(height.textContent)<{h-.24}")
    send('touchEnd',[])
    click('#settings')
    click('#options')
    page.select_option('#language','ja')
    click('#hide')
    wait("!unhide.hidden")
    click('#unhide')
    for w,h in [(844,390),(320,568)]:
        page.set_viewport_size(dict(width=w,height=h))
        wait('world.clientWidth==='+str(w))
        assert value("""()=>['#location','#modes','#name','#toolbar','#profile','#junction','#depth-keys'].every(selector=>{
            const r=document.querySelector(selector).getBoundingClientRect();
            return r.x>=0 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
        })""")
        snap(str(w))


def test_desktop(page,click,wait,value,snap,press):
    page.locator('#world').focus()
    assert value("getComputedStyle(world).cursor.includes('image/svg')")
    press('ArrowRight')
    page.mouse.move(451,396)
    page.mouse.down()
    page.mouse.move(483,421,steps=3)
    page.mouse.up()
    press('KeyR')
    page.mouse.click(501,565)
    with TemporaryDirectory() as temporary:
        with page.expect_download() as photo:
            press('KeyC')
        path=Path(temporary)/'still.png'
        photo.value.save_as(path)
        data=path.read_bytes()
        assert len(data)>100000 and struct.unpack_from('>II',data,16)==(1920,1280)
    click('#play')
    wait("play.getAttribute('aria-pressed')==='true' && parseFloat(pin.style.left)>.1")
    press('Space')
    wait("play.getAttribute('aria-label')==='재생'")
    snap('pause')
    start=value("parseFloat(pin.style.left)")
    press('Escape')
    wait("panel.open && !notes.hidden && prefs.hidden")
    click('#origins summary')
    with TemporaryDirectory() as temporary:
        with page.expect_download() as credit:
            click('#notice')
        notice=Path(temporary)/'sources.md'
        credit.value.save_as(notice)
        assert notice.read_bytes()==(Path(__file__).resolve().parents[1]/'SOURCE_NOTICE.md').read_bytes()
    snap('credits')
    press('Escape')
    assert value("play.getAttribute('aria-label')==='재생'")
    page.locator('#world').focus()
    press('KeyT')
    wait("play.ariaPressed==='true'")
    page.keyboard.down('KeyW')
    wait("play.getAttribute('aria-pressed')==='false' && parseFloat(pin.style.left)>"+str(start+.05))
    page.keyboard.up('KeyW')
    page.mouse.move(451,396)
    page.mouse.wheel(0,210)
    wait("parseFloat(pin.style.left)>"+str(start+.65))
    press('KeyH')
    wait("document.body.classList.contains('quiet')")
    press('Escape')
    wait("!document.body.classList.contains('quiet')")
    for i in range(2,6):
        click('#location')
        click('article:nth-child('+str(i)+') h2 button')
        click('article:nth-child('+str(i)+') .observe')
        wait("document.querySelector('#number').textContent==='0"+str(i)+"'")
        if i==4:
            # Move the beam without dragging or travelling.
            def illuminate(x):
                page.mouse.move(x,292)
                return value("""async () => {
                  for(let n=0;n<3;n++)await new Promise(requestAnimationFrame);
                  const c=document.createElement('canvas');
                  c.width=90; c.height=60;
                  const ctx=c.getContext('2d');
                  ctx.drawImage(document.querySelector('#world'),0,0,90,60);
                  const red=x=>ctx.getImageData(x,17,16,16).data
                    .reduce((total,v,i)=>total+(i%4===0?v:0),0)/256;
                  return [red(15),red(59)];
                }""")
            left=illuminate(276)
            snap('lamp-left')
            right=illuminate(804)
            snap('lamp-right')
            print('pointer beam on left and right',left,right,flush=True)
            assert left[0]>right[0]+2 and right[1]>left[1]+2
            press('KeyL')
            wait("lamp.getAttribute('aria-pressed')==='false'")
            assert value("getComputedStyle(world).cursor==='grab'")
            assert value("Math.abs(Number(extent.getAttribute('width'))-parseFloat(pin.style.left)*4.8)<.002")
        snap('point'+str(i))
    assert value("water.textContent==='수심'")
    press('KeyL')
    page.locator('#world').focus()
    press('Space')
    press('KeyM')
    wait("sound.getAttribute('aria-pressed')==='false'")
    press('Home')
    wait("place.textContent==='천창 호수'")
    press('KeyB')
    wait("branch.getAttribute('aria-pressed')==='true' && play.getAttribute('aria-pressed')==='true'")
    assert value("parseFloat(pin.style.left)<3 && branch.textContent==='고사리 굴'")
    assert value("sound.getAttribute('aria-pressed')==='false'")
    snap('fork')
    press('KeyM')
    wait("sound.getAttribute('aria-pressed')==='true'")
    click('#settings')
    click('#options')
    page.select_option('#language','en')
    click('#reset')
    wait("place.textContent==='Skylight Lake'")
    assert value("water.textContent==='From lake 1'")
    # Pick the orange arc, then return to the main river at the same station.
    box=page.locator('#profile').bounding_box()
    page.mouse.click(box['x']+box['width']*28/230,box['y']+box['height']*5/62)
    wait("place.textContent==='Fern Grotto' && parseFloat(pin.style.top)<14")
    assert value("Math.abs(Number(extent.getAttribute('width'))-parseFloat(pin.style.left)*4.8)<.002")
    snap('picked')
    page.mouse.click(box['x']+box['width']*28/230,box['y']+box['height']*.5)
    wait("place.textContent==='Skylight Lake' && parseFloat(pin.style.top)>45")
    press('Escape')
    wait("panel.open && !notes.hidden")
    click('article:nth-child(3) h2 button')
    click('#note2 .bank')
    wait("!panel.open && play.ariaPressed==='true' && place.textContent==='Ivory Spires'")
    click('#play')
    wait("play.ariaPressed==='false'")
    still=value('pin.style.left')
    page.wait_for_timeout(450)
    assert value('pin.style.left')==still
    press('KeyN')
    click('#note2 .jump')
    wait("place.textContent==='The Cataract' && play.ariaPressed==='false'")


if __name__=='__main__':
    flags=['--enable-webgl','--ignore-gpu-blocklist','--disable-dev-shm-usage','--disable-extensions']
    if args.software:
        flags+=['--use-gl=angle','--use-angle=gl-egl','--enable-gpu']
        os.environ.update(EGL_PLATFORM='surfaceless',LIBGL_ALWAYS_SOFTWARE='true')
    with sync_playwright() as pl:
        browser=pl.chromium.launch(executable_path=which('chromium') or which('google-chrome'), args=flags)
        try:
            for name in args.case or ['fallback','live','touch']:
                verify(browser,name)
        finally:
            browser.close()
