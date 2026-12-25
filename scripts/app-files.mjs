import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
export const APP_FILES='app-files.json';
/** Lists every site file with its SHA-256, so the iPhone app can fetch only what changed. */
export async function listAppFiles(root){
 const files={};
 for(const entry of await readdir(root,{recursive:true,withFileTypes:true})){
  if(!entry.isFile())continue;
  const file=path.join(entry.parentPath,entry.name),name=path.relative(root,file).split(path.sep).join('/');
  // The receipt scanner is large and always read from the site; hidden files are never published.
  if(name===APP_FILES||name.startsWith('ocr/')||name.split('/').some(part=>part.startsWith('.')))continue;
  files[name]=createHash('sha256').update(await readFile(file)).digest('hex');
 }
 return {files:Object.fromEntries(Object.entries(files).sort(([a],[b])=>a<b?-1:1))};
}
export async function writeAppFiles(root){await writeFile(path.join(root,APP_FILES),JSON.stringify(await listAppFiles(root)));}
