#!/usr/bin/env python3
"""인물 스프라이트 실루엣 점검.

AI로 뽑은 스프라이트들을 까맣게 칠해 한 줄로 세운 그림을 만든다.
까만 모양만 보고도 누가 누군지 알 수 있어야 한다.

사용법:
    python3 tools/silhouette_test.py 스프라이트폴더 [결과.png]

- 폴더 안의 PNG를 이름순으로 읽는다. 기본값은 *_neutral.png만 고르고, 없으면 PNG 전부를 쓴다.
- 투명 PNG면 투명하지 않은 부분을 실루엣으로 쓴다.
- 배경이 칠해진 PNG면 네 귀퉁이 색을 배경으로 보고 비슷한 색을 지운다.
- 비슷한 실루엣 쌍(겹치는 면적 비율이 높은 쌍)을 숫자로도 알려 준다.

필요한 것: Pillow (pip install pillow)
"""
import glob
import os
import sys

from PIL import Image, ImageDraw, ImageOps

H = 480          # 한 칸 높이
GAP = 24
TOL = 40         # 배경색과의 거리 허용치


def mask_of(path):
    im = Image.open(path).convert("RGBA")
    alpha = im.getchannel("A")
    if alpha.getextrema()[0] < 250:          # 투명 부분이 있음
        return alpha.point(lambda a: 255 if a > 32 else 0)
    rgb = im.convert("RGB")
    w, h = rgb.size
    corners = [rgb.getpixel(p) for p in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))
    px = rgb.load()
    m = Image.new("L", (w, h), 0)
    mp = m.load()
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            if abs(r - bg[0]) + abs(g - bg[1]) + abs(b - bg[2]) > TOL:
                mp[x, y] = 255
    return m


def fit(m):
    box = m.getbbox() or (0, 0, m.width, m.height)
    m = m.crop(box)
    s = H / m.height
    return m.resize((max(1, int(m.width * s)), H), Image.LANCZOS)


def overlap(a, b):
    w = max(a.width, b.width)
    pa = Image.new("L", (w, H), 0)
    pb = Image.new("L", (w, H), 0)
    pa.paste(a, ((w - a.width) // 2, 0))
    pb.paste(b, ((w - b.width) // 2, 0))
    da, db = pa.load(), pb.load()
    inter = union = 0
    for y in range(0, H, 2):
        for x in range(0, w, 2):
            ia, ib = da[x, y] > 127, db[x, y] > 127
            inter += ia and ib
            union += ia or ib
    return inter / union if union else 0


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    folder = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(folder, "_silhouettes.png")
    files = sorted(glob.glob(os.path.join(folder, "*_neutral.png"))) or \
        sorted(f for f in glob.glob(os.path.join(folder, "*.png")) if not os.path.basename(f).startswith("_"))
    if not files:
        print("PNG 파일이 없습니다.")
        sys.exit(1)

    shapes = [(os.path.splitext(os.path.basename(f))[0], fit(mask_of(f))) for f in files]
    width = sum(s.width for _, s in shapes) + GAP * (len(shapes) + 1)
    sheet = Image.new("RGB", (width, H + 60), (236, 232, 224))
    draw = ImageDraw.Draw(sheet)
    x = GAP
    for name, s in shapes:
        black = Image.new("RGB", s.size, (20, 18, 24))
        sheet.paste(black, (x, 20), s)
        draw.text((x, H + 28), name, fill=(60, 60, 60))
        x += s.width + GAP
    sheet.save(out)
    print(f"저장: {out}")

    pairs = []
    for i in range(len(shapes)):
        for j in range(i + 1, len(shapes)):
            pairs.append((overlap(shapes[i][1], shapes[j][1]), shapes[i][0], shapes[j][0]))
    pairs.sort(reverse=True)
    print("\n가장 비슷한 쌍 (1.0에 가까울수록 실루엣이 겹침, 0.85 넘으면 손볼 것)")
    for v, a, b in pairs[:5]:
        flag = "  ← 손볼 것" if v > 0.85 else ""
        print(f"  {v:.2f}  {a} / {b}{flag}")


if __name__ == "__main__":
    main()
