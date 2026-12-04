// Prepare compact English sound examples through rule-based eSpeak and LPC.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { encodeLpc } from '../encode-lpc.js';
import { decodeFrames } from '../lpc.js';
import { sustainedFrame } from '../sound-examples.js';
const prepare = fileURLToPath(new URL('./prepare-text.cjs', import.meta.url));
const sounds = [
 ['ih','I','ɪ','sit'],['eh','E','ɛ','bed'],['ae','a','æ','cat'],['ah','A:','ɑ','father'],
 ['aw','O:','ɔ','saw'],['shortoo','U','ʊ','book'],['oo','u:','u','food'],['uh','V','ʌ','cup'],
 ['schwa','@','ə','about'],['er','3:','ɝ','bird'],
 ['ay','eI','eɪ','day',true],['eye','aI','aɪ','my',true],['oy','OI','ɔɪ','boy',true],['oh','oU','oʊ','go',true],['ow','aU','aʊ','now',true],
 ['shh','S','ʃ','ship']
];
const bank = {};
for(const [id,phoneme,ipa,word,glide] of sounds) {
  const wav = execFileSync('node',[prepare,`[['${phoneme}]]`,glide?'90':'120']);
  const pcmBuffer = execFileSync('ffmpeg',['-v','error','-i','pipe:0','-ar','8000','-f','f32le','pipe:1'],{input:Buffer.from(wav)});
  const pcm = new Float32Array(pcmBuffer.buffer.slice(pcmBuffer.byteOffset,pcmBuffer.byteOffset+pcmBuffer.byteLength));
  let bytes = Array.from(encodeLpc(pcm));
  if(!glide) {
    const frames=decodeFrames(Uint8Array.from(bytes)).filter(f=>f.energy>1 && f.kind===(id==='shh'?'unvoiced':'voiced'));
    if(!frames.length) throw Error('No suitable frame for '+id);
    const frame=frames[Math.floor(frames.length/2)];
    bytes=sustainedFrame({...frame,energy:id==='shh'?10:Math.max(frame.energy,3)},48);
  }
  bank[id]={text:id==='shortoo'?'Oo':id.toUpperCase(),ipa,word,glide:!!glide,description:`/${ipa}/ as in “${word}”. ${glide?'Hear the vowel change shape.':id==='shh'?'Noise shaped into “shh.”':'A held vowel, rebuilt by the LPC filter.'}`,bytes,source:'eSpeak 1.45.04 phoneme '+phoneme};
}
fs.writeFileSync(new URL('../data/sound-bank.json',import.meta.url),JSON.stringify(bank));
console.log('Prepared',Object.keys(bank).length,'additional sounds');
