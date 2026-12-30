"""Repaints a texture in flat tones, as if it had been drawn: what is alike becomes one colour, and the
light in it goes in steps. Edges and dark cracks stay where they are, so whatever lines up with it still does.

    python flat.py in.png out.png [--tones 7] [--soft 0.35] [--by 24] [--greys]

--by: how different two colours may be and still become one. --greys: for somebody almost black, the
tones of the game's jester. Needs numpy and opencv.
"""
import argparse, cv2, numpy as np

a = argparse.ArgumentParser(); a.add_argument('src'); a.add_argument('out'); a.add_argument('--tones', type=int, default=7); a.add_argument('--soft', type=float, default=.35); a.add_argument('--by', type=float, default=24); a.add_argument('--at', type=int, default=9); a.add_argument('--greys', action='store_true')
a = a.parse_args()
im = cv2.imread(a.src, 1)
if a.greys:
    for _ in range(3): im = cv2.bilateralFilter(im, 9, 22, 7)
    grey, steps = im.mean(2), [(0, (38, 28, 30)), (20, (57, 45, 47)), (42, (92, 80, 82)), (74, (131, 120, 122)), (118, (190, 185, 188))]
    out = np.zeros(im.shape, 'f4'); out[:] = steps[0][1]
    for t, c in steps[1:]: w = np.clip((grey - t) / 5 + .5, 0, 1)[..., None]; out = out * (1 - w) + np.array(c, 'f4') * w
else:
    flat = cv2.pyrMeanShiftFiltering(im, a.at, a.by, maxLevel=1)
    for _ in range(2): flat = cv2.bilateralFilter(flat, 7, 26, 5)
    lab = cv2.cvtColor(flat.astype('f4') / 255, cv2.COLOR_BGR2LAB)
    l = lab[..., 0] / 100 * a.tones; low = np.floor(l); f = l - low
    lab[..., 0] = (low + np.clip((f - .5) / a.soft + .5, 0, 1)) / a.tones * 100
    lab[..., 1:] *= 1.08
    out = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR) * 255
cv2.imwrite(a.out, np.clip(out + .5, 0, 255).astype('u1'))
