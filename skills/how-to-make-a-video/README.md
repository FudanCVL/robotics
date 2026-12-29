# How to Make a Video

[中文教程](README.zh-CN.md) · [Storyboard reference](references/storyboard.md) · [Agent skill](SKILL.md)

Turn a research result into a narrated explainer. Edit a JSON storyboard, choose a voice and render a captioned MP4 plus a matching SRT. Run the Python scripts on their own or use the included agent skill.

[**Watch in English** · Kokoro · 18 s](examples/previews/kokoro.en.mp4)　 [**听中文样片** · 豆包俏皮女声 · 24 秒](examples/previews/doubao.zh.mp4)

![A WBench-Long example turns revisit rates into a chart and a hundred dots](examples/preview.gif)

Both samples use synthetic speech. The same result takes a different amount of time to explain in each language. The renderer measures each utterance before it draws the scene.

## Render your first video

Use Python 3.9+, FFmpeg with libx264 and AAC, and ffprobe. On macOS install FFmpeg with `brew install ffmpeg`. On Debian or Ubuntu install `ffmpeg espeak-ng fonts-dejavu-core fonts-noto-cjk`.

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/FudanCVL/robotics.git
cd robotics
git sparse-checkout set skills/how-to-make-a-video
cd skills/how-to-make-a-video
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python scripts/render.py examples/quickstart.json -o build/first.mp4
```

Open `build/first.mp4` and `build/first.srt`. The default voice runs locally using macOS `say` or eSpeak. For a silent draft, add `--tts silent --width 640 --fps 12`. Choose a new output name for each run or use `--force` to replace both files.

## Choose a voice

- **Mandarin** — [Doubao setup](README.zh-CN.md#豆包中文配音) reproduces the original voice preset. Only `--tts doubao` sends narration to Volcengine. It requires your own API key and may incur charges. For a local voice, run `python scripts/render.py examples/quickstart.zh.json -o build/local-zh.mp4`.
- **English** — Use the system voice for drafts or [set up offline Kokoro](references/storyboard.md#offline-english) to match the English sample.
- **Your own recordings** — Set `"audio": "media/intro.wav"` on a cue. The file takes precedence over every voice mode. Only the narration track is used.

## Pick a starting point

| Storyboard | English | 中文 | What to edit |
| --- | --- | --- | --- |
| Quick start | [4 scenes](examples/quickstart.json) | [4 段](examples/quickstart.zh.json) | Question, bar chart, 100 dots, takeaway |
| WBench | [20 scenes](examples/wbench.json) | [20 段](examples/wbench.zh.json) | Explain a benchmark and walk through five scoring criteria |
| WBench-Long | [13 scenes](examples/wbench-long.json) | [13 段](examples/wbench-long.zh.json) | Compare time limits, generation speed and memory |
| [Side by side](examples/compare.json) | English narration | 中英画面对照 | Replace the two bundled MP4s with your clips |

The paired scripts use the same data. When adapting them, translate the titles, labels and speech together. The renderer does not translate text. See the [seven layouts and cue syntax](references/storyboard.md).

The examples adapt the [WBench](https://github.com/meituan-longcat/WBench#wbench-iclr-2027) and [WBench-Long](https://github.com/meituan-longcat/WBench#wbench-long) explainers. Cards and charts stand in for the original footage and logos. Values are snapshots from the [project](https://meituan-longcat.github.io/WBench/) and [long-duration benchmark](https://meituan-longcat.github.io/WBench/long/). Check the relevant release before quoting rankings.

## Use as a skill

From this directory, link the folder into your agent’s skills directory. For example, with Codex on macOS or Linux, run

```bash
mkdir -p ~/.agents/skills
ln -s "$PWD" ~/.agents/skills/how-to-make-a-video
```

For Claude Code use `~/.claude/skills` instead. Keep this checkout in place. Open a new session and try

> Use $how-to-make-a-video to turn the main result in my paper into a 45-second explainer. Make separate English and Mandarin drafts. Keep the reported numbers identical. Use local voices for preview.

## Check and share

```bash
python -m unittest discover -s tests -v
python scripts/render.py examples/compare.json -o build/compare.mp4
python scripts/pack.py build/first.mp4 --mb 10 -o build/share.mp4
```

The renderer checks both stream durations and decodes the entire output. Listen once for names and numbers, then check the first and last frames of each comparison. The packer copies small files or re-encodes larger ones within a decimal MB budget. Keep the SRT alongside the master. Publishing is manual.

[MIT](LICENSE) covers the code and documentation in this folder. External services, voices, model weights, benchmark data and media retain their own terms. No weights, API keys or third-party demo clips are bundled.
