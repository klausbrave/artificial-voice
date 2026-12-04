"""Build the exhibit's TMS5100 word ROM from newly generated reference speech.

Uses the vendored MIT-licensed python_wizard encoder. Reference speech is generated
by eSpeak NG during the build. Playback uses only the resulting LPC bitstreams.
"""
import json, sys, subprocess, pathlib, hashlib
import numpy as np
from scipy.io import wavfile
from scipy.signal import find_peaks

HERE=pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0,str(HERE/'vendor'))
from pywizard.Buffer import Buffer
from pywizard.Processor import Processor
from pywizard.userSettings import settings
settings.tablesVariant='tms5100'
settings.preEmphasis=True
settings.frameRate=25
settings.windowWidth=2
settings.includeExplicitStopFrame=True
settings.minimumPitchInHZ=55
settings.maximumPitchInHZ=195
settings.unvoicedThreshold=.3
settings.normalizeUnvoicedRMS=False
settings.normalizeVoicedRMS=False
settings.rmsLimit=14

def pack(processor):
    # Store serial bits LSB first in bytes, with each parameter read MSB first.
    bitstream=''
    for frame in processor.frames:
        values=frame.parameters()
        energy=int(values['kParameterGain'])
        bitstream+=f'{energy:04b}'
        if energy in (0,15):continue
        pitch=int(values['kParameterPitch'])
        repeat=int(values['kParameterRepeat'])
        bitstream+=f'{repeat:01b}{pitch:05b}'
        if not repeat:
            for k,width in enumerate(processor.codingTable.bits[3:],1):
                if pitch==0 and k>4:break
                val=int(values[f'kParameterK{k}'])
                bitstream+=f'{val:0{width}b}'
    bitstream+='0'*((-len(bitstream))%8)
    return [int(bitstream[i:i+8][::-1],2) for i in range(0,len(bitstream),8)]

def classify_voicing(samples, processor):
    """Measure periodicity before pre-emphasis, which can whiten pitched vowels."""
    for index, frame in enumerate(processor.frames[:-1]):
        segment = samples[index * 200:index * 200 + 400]
        segment = np.pad(segment, (0, 400 - len(segment)))
        segment = segment - np.mean(segment)
        rms = np.sqrt(np.mean(segment * segment))
        correlations = []
        for lag in range(41, 146):
            left, right = segment[:-lag], segment[lag:]
            energy = np.sqrt(np.dot(left, left) * np.dot(right, right))
            correlations.append(np.dot(left, right) / max(1e-12, energy))
        peaks, _ = find_peaks(correlations)
        best = max(peaks, key=lambda i: correlations[i]) if len(peaks) else int(np.argmax(correlations))
        strong = [i for i in peaks if correlations[i] >= correlations[best] * .92]
        period = (strong[0] if strong else best) + 41
        voiced = rms > .004 and correlations[best] > .5
        values = frame.parameters()
        if values['kParameterGain'] in (0, 15):
            continue
        values['kParameterPitch'] = min(range(1, len(processor.codingTable.pitch)), key=lambda i: abs(processor.codingTable.pitch[i] - period)) if voiced else 0
        if voiced:
            values.update(frame.kParametersFrom(5, 10, False))
        frame._parameters = values

def main():
    import argparse
    p=argparse.ArgumentParser();p.add_argument('--only');args=p.parse_args()
    words=json.loads((HERE/'data/phrases.json').read_text())
    dest=HERE/'data/rom.json'
    data=json.loads(dest.read_text()) if dest.exists() else {}
    scratch=pathlib.Path('/tmp/speak-spell-reference/encoded');scratch.mkdir(exist_ok=True,parents=True)
    for key,entry in words.items():
        if args.only and key!=args.only:continue
        spoken=entry['text'];signature=hashlib.sha256(('periodicity-v3|espeak-ng-en-us|148|'+spoken).encode()).hexdigest()[:12]
        if key in data and data[key].get('signature')==signature:continue
        reference=scratch/f'{key}-source.wav';wave=scratch/f'{key}.wav'
        subprocess.run(['espeak-ng','-v','en-us','-s','148','-w',str(reference),spoken],check=True)
        subprocess.run(['ffmpeg','-v','error','-y','-i',str(reference),'-ac','1','-ar','8000',str(wave)],check=True)
        rate,samples=wavfile.read(wave)
        x=samples.astype(float)/32768
        voiced=np.where(np.abs(x)>.007)[0]
        if not len(voiced):raise ValueError(key+' silent reference')
        x=x[max(0,voiced[0]-240):min(len(x),voiced[-1]+600)]
        x=np.pad(x,(240,800))
        x*=.85/max(.001,np.max(np.abs(x)))
        if key=='cat':
            ref=HERE/'media/cat-reference.mp3'
            subprocess.run(['ffmpeg','-v','error','-y','-i',str(wave),'-b:a','64k',str(ref)],check=True)
            (HERE/'data/reference.json').write_text(json.dumps({'rate':rate,'samples':(samples.astype(float)/32768).round(5).tolist()},separators=(',',':'))+'\n')
        proc=Processor(Buffer(sampleRate=8000,samples=x),'tms5100')
        classify_voicing(x, proc)
        data[key]=dict(text=spoken,signature=signature,bytes=pack(proc),frames=len(proc.frames)-1)
        dest.write_text(json.dumps(data,separators=(',',':'),ensure_ascii=False))
        print(key,data[key]['frames'],len(data[key]['bytes']),flush=True)
if __name__=='__main__':main()
