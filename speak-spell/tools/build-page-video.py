"""Package the actual built webpage for deterministic HyperFrames capture.
No screenshot plates or duplicate diagrams: index.html, CSS, JS and fonts are
copied from the site's production build. A timeline drives its public story.
"""
import json, math, shutil, re
from pathlib import Path
root=Path(__file__).resolve().parents[2]
site=root/'out/speak-spell/site';video=root/'out/speak-spell/video-live'
video.mkdir(exist_ok=True)
shutil.copytree(site/'assets',video/'assets',dirs_exist_ok=True)
shutil.copytree(site/'mespeak',video/'mespeak',dirs_exist_ok=True)
shutil.copy(root/'node_modules/gsap/dist/gsap.min.js',video/'assets/gsap.min.js')
chapters=json.loads((root/'speak-spell/data/chapters.json').read_text())
duration=math.ceil(sum(c['duration'] for c in chapters)*30)/30
html=(site/'index.html').read_text()
html=html.replace('<body>',f'<body data-capture="true"><div id="root" data-composition-id="main" data-start="0" data-duration="{duration}" data-width="1920" data-height="1080" data-fps="30"><div id="capture-page" data-layout-allow-overflow>')
html=html.replace('<main>', '<main data-layout-allow-overlap data-layout-allow-occlusion>')
html=html.replace('<header class="masthead">', '<header class="masthead" data-layout-allow-overlap>')
html=html.replace('</head>', '<script>window.__capture={time:0,seed:12345,now(){return this.time*1000},random(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296}};window.requestCapturedFrame=()=>0;window.cancelCapturedFrame=()=>{};</script><script src="assets/gsap.min.js"></script><style>html,body{margin:0;width:1920px;height:1080px;overflow:hidden}#root{position:relative;width:1920px;height:1080px;overflow:hidden}#film-caption{position:absolute;z-index:100;bottom:0;left:0;right:0;height:112px;display:flex;align-items:center;justify-content:center;background:#f5f2ea;border-top:1px solid #ccc2b1;font:500 44px "DM Sans";text-align:center;padding:0 90px;color:#24201b}</style></head>')
# The long page continues outside the capture viewport; these secondary notes
# deliberately scroll beneath the persistent header / caption rather than vanish.
html=html.replace('<summary>', '<summary data-layout-allow-occlusion>')
html=html.replace('<p class="small-note">', '<p class="small-note" data-layout-allow-occlusion>')
# Vite emits root-relative asset links; packaged capture uses its own local assets.
html=html.replace('"/assets/', '"assets/')
t=0;audio=[];cues=[];beats=[]
for chapter in chapters:
 src=next((site/'assets').glob('story-'+chapter['id']+'-*.mp3')).name
 audio.append(f'<audio id="narration-{chapter["id"]}" class="clip" src="assets/{src}" data-start="{t}" data-duration="{chapter["duration"]}" data-volume="1" data-track-index="1"></audio>')
 for scene in chapter.get('scenes',[]):
  cues.append([t+scene['start'],scene.get('caption',chapter['title'])])
  beats.append(t+scene['start']+.35)
 for demo in chapter['demos']:
  if demo.get('caption'):cues.append([t+demo['start'],demo['caption']])
  beats.append(t+demo['start']+min(.35,demo['duration']/2))
 t+=chapter['duration']
cues.sort(key=lambda item:item[0])
markers=''.join(f'<span class="clip" id="beat-{i}" data-beat="demonstration" data-start="{b}" data-duration="0.1" data-layout-ignore style="opacity:0"></span>' for i,b in enumerate(beats))
html=html.replace('</body>', '</div>'+markers+'<div id="film-caption" data-layout-allow-overlap></div>'+''.join(audio)+'</div><script src="assets/page-timeline.js"></script></body>')
js='''const captionCues = '''+json.dumps(cues)+''';
function ready() {
 const frame = { time: 0 };
 function draw(time) {
   window.__capture.time = time;
   window.exhibit.seekStoryFrame(time);
   let caption = captionCues[0][1];
   for (const cue of captionCues) { if (cue[0] <= time) caption = cue[1]; }
   document.getElementById('film-caption').textContent = caption;
 }
 const tl = gsap.timeline({paused:true});
 tl.to(frame,{time:'''+str(duration)+''',duration:'''+str(duration)+''',ease:'none',onUpdate:()=>draw(frame.time)},0);
 draw(Number(new URLSearchParams(location.search).get('at')) || 0);
 window.__timelines = window.__timelines || {};
 window.__timelines.main = tl;
 window.addEventListener('hf-seek',event=>draw(event.detail.time));
}
if (window.exhibit) document.fonts.ready.then(ready);
else window.addEventListener('exhibit-ready',()=>document.fonts.ready.then(ready),{once:true});
'''
# Route wall-clock utilities to a deterministic export clock. Speech/render code
# is unchanged; the interactive page's automatic RAF loop is disabled by its
# captureMode. Three.js uses randomness for identifiers, now seeded here.
for path in (video/'assets').glob('index-*.js'):
 source=path.read_text().replace('Math.random()', '__capture.random()').replace('performance.now()', '__capture.now()').replace('requestAnimationFrame', 'requestCapturedFrame').replace('cancelAnimationFrame', 'cancelCapturedFrame')
 path.write_text(source)
for path in (video/'assets').glob('*.css'):
 source=path.read_text().replace('/assets/', './')
 source=re.sub(r'transition:[^;}]+;?', '', source)
 path.write_text(source)
(video/'assets/page-timeline.js').write_text(js)
(video/'index.html').write_text(html)
(video/'hyperframes.json').write_text(json.dumps({'$schema':'https://hyperframes.heygen.com/schema/hyperframes.json','authoringSkill':'hyperframes'},indent=2))
(video/'SPEC.md').write_text(f'''# The real page performs the story

{duration} seconds, 1920 × 1080, 30 fps. The built page itself renders the toy, controls, waveform, memory bars and circuits. Its seekStoryFrame method drives the same live components as interactive playback. Narration and LPC demonstrations use the same chapter audio as the public page. No replacement artwork or screenshot plates.

BANNED: decorative jolts, background music masking the sounds, narrator talking over the demonstration, copied static waveforms presented as live.

The lower caption is the only export overlay. It names the sound exactly when that sound is heard. 44 px type, 112 px paper band. Main webpage keeps its own typography, data and persistent story progress. Phone review must confirm the named sound and data comparison are readable.

A continuous webpage is intentionally one composition so the real DOM remains live across chapter changes. Explicit chapter audio clips remain editable. The export lays out the same page at a fixed viewport and enlarges text; no picture of an interface is used as an interface.
''')
(video/'STORYBOARD.md').write_text('# Webpage performance\n\n'+'\n\n'.join(f'{i+1}. {c["title"]} ({c["duration"]:.2f}s)\n{c["text"]}' for i,c in enumerate(chapters)))
(video/'demo-beats.json').write_text(json.dumps(beats))
print(video,duration)
