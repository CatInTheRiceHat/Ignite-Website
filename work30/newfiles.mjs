import {key,plain} from './key.mjs'; import {readFileSync,writeFileSync} from 'node:fs';
const d=JSON.parse(readFileSync('new/in.json')); const marks=t=>(t.match(/\{\w+\}/g)??[]).sort().join(); let bad=0,tot=0;
for(const l in d.t){const T=d.t[l]; for(const c in d.courses){const o={};
 for(const e of d.courses[c]){const w=T[e]; if(!w)continue; if(marks(w)!==marks(e)||w.split('¦').length!==e.split('¦').length){bad++;console.log(l,c,e.slice(0,80),'|',w.slice(0,80));continue} if(w!==e)o[key(e)]=w}
 for(const [e,k] of Object.entries(d.unlinked)) if(d.courses[c].includes(k)&&T[k]) o[key(e)]=l==='th'?T[k].replaceAll('¦',''):plain(T[k]);
 const s=JSON.stringify(o);tot+=s.length;writeFileSync(`new/f/${l}-c${c}-2.json`,s)}}
console.log('bad',bad,'bytes',tot)
