import http from 'node:http';import {readFileSync,existsSync} from 'node:fs';
const W='/home/user/w/';const more=readFileSync(W+'more2.js','utf8').replace('var NEW = [];',"var NEW = [['pt','Português'],['th','ไทย'],['ru','Русский']];");
const tx=JSON.parse(readFileSync(W+'texts_main.json'));const c25=tx.courses['25'].slice(100,220).concat(['Week One: What Are Boundaries?']);
const page=b=>`<!DOCTYPE html><html><head><title>Course | Ignite</title><script defer src="/ignite-assets/translate/translate.js?v=1" data-courses="1 11 16 22 25 31 33"></script></head><body id="page-course-view" class="course-25 ${b}"><nav class="navbar"><div id="usernavigation" style="height:40px">user</div></nav><div id="page">${c25.map(t=>'<p>'+t.split('¦').map((x,i)=>i%2?'<b>'+x+'</b>':x).join(' ')+'</p>').join('\n')}<p>Thursday, 31 December 2026, 11:59 PM</p><p>Dashboard</p><p>Log out</p></div><script>${more}</script></body></html>`;
http.createServer((q,r)=>{const u=q.url.split('?')[0];let f=null;
 if(u==='/')return r.end(page('')),0; if(u==='/out'){return r.end(page('notloggedin'))}
 if(u.startsWith('/ignite-assets/translate/')){const p=u.slice(25);f=p==='translate.js'?W+'tlive.js':/^courses/.test(p)?'/tmp/c25es.json':W+'t/es.json'; if(!p.endsWith('translate.js')&&!p.includes('es.json'))f=null}
 if(u.startsWith('/pluginfile')){const p=u.split('/').pop(); f=p.startsWith('tnew')?(globalThis.broken?null:W+'tnew.js'):p==='ov-1.json'?'/home/user/data/ov.json':W+'new/f/'+p}
 if(!f||!existsSync(f)){r.statusCode=404;return r.end('no')}
 r.setHeader('content-type',f.endsWith('js')?'text/javascript':'application/json');r.end(readFileSync(f))}).listen(8123);
process.on('SIGUSR1',()=>{globalThis.broken=!globalThis.broken});
