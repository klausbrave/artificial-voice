"""Build the three-chapter webpage performance. Audio and visual cue timing share
one manifest. Narration uses Piper LJ Speech; every toy sound uses our LPC renderer.
"""
import json, subprocess, wave, sys, tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root.parent/'tools'))
from narration import Narrator
narrator=Narrator()
workspace=tempfile.TemporaryDirectory(prefix='speak-spell-guide-')
scratch=Path(workspace.name)
subprocess.run(['bun',str(root/'tools/render-examples.js'),str(scratch)],check=True)
def scene(section,display,caption,**extra):return dict(section=section,display=display,caption=caption,**extra)
def sound(id,raw=False,**extra):return dict(sound=id,raw=raw,**extra)
plan=[dict(id='use',title='Use it',section='explore',stage='rom',display='READY',references=['period','machine'],parts=[
 scene('explore','READY','Speak & Spell · a talking spelling game'),
 'Meet the nineteen seventy-eight Speak and Spell. It asks you to spell a word.',
 sound('spell_cat',display='SPELL'),
 'You press the letters. It says each one, then checks your answer.',
 sound('letter_C',display='C',key='C'),sound('letter_A',display='CA',key='A'),sound('letter_T',display='CAT',key='T'),sound('correct',display='CORRECT',key='ENTER'),
 'That voice came from a chip.'
]),dict(id='origin',title='Origin story',section='recording',stage='rom',display='1976',references=['wiggins','ti','mame'],parts=[
 scene('recording','1976','1976 · a small Texas Instruments team begins'),
 'In nineteen seventy-six, Texas Instruments began building a talking toy.',
 scene('recording','RECORD','First, record a voice',phase='record'),
 'First, record a voice.',sound('reference',caption='Listen · our new reference recording'),
 scene('recording','ANALYZE','25 ms slices → energy, pitch, filter settings',phase='analyze'),
 'Split the sound into tiny frames. Keep energy, pitch, and filter settings.',
 scene('recording','LISTEN','Rebuild it · listen · adjust the numbers',phase='rebuild'),
 'Rebuild it. Listen, and adjust.',sound('cat',caption='Listen · the same word, rebuilt from LPC frames'),
 scene('listen','BUZZ','A repeating source, shaped into speech'),
 'The chip starts with a buzz.',sound('vowel',True,display='BUZZ',caption='Listen · the repeating buzz before filtering'),
 'A filter turns it into a vowel.',sound('vowel',display='EEE',caption='Listen · “eee” after filtering'),
 'Noise gives unvoiced sounds, like S.',sound('hiss',True,display='NOISE',caption='Listen · noise before filtering'),
 'Shaped by the filter.',sound('hiss',display='SSS',caption='Listen · “sss” after filtering'),
 scene('memory','85 BYTES','“Cat” · 85 encoded bytes → 10,000 bytes of audio',preview='cat'),
 'Those instructions are tiny. Our cat takes eighty-five bytes.',sound('cat'),
 'Its rebuilt waveform takes ten thousand bytes as sixteen-bit audio.',
 scene('resources','72 BYTES','72 bytes of working RAM · 32 KiB speech library',preview='cat'),
 'The whole toy had just seventy-two bytes of working RAM, and thirty-two kilobytes for speech. Dedicated circuits, no neural model.',
 scene('hardware','CHIPS','Memory → TMC0281 speech chip → speaker',preview='cat'),
 'The memory sends instructions to the speech chip. It calculates eight thousand samples every second.',
 scene('speaker','SPEAK','Electrical signal → moving cone → sound',preview='cat'),
 'A moving coil turns that signal into sound.',sound('cat')
]),dict(id='build',title='Build something',section='build',stage='filter',display='TRY IT',references=['encoder','talkie','mame'],parts=[
 scene('build','TRY IT','Record a phrase → encode LPC → play it'),
 'Today, encode your voice with Python Wizard. Play it with Talkie on a microcontroller, or in your browser.',
 scene('build','TRY IT','speak-spell.hackhumanity.workers.dev'),
 'Make a talking robot, a game, or an instrument. Download the example. The code and sources are here. Have fun.',
 {'silence':0.2}
])]
chapters=[]
for chapter in plan:
 chunks=[];cursor=0;demos=[];scenes=[];text=[]
 for i,part in enumerate(chapter.pop('parts')):
  if isinstance(part,dict) and 'section' in part:
   scenes.append(dict(start=cursor,**part));continue
  if isinstance(part,dict) and 'silence' in part:
   count=round(part['silence']*44100);chunks.append(b'\0'*(count*2));cursor+=count/44100;continue
  dest=scratch/(chapter['id']+f'-part-{i}.wav')
  if isinstance(part,dict):
   source=(root/'media/cat-reference.mp3') if part['sound']=='reference' else scratch/(part['sound']+('-raw' if part['raw'] else '')+'.wav')
   subprocess.run(['ffmpeg','-v','error','-y','-i',str(source),'-ar','44100','-ac','1',str(dest)],check=True)
   text.append('['+('Raw source: ' if part['raw'] else 'Listen: ')+part['sound']+']')
  else:
   spoken=scratch/'spoken.wav'
   narrator.record(part, spoken)
   subprocess.run(['ffmpeg','-v','error','-y','-i',str(spoken),'-af','apad=pad_dur=0.12','-ar','44100','-ac','1',str(dest)],check=True)
   text.append(part)
  with wave.open(str(dest)) as w:duration=w.getnframes()/w.getframerate();chunks.append(w.readframes(w.getnframes()))
  if isinstance(part,dict):demos.append(dict(id=part['sound'],start=cursor,duration=duration,**{k:v for k,v in part.items() if k!='sound'}))
  cursor+=duration
 combined=scratch/(chapter['id']+'-combined.wav')
 with wave.open(str(combined),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(44100);w.writeframes(b''.join(chunks))
 mp3=root/'media'/('story-'+chapter['id']+'.mp3')
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(combined),'-b:a','96k',str(mp3)],check=True)
 duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(mp3)]))
 chapters.append(dict(**chapter,text=' '.join(text),duration=duration,demos=demos,scenes=scenes))
 print(chapter['id'],round(duration,2),flush=True)
(root/'data/chapters.json').write_text(json.dumps(chapters,indent=2)+'\n')
print('Total',sum(c['duration'] for c in chapters))
