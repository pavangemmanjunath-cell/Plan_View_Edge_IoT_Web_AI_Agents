# How the film was made

Everything on screen is drawn or filmed by the code in this folder. Nothing is stock footage.

| File | What it does |
| --- | --- |
| `script.json` | The spoken lines, scene by scene. `R:` is Ravi and `L:` is Lakshmi. |
| `voice/voice.py` | Speaks the lines with the open Kokoro voice model (Apache 2.0) and checks them by transcription |
| `timeline.py` | Works out when each line starts, and writes `tl.json` |
| `blender/` | Models the people, monument, palms, buses, pods and solar field, and renders them as pictures. Needs `pip install bpy` and the CC0 files of the [MakeHuman](https://github.com/makehumancommunity/makehuman) repository. |
| `atlas.py` | Packs those pictures into `film/img` |
| `real.js` | Puts the pictures into one hazy, sunlit 3D world, and adds glow and film grain |
| `film.html` | The 3D scenes (Three.js). `frame(scene, seconds)` draws one frame. |
| `cap2.py` | Films the 3D scenes |
| `site2.py`, `site.py`, `shots2.py` | Films the real website |
| `score.py`, `sound.py` | Instruments, then the music, natural sound and voice for every scene |
| `voice/walla.py` | Speaks the short lines that become the background crowd |
| `join.py` | Joins the scenes into the story film and the contest cut |

It ran on Linux with Python 3, `playwright`, `sherpa-onnx`, `soundfile`, `numpy`, `scipy` and FFmpeg. The voice model is about 350 MB, so it is not included. Get `kokoro-multi-lang-v1_0` and `sherpa-onnx-whisper-base.en` from the [sherpa-onnx releases](https://github.com/k2-fsa/sherpa-onnx/releases) and put both in `voice/`. The paths in the scripts assume `film/tts` for the voice folder and `film/vendor` as a link to `web/vendor`. You do not need any of this to run EqualView.

To use your own voice, record each line as a 24 kHz mono WAV with the same file name (for example `crowd_0.wav`), replace the file in `voice/w`, then run `timeline.py`, film again and run `score.py`.

The rendered pictures in `film/img` (28 MB) are not in this folder. Run the `blender/` scripts and `atlas.py` to make them. The scripts hold the paths of the computer they ran on, so change those first.
