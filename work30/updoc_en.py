import re
def en(k):
    if k=='Challenge (grades 6–8)' or k=='Grades 6–8': return 'Challenge (optional)'
    if k in('Extra support (grades 4–5)','Grades 4–5'): return 'Extra support (optional)'
    if 'Leadership Next' in k: return k.replace(' (grades 6–8)','')
    if k.startswith('5. Grades'): return '5. Part 7 is optional. You can skip'+k.split('you can skip')[1]
    if k.startswith('All six'): return 'All six parts are included (Part 7 is optional)'
    if k.endswith('(grades 6–8)'): return k.replace('(grades 6–8)','(optional)')
    k=k.replace("if I'm in grades 4–5",'if I used the Extra support').replace('Grades 4–5:','With Extra support:').replace('grades 4–5:','with Extra support:')
    return k.replace('grades 4–5 can skip','with Extra support, you can skip')
