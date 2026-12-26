import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,runInNewContext} from 'node:vm';
const html=readFileSync('index.html','utf8');const modules=['app','scanner','workflow-core','workflow','ocr-studio','annotation'];const scripts=modules.map(n=>readFileSync('src/'+n+'.js','utf8'));const js=scripts.join('\n');
test('each JavaScript module parses',()=>scripts.forEach(code=>assert.doesNotThrow(()=>new Script(code))));
test('assets linked',()=>{for(const p of [...modules.map(n=>'/src/'+n+'.js'),'/src/app.css']){assert.ok(html.includes(p));assert.ok(readFileSync(p.slice(1),'utf8').length)}});
test('27 unique tools',()=>{const select=html.match(/<select id="tool">([\s\S]*?)<\/select>/);assert.ok(select);const ids=[...select[1].matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);assert.equal(ids.length,27);assert.equal(new Set(ids).size,27)});
test('critical handlers present',()=>{for(const n of ['runFlow','recognizeStudio','exportAnnotation','exportScanner','professionalPDF'])assert.ok(js.includes('function '+n))});

test('studio modules are loaded before core',()=>{for(const n of modules.slice(1)){assert.ok(html.indexOf('/src/'+n+'.js')<html.indexOf('/src/app.js'))}});
test('modules define expected functions exactly once',()=>{for(const n of ['initScanner','runFlow','recognizeStudio','exportAnnotation'])assert.equal(js.split('function '+n+'(').length-1,1)});

test('workflow configuration validation',()=>{const source=readFileSync('src/workflow-core.js','utf8');const validate=runInNewContext(source+';validateFlow');const valid={name:'Batch',steps:[{type:'rotate',value:'90'},{type:'extract',value:'1-3'},{type:'watermark',value:'DRAFT'}]};assert.deepEqual(JSON.parse(JSON.stringify(validate(valid))),valid);for(const step of [{type:'rotate',value:'45'},{type:'extract',value:'1,evil'},{type:'watermark',value:'é'},{type:'number',value:'0'},{type:'unknown',value:''}])assert.throws(()=>validate({name:'Bad',steps:[step]}));assert.throws(()=>validate({name:'Too many',steps:Array(13).fill({type:'optimize',value:''})}));});

test('PDF page range parser handles real input constraints',()=>{const app=readFileSync('src/app.js','utf8');const start=app.indexOf('function pages('),end=app.indexOf('async function raster(',start);assert.ok(start>=0&&end>start);const parse=runInNewContext(app.slice(start,end)+';pages');assert.deepEqual(Array.from(parse('1,3-5,3',6)),[0,2,3,4,2]);for(const input of ['0','7','2-1','1-x','1,,2','-1','1-3000'])assert.throws(()=>parse(input,6));assert.deepEqual(Array.from(parse('1-6',6)),[0,1,2,3,4,5])});
test('workflow defaults cover every supported operation',()=>{const source=readFileSync('src/workflow-core.js','utf8');const defaults=runInNewContext(source+';flowDefaults'),validate=runInNewContext(source+';validateFlow');for(const type of ['rotate','extract','number','watermark','metadata','optimize']){const step=JSON.parse(JSON.stringify(defaults(type)));assert.equal(validate({name:'Test',steps:[step]}).steps.length,1)}});
