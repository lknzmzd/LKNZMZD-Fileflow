import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const html=readFileSync('index.html','utf8');const modules=['app','scanner','workflow','ocr-studio','annotation'];const scripts=modules.map(n=>readFileSync('src/'+n+'.js','utf8'));const js=scripts.join('\n');
test('each JavaScript module parses',()=>scripts.forEach(code=>assert.doesNotThrow(()=>new Script(code))));
test('assets linked',()=>{for(const p of [...modules.map(n=>'/src/'+n+'.js'),'/src/app.css']){assert.ok(html.includes(p));assert.ok(readFileSync(p.slice(1),'utf8').length)}});
test('27 unique tools',()=>{const select=html.match(/<select id="tool">([\s\S]*?)<\/select>/);assert.ok(select);const ids=[...select[1].matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,27);assert.equal(new Set(ids).size,27)});
test('critical handlers present',()=>{for(const n of ['runFlow','recognizeStudio','exportAnnotation','exportScanner','professionalPDF'])assert.ok(js.includes('function '+n))});

test('studio modules are loaded before core',()=>{for(const n of modules.slice(1)){assert.ok(html.indexOf('/src/'+n+'.js')<html.indexOf('/src/app.js'))}});
test('modules define expected functions exactly once',()=>{for(const n of ['initScanner','runFlow','recognizeStudio','exportAnnotation']){assert.equal((js.match(new RegExp('function '+n+'\\\\(','g'))||[]).length,1)}});
