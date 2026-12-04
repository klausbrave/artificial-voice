# Five preserved exhibits

The Egyptian sistrum, bullroarer, Ctesibius’s hydraulis, sounding Memnon colossus and Heron’s singing birds are playable here. The main gallery starts with Darwin. Keep these five on the main branch for future research and editing.

## Open the local archive

From the repository root, run `bun install`, `bun run build`, then `bun run dev`. Open the [local archive preview](http://127.0.0.1:5321/?archive=early). It loads the original thirteen-exhibit tour, including its 50-cue narration. Choose a device from **Jump to a device**, manipulate the model or play its guided example. The **Original** tab identifies the object or text used as evidence. The ordinary [local gallery](http://127.0.0.1:5321/) and the production build show the eight-exhibit tour.

| Exhibit | Start here | Working controls |
| --- | --- | --- |
| Egyptian sistrum | [Open sistrum](http://127.0.0.1:5321/?archive=early#sistrum) | Shake the frame and inspect the loose rings. |
| Bullroarer | [Open bullroarer](http://127.0.0.1:5321/?archive=early#bullroarer) | Swing the cord and vary the blade speed. |
| Ctesibius’s hydraulis | [Open hydraulis](http://127.0.0.1:5321/?archive=early#hydraulis) | Pump the supply and pick one of five pipe keys. |
| Sounding Memnon colossus | [Open Memnon](http://127.0.0.1:5321/?archive=early#memnon) | Move the sun to hear the illustration of Strabo’s account. |
| Heron’s singing birds | [Open Heron’s birds](http://127.0.0.1:5321/?archive=early#heron) | Pour water and dip the whistle outlet to change the call. |

## Where the work lives

- [Exhibit catalog](exhibits.js) holds the historical text, sources, control ranges and uncertainties for all five. The [research history](../../docs/synthetic-voice-history.md) gives the wider context.
- The [3D model module](models.js) builds the water organ and birds and animates all five devices. The [sculpted objects](../ancient-objects.js) supply the sistrum, bullroarer and Memnon geometry. The [studio portraits](../media/studio/) and [original contact sheet](../../docs/media/archive/studio-sheet-before-darwin-cut.jpg) preserve their visual references.
- To render a new portrait, pass an archive ID explicitly, for example `bun run render:studio sistrum`. The [studio tool](../../tools/vork/render.mjs) opens the archive model in its own local server. The default render batch covers the eight public exhibits.
- [Sound generation](../early-sound.js), [lesson scores](../early-lessons.js) and [pointer and keyboard controls](../device-interaction.js) run the demonstrations. The [historical references](../history-references.js) hold the image credits.
- The [archive tour](tour.js) pairs the original [50-cue timeline](story.json) with a [newly narrated soundtrack](story.mp3).
- Run `bun run test` from the repository root. The [gallery tests](../../tests/artificial-voice.test.js) check archive membership, separation from the public story and audible lesson output.
