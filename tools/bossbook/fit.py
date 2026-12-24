import json,subprocess,re
idx=json.load(open('project/canvas.json')); names=[f[:-8] for f in idx['order']]
best={}; todo=names
for lv in range(6):
    json.dump({**best,**{n:lv for n in todo}},open('fit.json','w')); subprocess.run(['node','build.js'],check=True,stdout=subprocess.DEVNULL)
    out=subprocess.run(['python3','shot.py']+todo,capture_output=True,text=True).stdout
    sp={m[0]:(int(m[1]),m[2]) for m in re.findall(r'(\S+) spare (-?\d+)(.*)',out)}
    for n in list(todo):
        if sp[n][0]>=8 and '[' not in sp[n][1]: best[n]=lv
    todo=[n for n in todo if n not in best]
    if lv==5: print('unfit',{n:sp[n] for n in todo})
    if not todo: break
json.dump({**best,**{n:5 for n in todo}},open('fit.json','w')); subprocess.run(['node','build.js'])
print(best); print(subprocess.run(['python3','shot.py'],capture_output=True,text=True).stdout)
