"""Resolution-independent layouts adapted from the two WBench explainers."""

import subprocess
from functools import lru_cache
from pathlib import Path

from audio import split_caption
from PIL import Image, ImageDraw, ImageFont

PAPER, INK, GREEN, GOLD, GRAY = "#F3F8F5", "#10251E", "#057348", "#FFDD39", "#46615A"
LINE, WHITE, RED = "#DAE8DF", "#FFFFFF", "#CB3B32"


def ease(p):
    x = max(0, min(1, p))
    return x * x * (3 - 2 * x)


def choose_font(explicit, language):
    if explicit:
        return str(Path(explicit).resolve(strict=True))
    if language == "zh":
        for f in [
            "/System/Library/Fonts/Hiragino Sans GB.ttc",
            "/System/Library/Fonts/STHeiti Medium.ttc",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
            "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
            "C:/Windows/Fonts/msyh.ttc",
        ]:
            if Path(f).is_file():
                return f
        raise ValueError("Install a CJK font or use --font /path/to/font.ttc")
    for f in [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf",
        "C:/Windows/Fonts/arialbd.ttf",
    ]:
        if Path(f).is_file():
            return f
    return None


class Clip:
    """Decode only the frames needed. Never include a clip's own soundtrack."""

    def __init__(self, path, size, fps, frames):
        self.remaining = frames
        w, h = size
        self.size = size
        self.last = None
        self.proc = subprocess.Popen(
            [
                "ffmpeg",
                "-v",
                "error",
                "-nostdin",
                "-i",
                str(path),
                "-an",
                "-vf",
                f"fps={fps},scale={w}:{h}:force_original_aspect_ratio=decrease,format=rgb24,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2",
                "-frames:v",
                str(frames),
                "-f",
                "rawvideo",
                "-pix_fmt",
                "rgb24",
                "-",
            ],
            stdout=subprocess.PIPE,
        )

    def frame(self):
        if self.proc.stdout.closed:
            return self.last
        count = self.size[0] * self.size[1] * 3
        data = self.proc.stdout.read(count)
        if len(data) == count:
            self.last = Image.frombytes("RGB", self.size, data)
            self.remaining -= 1
            if not self.remaining:
                self.proc.stdout.close()
                if self.proc.wait():
                    raise ValueError("Clip decoder failed")
        else:
            self.proc.stdout.close()
            if self.proc.wait() or data or self.last is None:
                raise ValueError("Could not decode media")
        return self.last

    def close(self):
        if self.proc.poll() is None:
            self.proc.terminate()
        self.proc.stdout.close()
        self.proc.wait()


class Canvas:
    def __init__(self, width, font_path=None, language="en"):
        self.zh = language == "zh"
        self.size = (width, width * 9 // 16)
        self.scale = width / 1280
        self.face = choose_font(font_path, language)
        self.font = lru_cache(maxsize=128)(self.font)

    def px(self, n):
        return round(n * self.scale)

    def font(self, n):
        size = max(1, self.px(n))
        return (
            ImageFont.truetype(self.face, size)
            if self.face
            else ImageFont.load_default(size=size)
        )

    def box(self, coords, color, r=14):
        self.d.rounded_rectangle(tuple(map(self.px, coords)), self.px(r), fill=color)

    def text(self, x, y, s, size, color=INK, width=1170, anchor="mm"):
        while size > 15 and self.font(size).getlength(s) > self.px(width):
            size -= 1
        if self.font(size).getlength(s) > self.px(width) + 1:
            raise ValueError(f"Text does not fit. Shorten or split: {s}")
        self.d.text(
            (self.px(x), self.px(y)), s, font=self.font(size), fill=color, anchor=anchor
        )

    def caption(self, s):
        lines = split_caption(s)
        y = 654 if len(lines) == 1 else 631
        w = min(
            602,
            max(self.font(32).getlength(line) for line in lines) / self.scale / 2 + 23,
        )
        self.box(
            (640 - w, y - 31, 640 + w, 686 if len(lines) == 1 else 699),
            (8, 22, 17, 231),
            14,
        )
        for j, line in enumerate(lines):
            self.text(640, y + 39 * j, line, 32, WHITE, 2 * w - 32)

    def header(self, sc):
        self.text(640, 78, sc["title"], 57)
        self.text(640, 145, sc.get("subtitle", ""), 30, GRAY)

    def card(self, sc, p):
        self.text(640, 246, sc["title"], 93, INK, 1130)
        self.text(640, 363, sc.get("subtitle", ""), 47, GREEN, 1100)
        if sc.get("tag"):
            s = sc["tag"]
            y = 490 + 28 * (1 - ease(p * 5))
            w = min(555, self.font(35).getlength(s) / self.scale / 2 + 30)
            self.box((640 - w, y - 38, 640 + w, y + 38), GOLD)
            self.text(640, y, s, 35, INK, 2 * w - 36)

    def bars(self, sc, p):
        self.header(sc)
        rows = sc["rows"]
        maximum = sc.get("max", max(r[1] for r in rows) or 1)
        gap = min(106, 392 / len(rows))
        for i, (name, value) in enumerate(rows):
            y = 383 + (i - (len(rows) - 1) / 2) * gap
            self.text(350, y, name, min(32, int(gap * 0.6)), INK, 300, "rm")
            self.box((378, y - 12, 1028, y + 12), LINE, 12)
            frac = value / maximum * ease((p - 0.48 * i / len(rows)) / 0.25)
            if frac > 0:
                self.box((378, y - 12, 378 + 650 * frac, y + 12), GREEN, 12)
            self.text(
                1060,
                y,
                f"{value:g}" + sc.get("unit", ""),
                min(34, int(gap * 0.6)),
                GREEN,
                168,
                "lm",
            )

    def dots(self, sc, p):
        self.header(sc)
        change = ease((p - 0.46) / 0.23)
        count = round(sc["before"] * (1 - change) + sc["after"] * change)
        for j in range(100):
            x = 233 + (j % 10) * 41
            y = 190 + (j // 10) * 41
            self.box(
                (x, y, x + 31, y + 31), GREEN if j * 37 % 100 < count else "#E8927E", 16
            )
        if 0 < change < 1:
            return
        self.text(914, 290, sc["labels"][int(change > 0.5)], 36, GRAY, 510)
        self.text(914, 395, str(count), 114, GREEN if change < 0.5 else RED)
        self.text(
            914,
            501,
            sc.get("unit", "共 100 次" if self.zh else "out of 100"),
            33,
            INK,
            470,
        )

    def race(self, sc, p):
        self.header(sc)
        rows = sc["rows"]
        duration = sc.get("max", 60)
        clock = max(r[1] * r[2] for r in rows) * ease(p / 0.89)
        gap = 375 / len(rows)
        for j, (name, cost, limit) in enumerate(rows):
            y = 210 + gap * (j + 0.5)
            reach = min(clock / cost, limit)
            finished = reach >= limit
            color = RED if finished and limit < duration else GREEN
            size = min(29, int(gap * 0.79))
            self.text(328, y, name, size, INK, 285, "rm")
            self.box((350, y - 6, 1040, y + 6), LINE, 6)
            if reach > 0:
                self.box((350, y - 6, 350 + 690 * reach / duration, y + 6), color, 6)
            self.text(
                1060,
                y,
                f"{reach:.1f}" + (" 分钟" if self.zh else " min"),
                size,
                color,
                160,
                "lm",
            )
        self.text(
            700,
            186,
            f"计算时间    {clock / 60:.1f} 小时"
            if self.zh
            else f"Compute time    {clock / 60:.1f} h",
            23,
            GRAY,
        )

    def table(self, sc, p):
        self.header(sc)
        rows = sc["rows"]
        n = len(sc["columns"])
        x = [75] + [435 + 745 * (j + 1) / (n - 1) for j in range(n - 1)]
        self.box((48, 185, 1232, 241), GREEN)

        def draw_row(y, row, color):
            for j, value in enumerate(row):
                self.text(
                    x[j],
                    y,
                    str(value),
                    25,
                    color,
                    365 if not j else 735 / (n - 1) - 5,
                    "lm" if not j else "rm",
                )

        draw_row(212, sc["columns"], WHITE)
        offset = (len(rows) - 6) * ease((p - 0.14) / 0.69) if len(rows) > 6 else 0
        for k, row in enumerate(rows):
            y = 272 + (k - offset) * 57
            if 256 <= y <= 573:
                self.box((48, y - 25, 1232, y + 25), WHITE, 10)
                draw_row(y, row, INK)

    def draw(self, sc, i, caption, clips):
        self.im = Image.new("RGB", self.size, PAPER)
        self.d = ImageDraw.Draw(self.im, "RGBA")
        p = i / max(1, sc["frames"] - 1)
        kind = sc.get("type", "card")
        if kind == "clip":
            self.im.paste(clips[0].frame())
            self.box((66, 47, 1214, 128), (8, 22, 17, 200))
            self.text(640, 87, sc["title"], 45, WHITE, 1100)
        elif kind == "compare":
            self.header(sc)
            for j, clip in enumerate(clips):
                x = 32 + j * 620
                self.im.paste(clip.frame(), (self.px(x), self.px(190)))
                self.text(x + 298, 566, sc["labels"][j], 32, INK, 590)
        else:
            getattr(self, kind)(sc, p)
        self.caption(caption)
        return self.im
