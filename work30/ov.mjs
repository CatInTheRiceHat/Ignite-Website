import {key,plain} from './key.mjs'; import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const d=JSON.parse(readFileSync('upd_courses.json')); mkdirSync('ov',{recursive:true}); const all={};
for(const l in d){const o={};for(const [e,t] of Object.entries(d[l])){o[key(e)]=t; if(e.includes('Submit Case Study 4')) o[key(plain(e))]=/^(zh|ja)$/.test(l)?t.replaceAll('¦',''):plain(t)} all[l]=o;}
writeFileSync('ov/all.json',JSON.stringify(all)); console.log(Object.keys(all.es).length, JSON.stringify(all).length)
