# adds the new English texts and their translations beside the old ones
import json
R='/home/user/ignite-website/src/translate/courses/'
u=json.load(open('/home/user/w/upd_courses.json'))
t=json.load(open(R+'texts.json'))
where={}
for k in u['es']:
    c=[]
    if k.startswith('Everyone does'): c=['11','16','25']
    elif k.startswith('Answer all') or k.startswith('To start') or k.startswith('Want some') or 'Leadership Next' in k: c=['11']
    elif k.startswith('Optional challenge: complete'): c=['25']
    elif any(w in k for w in ('broken record','picture cards','intent vs','picture checklist','Ella','green-flag','digital bound','digital-bound','Boundaries in Action','Playbook')): c=['25']
    else: c=['16']
    for x in c:
        if k not in t['courses'][x]: t['courses'][x].append(k)
def dump(o,f):
    s=open(f).read(); json.dump(o,open(f,'w'),ensure_ascii=False,indent=0)
    if s.endswith('\n'): open(f,'a').write('\n')
dump(t,R+'texts.json')
for l in u:
    d=json.load(open(R+l+'.json')); d.update(u[l]); dump(d,R+l+'.json')
