"""Build GLOBA animation layers from the single transparent PNG.
# Usage: python tools/globa_layers.py <globa.png> <out_dir>

Layers (all in the original 1254x1254 frame, exported later at web size):
- base: character with the waving hand removed (holes behind the thumb inpainted)
- hand: the waving hand only (rotated around the wrist in CSS)
- eyes_closed: base with both eyes painted closed (shown briefly to blink)
- mouth_{k}: local lower-lip/jaw warps for talking (k = open, mid, closed)
"""
import sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFilter

src = np.array(Image.open(sys.argv[1]).convert('RGBA')).astype(np.float32)
H, W = src.shape[:2]
out = sys.argv[2]
rgb, alpha = src[..., :3], src[..., 3]

# ---------------- hand layer ----------------
R, G, B = rgb[..., 0], rgb[..., 1], rgb[..., 2]
V = rgb.max(axis=2) / 255
yy, xx = np.mgrid[0:H, 0:W]
region = (xx < 372) & (yy > 455) & (yy < 902) & (xx > 30)
skin = (alpha > 20) & ((R - B) > 50) & (R > 165) & (G > 105) & (G < 0.84 * R)
hand = (region & skin).astype(np.uint8) * 255
# keep the largest connected component (the hand), close small gaps
hand = cv2.morphologyEx(hand, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
n, lab, stats, _ = cv2.connectedComponentsWithStats(hand)
big = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
hand = (lab == big).astype(np.uint8) * 255
hand = cv2.morphologyEx(hand, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
hand_soft = cv2.GaussianBlur(hand, (5, 5), 0).astype(np.float32) / 255
hand_layer = src.copy()
hand_layer[..., 3] = alpha * hand_soft

# base without the hand: inpaint colour and alpha under the removed area
remove = cv2.dilate(hand, np.ones((5, 5), np.uint8))
rgb8 = np.clip(rgb, 0, 255).astype(np.uint8)
a8 = alpha.astype(np.uint8).copy()
# Where the hand covered transparent background, the inpainted alpha stays ~0;
# next to hair/jacket it grows to opaque.
a_in = cv2.inpaint(a8, remove, 9, cv2.INPAINT_TELEA)
rgb_in = cv2.inpaint(rgb8, remove, 9, cv2.INPAINT_TELEA)
base = src.copy()
m = remove > 0
base[m, :3] = rgb_in[m]
a_new = np.where(a_in[m] > 140, 255, np.where(a_in[m] > 70, a_in[m], 0))
base[m, 3] = a_new
# leave the wrist (below the cut) opaque so the cuff overlaps cleanly
Image.fromarray(np.clip(base, 0, 255).astype(np.uint8)).save(f'{out}/base.png')
Image.fromarray(np.clip(hand_layer, 0, 255).astype(np.uint8)).save(f'{out}/hand.png')

# ---------------- closed eyes ----------------
def closed_eye(img, cx, cy, a, b, ang, lash_w):
    """Paint an eyelid over an elliptical eye opening, with a curved lash line."""
    h, w = img.shape[:2]
    mask = np.zeros((h, w), np.uint8)
    cv2.ellipse(mask, (cx, cy), (a, b), ang, 0, 360, 255, -1)
    mask_f = cv2.GaussianBlur(mask, (15, 15), 0).astype(np.float32) / 255
    # lid colour: skin just under the eye (no eyeshadow), slightly darker at the top
    under = np.zeros((h, w), np.uint8)
    cv2.ellipse(under, (cx, cy + b + 14), (int(a * 0.55), 6), ang, 0, 360, 255, -1)
    sel2 = (under > 0) & (img[..., 3] > 200)
    low = np.median(img[sel2, :3], axis=0)
    lid = low * 0.9
    # vertical gradient lid → lower skin, in the rotated frame
    t = np.cos(np.radians(ang)) * (yy - cy) - np.sin(np.radians(ang)) * (xx - cx)
    t = np.clip((t + b) / (2 * b), 0, 1)[..., None]
    col = lid * (1 - t) * 0.97 + low * t
    img[..., :3] = img[..., :3] * (1 - mask_f[..., None]) + col * mask_f[..., None]
    # lash line: lower arc of the ellipse shifted down (closed lid crease)
    lash = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(lash)
    pts = []
    for s in np.linspace(-1, 1, 40):
        lx, ly = s * a * 0.98, b * 0.35 + (1 - s * s) * b * 0.45
        r = np.radians(ang)
        pts.append((cx + lx * np.cos(r) - ly * np.sin(r), cy + lx * np.sin(r) + ly * np.cos(r)))
    d.line(pts, fill=255, width=lash_w, joint='curve')
    lash = np.array(lash.filter(ImageFilter.GaussianBlur(1.6))).astype(np.float32) / 255
    dark = np.array([38, 24, 20], np.float32)
    img[..., :3] = img[..., :3] * (1 - lash[..., None]) + dark * lash[..., None]
    return img

eyes = base.copy()
eyes = closed_eye(eyes, 564, 404, 54, 28, 2, 8)
eyes = closed_eye(eyes, 755, 372, 62, 26, -20, 8)
Image.fromarray(np.clip(eyes, 0, 255).astype(np.uint8)).save(f'{out}/eyes_closed.png')

# ---------------- mouth frames (local jaw / lower-lip warp) ----------------
def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)

y_top, y_peak, y_bot = 534.0, 586.0, 664.0
bump = np.where(yy < y_peak, smooth(y_top, y_peak, yy), 1 - smooth(y_peak, y_bot, yy))
xmask = smooth(592, 645, xx) * (1 - smooth(735, 772, xx))
for name, D in (('open', -9), ('mid', 13), ('closed', 24)):
    map_x = xx.astype(np.float32)
    map_y = (yy + D * bump * xmask).astype(np.float32)
    warped = cv2.remap(base, map_x, map_y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    Image.fromarray(np.clip(warped, 0, 255).astype(np.uint8)).save(f'{out}/mouth_{name}.png')
print('ok')
