# 如何制作一条科研科普视频

[English](README.md) · [分镜字段说明](references/storyboard.md) · [给智能助手的工作流程](SKILL.md)

先看同一组数据的两种讲法。[中文样片用豆包俏皮女声，约 24 秒](examples/previews/doubao.zh.mp4)，[英文样片用 Kokoro，约 18 秒](examples/previews/kokoro.en.mp4)。两段都是合成语音。渲染器按每句话的实际时长安排画面、字幕和转场。

![把重访成功率画成柱状图，再用一百个圆点解释](examples/preview.gif)

## 先在本地跑通

需要 Python 3.9 以上、FFmpeg 和 ffprobe。macOS 可用 `brew install ffmpeg`。Debian 或 Ubuntu 可用 `sudo apt install ffmpeg espeak-ng fonts-dejavu-core fonts-noto-cjk`。

```bash
git clone --depth 1 --filter=blob:none --sparse https://github.com/FudanCVL/robotics.git
cd robotics
git sparse-checkout set skills/how-to-make-a-video
cd skills/how-to-make-a-video
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python scripts/render.py examples/quickstart.zh.json -o build/local-zh.mp4
python scripts/render.py examples/quickstart.json -o build/local-en.mp4
```

每条命令会输出一个带字幕的 MP4 和一份同名 SRT。默认只用本机语音。缺少语音时可加 `--tts silent` 先看画面，缺少中文字体时用 `--font` 指向本机的中文字体文件。重做时换文件名，或加 `--force` 覆盖这次指定的 MP4 和 SRT。

## 豆包中文配音

推荐沿用 WBench 中文原片的豆包语音合成 3.0 **俏皮女声**，语速为 1.15 倍。音色 ID 是 `multi_female_qiaopinv_v3_uranus_bigtts`，风格为“活泼俏皮，像短视频解说，带一点调侃”。可用 `--voice` 换成你已开通的其他 3.0 音色。

按[火山引擎接口说明](https://docs.volcengine.com/docs/doubao-voice/seed-tts-3-0-http-streaming?lang=zh)准备自己的 API Key。下面的命令会隐藏输入。仅在显式指定 `--tts doubao` 时，脚本才把未配录音的旁白逐句发给火山引擎，服务可能收费。每次重新渲染都会重新合成，请先用本地模式定稿。

```bash
export DOUBAO_API_KEY="$(python -c 'import getpass; print(getpass.getpass("Doubao API Key: "))')"
python scripts/render.py examples/quickstart.zh.json --tts doubao -o build/doubao.mp4
unset DOUBAO_API_KEY
```

密钥只放在环境变量里，别写进 JSON、脚本或对话。英文样片使用[离线 Kokoro](references/storyboard.md#offline-english)，也可以直接用本机英文语音。

## 改成自己的内容

1. 复制[中文短片](examples/quickstart.zh.json)或[英文短片](examples/quickstart.json)。先问一个观众能听懂的问题，再用一张图给答案，最后用一句话讲清楚这个结果为什么值得关注。
2. 修改 `title`、`subtitle` 和 `cues`。每句旁白对应一条字幕。`text` 决定屏幕显示，`say` 可以单独指定读法。例如 `{"text":"一共 289 道题。","say":"一共二百八十九道题。"}`。
3. 修改 `rows` 里的数值和单位。有实拍素材时参考[双视频对比](examples/compare.json)，替换 `files` 的两个路径。路径相对于 JSON 文件。指定 `{"text":"这是起点。","audio":"media/start.wav"}` 即可用自己的录音，原视频的声音不会混入。
4. 中英文各存一份分镜，分别翻译标题、图例和旁白，保留一致的实验数值。渲染器分别计时，不会自动翻译。检查模型名、单位、片尾、字幕换行和音画同步。
5. 用 `python scripts/pack.py build/local-zh.mp4 --mb 10 -o build/share.mp4` 生成限体积副本。`10` 是示例目标，按发布平台调整。工具不会自动上传。

| 完整分镜 | 中文 | 英文 |
| --- | --- | --- |
| WBench · 20 段 | [中文稿](examples/wbench.zh.json) | [English](examples/wbench.json) |
| WBench-Long · 13 段 | [中文稿](examples/wbench-long.zh.json) | [English](examples/wbench-long.json) |

把上面命令的输入文件换为对应分镜即可。示例沿用[项目](https://meituan-longcat.github.io/WBench/)和[长时评测](https://meituan-longcat.github.io/WBench/long/)的实验数据与讲解思路，原片中的演示素材和标志改用卡片、图表表达。引用榜单时请核对版本。

## 作为 Skill 使用

在本目录运行以下命令，再打开新的 Codex 会话。Claude Code 用户可将目录改为 `~/.claude/skills`。

```bash
mkdir -p ~/.agents/skills
ln -s "$PWD" ~/.agents/skills/how-to-make-a-video
```

> 用 $how-to-make-a-video 把这篇论文的核心结果做成一分钟中英双版科普视频。先用本机语音出预览，定稿后中文用豆包俏皮女声，英文用 Kokoro。两版分别导出 MP4 和 SRT，保留分镜。

运行 `python -m unittest discover -s tests -v` 可离线自测。本目录代码和文档使用 [MIT 许可](LICENSE)。语音服务、模型、数据和素材遵循各自的使用条款。
