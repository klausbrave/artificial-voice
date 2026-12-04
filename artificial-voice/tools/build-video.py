"""Capture the real Artificial Voice page with its own story cue sheet."""
from pathlib import Path
import json,math,shutil,re
root=Path(__file__).resolve().parents[2]
site=root/'out/artificial-voice/site';video=root/'out/artificial-voice/video'
video.mkdir(parents=True,exist_ok=True)
shutil.copytree(site/'assets',video/'assets',dirs_exist_ok=True)
shutil.copytree(site/'mespeak',video/'mespeak',dirs_exist_ok=True)
shutil.copy(root/'node_modules/gsap/dist/gsap.min.js',video/'assets/gsap.min.js')
story=json.loads((root/'artificial-voice/media/story.json').read_text());duration=math.ceil(story['duration']*30)/30
html=(site/'index.html').read_text()
html=html.replace('<body>',f'<body data-capture="true"><div id="root" data-composition-id="main" data-start="0" data-duration="{duration}" data-width="1920" data-height="1080" data-fps="30"><div id="capture-page" data-layout-allow-overflow>')
capture_clock='<script>window.__capture={time:0,seed:12345,now(){return this.time*1000},random(){this.seed=(1664525*this.seed+1013904223)>>>0;return this.seed/4294967296}};window.requestCapturedFrame=()=>0;window.cancelCapturedFrame=()=>{};</script>'
film_css=Path(__file__).with_name('film.css').read_text()
html=html.replace('</head>',capture_clock+'<script src="assets/gsap.min.js"></script><style>'+film_css+'</style></head>')
html=html.replace('<main id="exhibits">','<main id="exhibits" data-layout-allow-overlap data-layout-allow-occlusion>')
html=html.replace('<header class="masthead">','<header class="masthead" data-layout-allow-overlap>')
audio=next((site/'assets').glob('story-*.mp3')).name
beats=[c['start']+.3 for c in story['cues']]
markers=''.join(f'<span id="beat-{i}" class="clip" data-beat="exhibit" data-start="{t}" data-duration=".1" data-layout-ignore style="opacity:0"></span>' for i,t in enumerate(beats))
html=html.replace('</body>',f'</div>{markers}<div id="film-caption" data-layout-allow-overlap></div><audio id="history-narration" class="clip" src="assets/{audio}" data-start="0" data-duration="{duration}" data-volume="1" data-track-index="1"></audio></div><script src="assets/page-timeline.js"></script></body>')
film={'duration':duration,'cues':[{k:cue[k] for k in ('start','exhibit','caption')} for cue in story['cues']]}
js='const film = '+json.dumps(film)+';\n'+Path(__file__).with_name('film-timeline.js').read_text()
for path in (site/'assets').glob('index-*.js'):
 source=path.read_text().replace('Math.random()', '__capture.random()').replace('performance.now()', '__capture.now()').replace('requestAnimationFrame','requestCapturedFrame').replace('cancelAnimationFrame','cancelCapturedFrame')
 (video/'assets'/path.name).write_text(source)
(video/'assets/page-timeline.js').write_text(js);(video/'index.html').write_text(html)
(video/'hyperframes.json').write_text(json.dumps({'$schema':'https://hyperframes.heygen.com/schema/hyperframes.json','authoringSkill':'hyperframes'},indent=2))
(video/'SPEC.md').write_text(f'''# Artificial Voice

{duration}s at 1920×1080, 30fps. Capture the real interactive long page. Three chapters cover mechanical, electronic and digital synthesis. Models follow historical photos and diagrams; the page identifies acoustic and geometric simplifications. Voice and examples use one cue sheet. Each demo gets quiet space with no narration. Use 43px captions below the working model and its gallery title.

Avoid decorative transitions, invented historical hardware, music over sound examples and fake playback. One composition keeps the same DOM available across all exhibits. The film frames the same playable models, waveform and exhibit titles at phone-readable sizes. The separate soundtrack was generated from the same synthesis functions and parameters.
''')
(video/'STORYBOARD.md').write_text('# Artificial Voice\n\n'+'\n\n'.join(f'{c["start"]:.2f}s · {c["exhibit"]} · {c["caption"]}\n{c.get("text","Sound demonstration")}' for c in story['cues']))
print(video,duration)
