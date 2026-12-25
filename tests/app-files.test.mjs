import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';import {tmpdir} from 'node:os';import path from 'node:path';
import {listAppFiles,writeAppFiles} from '../scripts/app-files.mjs';

test('the iPhone app file list names every site file with its hash, except the scanner and itself',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'together-files-'));
 try{
  await mkdir(path.join(root,'app'));await mkdir(path.join(root,'ocr'));
  for(const [name,text] of [['index.html','page'],['app/main.js','code'],['ocr/worker.js','scanner'],['.DS_Store','junk']])await writeFile(path.join(root,name),text);
  await writeAppFiles(root);await writeAppFiles(root);
  const {files}=JSON.parse(await readFile(path.join(root,'app-files.json'),'utf8'));
  assert.deepEqual(Object.keys(files),['app/main.js','index.html']);
  assert.equal(files['index.html'],createHash('sha256').update('page').digest('hex'));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('published file names are ones the iPhone app accepts',async()=>{
 const {files}=await listAppFiles('public');
 assert.ok(files['index.html']&&files['app/main.js']);
 for(const name of Object.keys(files))assert.match(name,/^[A-Za-z0-9_-][A-Za-z0-9._-]*(\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/);
});
