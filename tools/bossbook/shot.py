import json,re,os,sys,base64
from playwright.sync_api import sync_playwright
D=os.path.dirname(os.path.abspath(__file__))+'/'; idx=json.load(open(D+'project/canvas.json'))
faces=''
for fam,pkg,ws in (('Alegreya Sans','alegreya-sans',(400,500,700,800)),('Alegreya SC','alegreya-sc',(800,))):
    for w in ws:
        for st in (('normal','italic') if w==400 and pkg=='alegreya-sans' else ('normal',)):
            f=D+'node_modules/@fontsource/%s/files/%s-latin-%d-%s.woff2'%(pkg,pkg,w,st)
            faces+="@font-face{font-family:'%s';font-weight:%d;font-style:%s;src:url(data:font/woff2;base64,%s)}"%(fam,w,st,base64.b64encode(open(f,'rb').read()).decode())
os.makedirs(D+'shots',exist_ok=True)
want=sys.argv[1:]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome'); pg=b.new_page(viewport={'width':816,'height':1056})
    for f in idx['order']:
        if want and f[:-8] not in want: continue
        s=open(D+'project/'+f).read(); css=re.search(r'<style>(.*?)</style>',s,re.S).group(1); body=re.search(r'</helmet>(.*?)</x-dc>',s,re.S).group(1)
        pg.set_content('<!doctype html><meta charset=utf-8><style>'+faces+css+'</style>'+body); pg.evaluate('document.fonts.ready')
        r=pg.evaluate('''()=>{const P=document.querySelector('.pg'),ft=document.querySelector('.foot').getBoundingClientRect().top;let m=0,o=[];[...P.children].forEach(e=>{if(!e.classList.contains('foot'))m=Math.max(m,e.getBoundingClientRect().bottom)});P.querySelectorAll('*').forEach(e=>{const q=e.getBoundingClientRect();if(q.right>774)o.push(e.className||e.tagName)});return [Math.round(ft-m),o.slice(0,4)]}''')
        print(f[:-8],'spare',r[0],r[1] or ''); pg.locator('.pg').screenshot(path=D+'shots/'+f[:-8]+'.png')
