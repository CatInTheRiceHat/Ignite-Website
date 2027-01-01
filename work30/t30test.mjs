import {readFileSync} from 'node:fs';import vm from 'node:vm';
const ctx={};vm.createContext(ctx);vm.runInContext(readFileSync('build30.gs','utf8')+';this.turn30_=turn30_;this.sq=sq30_;this.join=join30_',ctx);
const rows=JSON.parse(readFileSync('new/T30.json'));const h=rows[0];
for(const L of ['pt','th','ar','fr']){const T={};const c=h.indexOf(L);rows.slice(1).forEach(r=>{if(r[c])T[ctx.sq(r[0])]=[r[0].split('¦'),r[c].split('¦')]});
 const miss=[];const show=r=>console.log(L,JSON.stringify(ctx.turn30_(r,T,L,miss)));
 show(['Tip: ','Nobody on this team is “good” or “bad.” Every teammate has a strength the club needs and a challenge a good leader can help with.']);
 show(['• A knot or flip in your stomach\u000b• Your face getting hot\u000b• Wanting to leave or hide\u000b• Going quiet or tense\u000b• Feeling annoyed and not sure why']);
 show(['Strengths\r','Challenge']); show(['Strengths',' ']); show(['https://x.y']); show(['Nope nope']); console.log(miss.length);
 if(L=='pt'){let n=0,bad=0;for(const r of rows.slice(1)){const o=ctx.turn30_(r[0].replaceAll('~','').split('¦').map((x,i,a)=>x.replaceAll(' ⏎ ','\u000b')+(i<a.length-1?' ':'')),T,L,miss);n++;if(!o||o.some((x,i)=>x[0]!==i)){bad++;if(bad<4)console.log(r[0],JSON.stringify(o))}}console.log(n,bad)}
}
