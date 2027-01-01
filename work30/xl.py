import json,openpyxl,os,sys
d=json.load(open('new/kahoots.json'))
for L in d:
    os.makedirs(f'new/xlsx/{L}',exist_ok=True)
    for i,k in d[L].items():
        w=openpyxl.Workbook();s=w.active;s.title='Sheet1'
        s['B2']='Quiz template'
        for c,h in enumerate(['','Question - max 120 characters','Answer 1 - max 75 characters','Answer 2 - max 75 characters','Answer 3 - max 75 characters','Answer 4 - max 75 characters','Time limit (sec) – 5, 10, 20, 30, 60, 90, 120, or 240 secs','Correct answer(s) - choose at least one'],1): s.cell(8,c,h or None)
        for r,(q,a,t,ok) in enumerate(k['q'],9):
            for c,x in enumerate([r-8,q]+a+['']*(4-len(a))+[t,','.join(map(str,ok))],1):
                e=s.cell(r,c,x if x!='' else None)
                if isinstance(x,str): e.data_type='s' if x else 'n'; e.number_format='@'
        w.save(f'new/xlsx/{L}/{i[:8]}.xlsx')
