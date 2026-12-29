---
name: how-to-make-a-video
description: Create a narrated research explainer, benchmark walkthrough or side-by-side demo from a paper, data or local clips. Use for 科研科普视频、论文解说、中文豆包配音、英文配音、中英双版、字幕和视频压缩. Produces editable JSON, H.264 MP4 and synchronized SRT.
---

# How to Make a Video

Use the scripts relative to this skill folder. Keep the user's storyboard, media and outputs together in their project directory. Resolve script locations before changing directories.

## Build the story

1. Identify the audience, target length, language and one claim the viewer should remember. Check the source table, units, denominator and release date. Preserve uncertainty and attribution.
2. Start with a concrete question. Follow it with a demonstration, one measured result and a takeaway. Pick the shortest suitable example from [English](examples/quickstart.json) or [中文](examples/quickstart.zh.json). For longer stories, inspect the corresponding WBench or WBench-Long example listed in [the guide](README.md).
3. Write short cues in the viewer's language, one breath per caption. Keep names and numbers legible in `text` and spell out ambiguous pronunciations in `say`. Follow the [scene reference](references/storyboard.md). Use only authorized clips. Replace missing footage with a labeled illustration or chart and update any narration that refers to it.
4. For two languages, create separate `story.en.json` and `story.zh.json` files. Translate headers, labels and narration. Compare data, qualifiers and conclusions across files. Let each narrator set the timing.

## Render and review

- Check Python, Pillow, ffprobe and FFmpeg with libx264. Use the skill's virtual environment if available. See [setup](README.md) or [中文教程](README.zh-CN.md).
- Preview locally with `python scripts/render.py story.en.json --width 640 --fps 12 --tts silent -o build/draft.mp4`. Substitute the actual paths. Inspect frames for cropped text, missing glyphs and misleading labels.
- Prefer local speech or supplied recordings for drafts. For a requested Mandarin Doubao voice, use `--tts doubao` with `DOUBAO_API_KEY` already in the environment. This sends spoken text to Volcengine and may cost money. Keep keys out of files and chat. If unavailable, provide a clearly labeled local preview and the [setup steps](README.zh-CN.md#豆包中文配音). For English use `--tts kokoro` when the model is present, otherwise use `--tts auto`.
- Render each language to a separate output, e.g. `python scripts/render.py story.zh.json --tts doubao --width 1920 -o build/final.zh.mp4`. Check the built-in verification result. Listen for names, quantities and clipped endings. Compare captions against narration and confirm the intended view is visible when mentioned.
- If a size limit applies, create a separate copy with `python scripts/pack.py build/final.zh.mp4 --mb 10 -o build/share.zh.mp4`. Check the packed file again. Deliver the storyboard, MP4 and SRT, state which voice ran, and describe any substitutions. Publish only to destinations requested by the user.
