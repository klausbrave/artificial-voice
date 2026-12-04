const vm = require('node:vm'), fs = require('node:fs');
const root = require('node:path').join(__dirname, '../static/mespeak/');
const scope = { console, ArrayBuffer, DataView, Uint8Array, Int8Array, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array, atob, btoa };
scope.self = scope; scope.location = {href:'http://localhost/'};
scope.XMLHttpRequest = class { open(method,url) { this.url=url; } send() { this.status=200; this.readyState=4; this.responseText=fs.readFileSync(root+'voices/en/en-us.json','utf8'); this.onreadystatechange(); } };
vm.runInNewContext(fs.readFileSync(root+'mespeak-core.js','utf8'),scope);
scope.meSpeakCore.loadVoice('en-us', ok => { if (!ok) throw Error('voice'); });
const wav=scope.meSpeakCore.speak(['-w','wav.wav','-a','100','-g','0','-p','35','-s',process.argv[3] || '145','-b','1','-v','en-us','--path=/espeak',process.argv[2] || 'Hello human.']);
process.stdout.write(Buffer.from(wav));
