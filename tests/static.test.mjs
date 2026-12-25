import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const html=readFileSync('index.html','utf8'),js=readFileSync('src/app.js','utf8');
test('JavaScript parses',()=>assert.doesNotThrow(()=>new Script(js)));
test('assets linked',()=>{for(const p of ['/src/app.js','/src/app.css']){assert.ok(html.includes(p));assert.ok(readFileSync(p.slice(1),'utf8').length)}});
test('27 unique tools',()=>{const select=html.match(/<select id="tool">([\s\S]*?)<\/select>/);assert.ok(select);const ids=[...select[1].matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,27);assert.equal(new Set(ids).size,27)});
test('critical handlers present',()=>{for(const n of ['runFlow','recognizeStudio','exportAnnotation','exportScanner','professionalPDF'])assert.ok(js.includes('function '+n))});
