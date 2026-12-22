// src/ -> index.html + app.js (GitHub Pages). Also writes artifact/ : the same page as one preview file.
import fs from 'fs';import {build} from 'esbuild';import {createHash} from 'crypto';
const js=(await build({entryPoints:['src/main.js'],bundle:true,minify:true,format:'iife',target:'es2020',write:false,legalComments:'none'})).outputFiles[0].text;
const css=fs.readFileSync('src/style.css','utf8'),body=fs.readFileSync('src/body.html','utf8'),h=s=>createHash('sha1').update(s).digest('hex').slice(0,8);
fs.writeFileSync('app.js',js);
fs.writeFileSync('index.html',`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Our Atlas</title><meta name="robots" content="noindex"><meta name="theme-color" content="#062a35"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Our Atlas"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="assets/icon.png"><link rel="apple-touch-icon" href="assets/icon.png">
<style>${css}</style></head><body>
${body}<script src="config.js?v=${h(fs.readFileSync('config.js'))}"></script><script src="app.js?v=${h(js)}"></script><script>if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}))</script></body></html>
`);
fs.mkdirSync('artifact',{recursive:true});
fs.writeFileSync('artifact/our-atlas.html',`<title>Our Atlas</title><meta name="claude:search" content="A 3D globe of gold foil where a couple scratches off each US state and country they have visited together. Rubbing a place reveals colour underneath, then opens a postcard for dates, notes, photos and pinned spots. A digital scratch-off travel map."><meta name="claude:viewport-fit-sides" content="cover">
<style>${css}</style>
${body}<script>${js.replace(/<\/script/g,'<\\/script')}</script>
`);console.log('app.js',(js.length/1024|0)+'KB');
