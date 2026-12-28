import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { campFirst, campSides, campStills, seasonStills } from '../src/components/home/camp/files';

const folder = (path: string) => new URL(`../public/${path}/`, import.meta.url);

/** Changes whenever a 3D file changes. It goes behind every 3D address, so browsers can keep the files for good (vercel.json). */
function fileVersion() {
  const hash = createHash('sha256');
  for (const path of ['home3d', 'sol']) {
    for (const name of readdirSync(folder(path)).filter((file) => /\.glb$|^skin.*\.webp$/.test(file)).sort()) hash.update(name).update(readFileSync(new URL(name, folder(path))));
  }
  return hash.digest('hex').slice(0, 10);
}

/**
 * Lets the browser fetch the first 3D scene of a page as soon as the page itself is there. Without this it finds out
 * about each part only after the one before it: the 3D code, then the models, then Sol.
 */
export function earlyScenes(): Plugin {
  const version = fileVersion();
  const at = (path: string) => `${path}?v=${version}`;
  const model = (name: string) => at(`/home3d/${name}.glb`);
  const sol = [at('/sol/sol.glb'), at('/sol/skin.webp')];
  return {
    name: 'early-scenes',
    config: () => ({ define: { 'import.meta.env.VITE_SCENE_VERSION': JSON.stringify(version) } }),
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return;
        const code = (scene: string) => {
          const chunk = Object.values(bundle).find((item) => item.type === 'chunk' && item.isDynamicEntry && item.name === scene);
          if (chunk?.type !== 'chunk') throw new Error(`early-scenes: ${scene} is not a chunk of its own any more`);
          return [chunk.fileName, ...chunk.imports.filter((name) => { const item = bundle[name]; return item?.type === 'chunk' && !item.isEntry; })].map((name) => `/${name}`);
        };
        const pages = {
          '/': { intro: true, painting: '/backgrounds/Hero.webp?v=4ec25f88', stills: [campStills], code: code('campScene'), first: campFirst.map(model), wide: campSides.map(model), after: sol },
          '/sol': { intro: false, painting: '', stills: seasonStills, code: code('seasonScene'), first: sol, wide: [], after: [] },
        };
        // It goes high up in the head, because a script waits for every stylesheet above it. But the viewport tag comes first: until a phone has read that, it says it is 980 pixels wide and would pick the tablet still.
        // One group after the other: the code, the models in the first picture, then Sol. All at once would hold up the page itself on a slow phone.
        // A first visit opens with the season intro (src/config/season.ts), so there the models also wait for its pictures.
        // The still that stands in for the scene comes before all of it, except behind the intro, where nobody sees it.
        // On /sol there is a set for each season, picked by the month as in SolSeasons.tsx.
        // People who turned motion off get a painting instead, so they download only that.
        const script = `(function(pages){
var page=pages[location.pathname.replace(/\\/+$/,'')||'/'];
if(!page)return;
var intro=false;try{intro=page.intro&&!Object.keys(localStorage).some(function(key){return key.indexOf('ignite:season-')===0})}catch(e){}
function picture(href){var art=document.createElement('link');art.rel='preload';art.as='image';art.fetchPriority='high';art.href=href;document.head.appendChild(art)}
if(matchMedia('(prefers-reduced-motion: reduce)').matches){if(page.painting)picture(page.painting);return}
var still=!intro&&(page.stills[1]?page.stills[(Math.floor((new Date().getMonth()+1)%12/3)+1)%4]:page.stills[0]).filter(function(one){return matchMedia(one.media).matches})[0];
if(still)picture(still.src);
var asked=window.igniteScenes={};
function link(href,rel){return new Promise(function(done){var tag=document.createElement('link');tag.rel=rel;if(rel==='preload')tag.as='image';tag.crossOrigin='anonymous';tag.onload=tag.onerror=done;tag.href=href;document.head.appendChild(tag)})}
function ask(href){
if(/\\.js$/.test(href))return link(href,'modulepreload');
return (asked[href]=asked[href]||fetch(href,{priority:'low'}).then(function(answer){if(!answer.ok)throw new Error(href);return answer.arrayBuffer()})).catch(function(){delete asked[href]})}
function all(files){return Promise.all(files.map(ask))}
new Promise(function(done){page.painting&&document.readyState==='loading'?addEventListener('DOMContentLoaded',done):done()}).then(function(){return all(page.code)}).then(function(){return intro&&document.readyState!=='complete'&&new Promise(function(done){addEventListener('load',done)})})
.then(function(){return all(page.first.concat(innerWidth<768?[]:page.wide))}).then(function(){return all(page.after)});
})(${JSON.stringify(pages)})`;
        const viewport = /<meta name="viewport"[^>]*>/;
        if (!viewport.test(html)) throw new Error('early-scenes: index.html has no viewport tag any more');
        return html.replace(viewport, (tag) => `${tag}\n    <script>${script}</script>`);
      },
    },
  };
}