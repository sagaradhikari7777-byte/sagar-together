import {cp,mkdir,rm} from 'node:fs/promises';
import {copyOCR} from './ocr-assets.mjs';
import {writeAppFiles} from './app-files.mjs';
await rm('dist',{recursive:true,force:true});await mkdir('dist');await cp('public','dist',{recursive:true});await copyOCR('dist/ocr');await writeAppFiles('dist');console.log('Together built successfully');
