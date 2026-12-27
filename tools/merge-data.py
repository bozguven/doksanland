# Several shifts and threads push the calendar at the same time. After a `git pull` that ends in a conflict in campaign.json or visuals.json:
#   python3 tools/merge-data.py && git add -A && git commit --no-edit && git push
# Joins both sides post by post and field by field. Where both changed the same field ours stays, and it is printed: look at it.
import json,subprocess
def g(ref,f): return json.loads(subprocess.check_output(['git','show',f'{ref}:{f}']))
base=subprocess.check_output(['git','merge-base','HEAD','MERGE_HEAD'],text=True).strip()
def m3(b,o,t,log):
    B={x['id']:x for x in b};O={x['id']:x for x in o};T={x['id']:x for x in t};out=[]
    for k in [x['id'] for x in t]+[x['id'] for x in o if x['id'] not in T]:
        bb,oo,tt=B.get(k),O.get(k),T.get(k)
        if oo is None: 
            if bb is None: out.append(tt)
            continue
        if tt is None:
            if bb is None: out.append(oo)
            continue
        r={}
        for f in list(dict.fromkeys([*tt,*oo])):
            x,y,z=[(d or {}).get(f,'\0') for d in(bb,oo,tt)]
            ok=y==x or z==x or y==z;v=z if y==x else y
            if not ok: log.append((k,f,y,z))
            if v!='\0': r[f]=v
        out.append(r)
    return out
D='clients/doksanland/';log=[]
o,t=g('HEAD',D+'campaign.json'),g('MERGE_HEAD',D+'campaign.json');b=g(base,D+'campaign.json')
t['items']=m3(b['items'],o['items'],t['items'],log);open(D+'campaign.json','w').write(json.dumps(t,ensure_ascii=False,indent=2)+'\n')
v=m3(*(g(r,D+'visuals.json') for r in(base,'HEAD','MERGE_HEAD')),log);open(D+'visuals.json','w').write(json.dumps(v,ensure_ascii=False,indent=1))
for l in log: print("BOTH CHANGED", str(l)[:400])
