// Static site on :8124 plus /exec, which runs the real Code.gs against a small stand-in for Drive.
import http from 'http';import fs from 'fs';import vm from 'vm';import crypto from 'crypto';import path from 'path';import {fileURLToPath} from 'url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),props={PASS:'test-pass',FOLDER:'f'},cache={},files=[];
const iter=a=>{let i=0;return{hasNext:()=>i<a.length,next:()=>a[i++]}};
const mk=(name,buf)=>{const f={name,buf,trash:false,getBlob:()=>({getDataAsString:()=>f.buf.toString(),getBytes:()=>[...new Int8Array(f.buf)]}),setContent(s){f.buf=Buffer.from(s);return f},setTrashed(v){f.trash=v;return f}};files.push(f);return f};
const folder={getFilesByName:n=>iter(files.filter(f=>f.name===n&&!f.trash)),createFile:(a,b)=>typeof a==='string'?mk(a,Buffer.from(b)):mk(a.name,a.buf),getUrl:()=>'x'};
const ctx=vm.createContext({console,Logger:{log(){}},DriveApp:{getFolderById:()=>folder},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]??null,setProperty(k,v){props[k]=v}})},CacheService:{getScriptCache:()=>({get:k=>cache[k]??null,put(k,v){cache[k]=v}})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 ContentService:{MimeType:{JSON:1},createTextOutput:t=>({t,setMimeType(){return this}})},Utilities:{sleep(){},base64Decode:s=>Buffer.from(s,'base64'),base64Encode:b=>Buffer.from(Int8Array.from(b)).toString('base64'),newBlob:(b,t,n)=>({buf:Buffer.from(b),name:n}),getUuid:()=>crypto.randomUUID()}});
vm.runInContext(fs.readFileSync(root+'/apps-script/Code.gs','utf8'),ctx);
const T={html:'text/html',js:'text/javascript',json:'application/json',webp:'image/webp',woff2:'font/woff2',png:'image/png',webmanifest:'application/manifest+json'};
http.createServer((q,s)=>{const u=new URL(q.url,'http://x');if(u.pathname==='/exec'){let b='';q.on('data',d=>b+=d).on('end',()=>{s.setHeader('Content-Type','application/json');const slow=b.includes('"putPhoto"')&&u.searchParams.has('slow')?6000:0;setTimeout(()=>s.end(ctx.doPost({postData:{contents:b}}).t),slow)});return}
 if(u.pathname==='/files')return s.end(JSON.stringify(files.filter(f=>!f.trash).map(f=>[f.name,f.buf.length])));
 const p=path.join(root,u.pathname==='/'?'index.html':u.pathname);if(!p.startsWith(root)||!fs.existsSync(p)){s.statusCode=404;return s.end()}s.setHeader('Content-Type',T[p.split('.').pop()]||'application/octet-stream');fs.createReadStream(p).pipe(s)}).listen(8124);
