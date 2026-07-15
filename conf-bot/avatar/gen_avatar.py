"""Generate a simple dot avatar for your concierge's Slack profile.

Tweak the two colors to match your event's brand (sample them from the
conference site hero) and run:  python gen_avatar.py
Upload the result under your Slack app's Basic Information → Display Information.
"""
from PIL import Image, ImageDraw

S = 1024

BG = (156, 209, 236)   # background — sample from your event's site
DOT = (232, 150, 75)   # the dot — ditto


def avatar(bg, dot, path, dot_ratio=0.56):
    img = Image.new("RGB", (S, S), bg)
    d = ImageDraw.Draw(img)
    r = S * dot_ratio / 2
    cx = cy = S / 2
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=dot)
    img.save(path)


if __name__ == "__main__":
    avatar(BG, DOT, "avatar.png")
    print("done")
