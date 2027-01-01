import {key,plain} from './key.mjs'; import {readFileSync,writeFileSync} from 'node:fs';
const d=JSON.parse(readFileSync('new/in.json'));const X=JSON.parse(readFileSync('new/enfix.json')); const marks=t=>(t.match(/\{\w+\}/g)??[]).sort().join(); let bad=0,tot=0;
for(const l in d.t){const T=d.t[l]; for(const c in d.courses){const o={};
 for(const e of d.courses[c]){const w=T[e]; if(!w)continue; if(marks(w)!==marks(e)||w.split('¦').length!==e.split('¦').length){bad++;console.log(l,c,e.slice(0,80),'|',w.slice(0,80));continue} if(w!==e)o[key(e)]=w}
 for(const [e,k] of Object.entries(d.unlinked)) if(d.courses[c].includes(k)&&T[k]) o[key(e)]=l==='th'?T[k].replaceAll('¦',''):plain(T[k]);
 for(const f of X.fix) if(f[1].includes(c)&&X.tr[l][f[3]]) o[key(f[3])]=X.tr[l][f[3]];
 const s=JSON.stringify(o);tot+=s.length;writeFileSync(`new/f/${l}-c${c}-2.json`,s)}}
console.log('bad',bad,'bytes',tot)
const ov=JSON.parse(readFileSync('/home/user/data/ov.json'));for(const l in X.tr) if(!d.t[l]) for(const e in X.tr[l]) (ov[l]??={})[key(e)]=X.tr[l][e];
writeFileSync('new/f/ov-2.json',JSON.stringify(ov));console.log('ov',Object.keys(ov.es).length);