"""What can be carried. The working end towards -z, and whoever holds it at +z. Where a hand takes hold of each (GRIPS in
src/tools/catalogue.ts) its size cannot change without fitting the fingers again. Run: python tools/blender/bag.py"""
import math, os
from kit import *
from stuffs import STUFFS

PI = math.pi
def ribbed(n, r, d, z0, z1, k=4):
    """A grip: `n` ridges along z round a cylinder, `d` high."""
    ring = lambda z, q: [((r + d * q * (i % k in (1, 2))) * math.cos(i / (n * k) * TAU), (r + d * q * (i % k in (1, 2))) * math.sin(i / (n * k) * TAU), z) for i in range(n * k)]
    return loft([ring(z0, 0), ring(z0 + .002, 1), ring(z1 - .002, 1), ring(z1, 0)], (False, False))
turned = lambda profile, n=40, at=(0, 0, 0): lathe(profile, n, at, 'z')

# ---------------------------------------------------------------- torch: painted tin, a head that opens like a bell, a sliding switch
t = Thing('torch')
t.add(turned([(.0195, .083), (.0195, -.050), (.0205, -.056), (.0245, -.062), (.0315, -.070), (.0352, -.078), (.0362, -.086), (.0362, -.100)], 48), 'sky_paint', sharp=50)
for z in (.0, -.0505): t.add(turned([(.0195, z + .0024), (.0206, z + .0015), (.0206, z - .0015), (.0195, z - .0024)], 40), 'chrome')
t.add(ribbed(26, .0194, .0011, .012, .080), 'sky_paint', sharp=30)
t.add(turned([(.0192, .082), (.0212, .083), (.0214, .096), (.0202, .101), (.015, .1035), (0, .104)][::-1], 40), 'chrome', sharp=45)
t.add(tube([(.0095 * math.cos(a), .0095 * math.sin(a), .1065 + .003 * math.sin(a)) for a in np.linspace(0, TAU, 25)], .0016, 8), 'chrome')
t.add(turned([(.0310, -.1045), (.0322, -.1138), (.0350, -.1146), (.0374, -.1128), (.0374, -.0985), (.0362, -.0975)], 48), 'chrome', sharp=45)
t.add(ribbed(40, .0372, .0008, -.111, -.100), 'chrome', sharp=30)
t.add(turned([(.0312, -.1080), (.0290, -.1010), (.0245, -.0935), (.0170, -.0880), (.0075, -.0855), (.0055, -.0850)], 40), 'reflector', sharp=70)
t.add(turned([(.0055, -.085), (.0055, -.0905), (.0050, -.0915)], 16), 'brass'); t.add(turned([(.0046, -.0915), (.0062, -.0950), (.0058, -.0990), (.0035, -.1020), (0, -.1030)], 16), 'bulb', sharp=70)
sw = lambda hx, hz, y, r: [(x, y, z - .020) for x, z in rect(hx, hz, r, 5)]
t.add(loft([sw(.0092, .0190, .0165, .006), sw(.0092, .0190, .0205, .006), sw(.0080, .0178, .0216, .005)]), 'chrome', sharp=40); t.add(loft([sw(.0048, .0140, .0210, .002), sw(.0048, .0140, .0219, .002)]), 'ink')
t.add(moved(box(-.0044, .0044, 0, .0046, -.0056, .0056), (0, .0212, -.0140)), 'butter_paint', .0012, 2)
for k in range(4): t.add(moved(box(-.0040, .0040, .0044, .0052, -.0005, .0005), (0, .0212, -.0170 + k * .002)), 'butter_paint')

# ---------------------------------------------------------------- binoculars: two barrels, a bridge, a wheel
t = Thing('binoculars')
for s in (-1, 1):
    at = (s * .036, 0, 0); eye = (s * .031, 0, 0)
    t.add(turned([(.0212, .0205), (.0262, .0165), (.0294, .0105), (.0302, .0040), (.0302, -.0600)], 44, at), 'mint_hide', sharp=50)
    t.add(turned([(.0302, -.0585), (.0314, -.0600), (.0316, -.0745), (.0300, -.0768), (.0272, -.0760), (.0262, -.0690)], 44, at), 'ink_shiny', sharp=45)
    t.add(turned([(.0304, .0050), (.0312, .0038), (.0312, .0010), (.0304, -.0002)], 44, at), 'brass')
    t.add(turned([(0, -.0722), (.012, -.0716), (.021, -.0700), (.0264, -.0676)][::-1], 36, at), 'lens', sharp=80)
    t.add(turned([(.0186, .0520), (.0186, .0150)], 36, eye), 'mint_paint'); t.add(turned([(.0200, .0360), (.0212, .0345), (.0212, .0250), (.0200, .0235)], 36, eye), 'brass', sharp=30)
    t.add(ribbed(24, .0200, .0010, .046, .064), 'ink_dull', sharp=30, bend=lambda P, e=eye: P + np.array(e))
    t.add(turned([(.0110, .0690), (.0145, .0765), (.0190, .0800), (.0222, .0790), (.0226, .0740), (.0206, .0630), (.0186, .0500)], 36, eye), 'rubber', sharp=60)
    t.add(turned([(.0116, .0700), (.006, .0716), (0, .0720)], 24, eye), 'lens', sharp=80)
    t.add(tube([(s * .0665 + .0045 * math.cos(a), .004 + .0045 * math.sin(a) + .008, -.0060) for a in np.linspace(0, TAU, 15)], .0011, 6, up=(0, 0, 1)), 'chrome')
# the bridge: a plate before and one behind the wheel, and the rod they turn on
for z0, z1, hy in ((-.0480, -.0360, .0085), (-.0040, .0080, .0080)):
    q = np.array([(-.030, -hy), (-.010, -hy * .62), (.010, -hy * .62), (.030, -hy), (.030, hy), (.010, hy * .8 + .003), (-.010, hy * .8 + .003), (-.030, hy)])
    t.add(loft([front(q, z0, (0, .004)), front(q, z1, (0, .004))]), 'ink_shiny', .0016, 2, sharp=45)
t.add(turned([(0, .0420), (.0058, .0415), (.0062, .0400), (.0062, -.0520), (.0052, -.0535), (0, -.0540)], 24, (0, .006, 0)), 'brass', sharp=40)
t.add(turned([(.0062, .0320), (.0105, .0318), (.0115, .0300), (.0115, .0140), (.0105, .0122), (.0062, .0120)], 30, (0, .006, 0)), 'ink_shiny', sharp=40); t.add(ribbed(28, .0114, .0010, .0135, .0305), 'ink_dull', sharp=30, bend=lambda P: P + np.array((0, .006, 0)))

# ---------------------------------------------------------------- camera: one that hands over its picture. Cream shell, dark hide, three stripes
t = Thing('camera')
def slab(rows): return loft([np.c_[q[:, 0], np.full(len(q), y), z + q[:, 1]] for q, y, z in rows])
B = lambda k, z=0.: rect(.074 - k, .036 - k, .014 - k * .6, 6)
t.add(slab([(B(.0030), -.0520, 0), (B(.0008), -.0510, 0), (B(0), -.0485, 0), (B(0), -.0260, 0), (B(.0), .0300, 0), (B(0), .0455, 0), (B(.0010), .0486, 0), (B(.0040), .0500, 0)][::-1]), 'cream_paint', sharp=42, fine=.05)
# the lip the picture comes out of
lip = lambda k, z0: [(x, y) for x, y in rect(.0700 - k, .0180 - k, .008, 5)]
t.add(loft([front(np.array(lip(0, 0)), -.030, (0, -.034)), front(np.array(lip(0, 0)), -.060, (0, -.034)), front(np.array(lip(.0014, 0)), -.0636, (0, -.034)), front(np.array(lip(.0045, 0)), -.0650, (0, -.034))]), 'cream_paint', sharp=42)
t.add(loft([front(rect(.0520, .0036, .0016, 3), -.0646, (0, -.0375)), front(rect(.0520, .0036, .0016, 3), -.0658, (0, -.0375))]), 'chrome', .0004, 1); t.add(loft([front(rect(.0500, .0018, .0009, 3), -.0650, (0, -.0375)), front(rect(.0500, .0018, .0009, 3), -.0661, (0, -.0375))]), 'ink')
for i, c in enumerate(('tomato_paint', 'butter_paint', 'mint_paint')): t.add(box(-.0600, .0600, -.0245 - i * .0032, -.0216 - i * .0032, -.0657, -.0600), c, .0003, 1)
# hide in front, with the lens standing out of it
t.add(loft([front(rect(.0660, .0290, .008, 5), -.0352, (0, .0170)), front(rect(.0660, .0290, .008, 5), -.0370, (0, .0170)), front(rect(.0652, .0282, .0075, 5), -.0376, (0, .0170))]), 'dark_hide', sharp=40)
L = (.012, .012, 0)
t.add(turned([(.0290, -.0365), (.0290, -.0440), (.0280, -.0452), (.0252, -.0455), (.0252, -.0560), (.0244, -.0570)][::-1], 48, L), 'ink_shiny', sharp=40); t.add(ribbed(44, .0251, .0009, -.0550, -.0470), 'ink_dull', sharp=30, bend=lambda P: P + np.array(L))
t.add(turned([(.0246, -.0564), (.0250, -.0585), (.0232, -.0606), (.0214, -.0600), (.0196, -.0560)][::-1], 48, L), 'chrome', sharp=45); t.add(turned([(.0200, -.0565), (.0150, -.0520), (.0125, -.0515)][::-1], 40, L), 'ink'); t.add(turned([(0, -.0562), (.0060, -.0552), (.0100, -.0533), (.0130, -.0512)][::-1], 36, L), 'lens', sharp=80)
for a in range(10): b = a * TAU / 10; t.add(moved(box(-.0004, .0004, .0262, .0280, -.0459, -.0450), L, (0, 0, b)), 'china')
# flash, and the window one looks through
t.add(loft([front(rect(.0190, .0125, .003, 4), -.0365, (-.044, .030)), front(rect(.0190, .0125, .003, 4), -.0418, (-.044, .030)), front(rect(.0172, .0107, .002, 4), -.0426, (-.044, .030)), front(rect(.0168, .0103, .002, 4), -.0405, (-.044, .030))]), 'chrome', sharp=40)
for k in range(8): t.add(box(-.0605 + .0002, -.0275, .0205 + k * .0025, .0205 + k * .0025 + .0012, -.0414, -.0402), 'flash_glass', .0004, 1)
t.add(box(-.0608, -.0272, .0198, .0402, -.0406, -.0398), 'flash_glass')
V = (-.045, .0535, 0)
t.add(slab([(rect(.0200, .0220, .005, 5) , .0480, 0), (rect(.0200, .0220, .005, 5), .0585, 0), (rect(.0188, .0208, .005, 5), .0612, 0), (rect(.0160, .0180, .004, 5), .0622, 0)][::-1]), 'cream_paint', sharp=42, bend=lambda P: P + np.array((-.045, 0, 0)))
t.add(loft([front(rect(.0135, .0048, .0015, 3), -.0218, V[:2]), front(rect(.0135, .0048, .0015, 3), -.0232, V[:2])]), 'ink_shiny'); t.add(loft([front(rect(.0110, .0036, .001, 3), -.0225, V[:2]), front(rect(.0110, .0036, .001, 3), -.0236, V[:2])]), 'lens')
t.add(loft([front(rect(.0140, .0068, .004, 5), .0210, V[:2]), front(rect(.0140, .0068, .004, 5), .0262, V[:2]), front(rect(.0126, .0054, .003, 5), .0275, V[:2]), front(rect(.0090, .0036, .002, 5), .0262, V[:2])], (True, True)), 'rubber', sharp=50); t.add(loft([front(rect(.0088, .0034, .002, 4), .0263, V[:2]), front(rect(.0088, .0034, .002, 4), .0266, V[:2])]), 'lens')
# on top: what is pressed, and a wheel that has stopped counting
t.add(lathe([(.0140, .0492), (.0142, .0512), (.0128, .0524), (.0112, .0520)], 30, (.052, 0, -.006)), 'chrome', sharp=45); t.add(lathe([(.0110, .0495), (.0110, .0568), (.0098, .0585), (.0060, .0592), (0, .0594)], 30, (.052, 0, -.006)), 'tomato_paint', sharp=50)
t.add(lathe([(.0100, .0492), (.0100, .0528), (.0090, .0538), (0, .0540)], 28, (.014, 0, .004)), 'ink_shiny', sharp=40)
for a in range(12): t.add(moved(box(-.0003, .0003, .0540, .0542, .0055, .0085), (.014, 0, .004), (0, a * TAU / 12, 0)), 'china')
# its back, which is all that whoever takes the picture sees of it: the door for the film, its catch, a small window
t.add(loft([front(rect(.0480, .0370, .006, 5), .0350, (-.0180, -.0060)), front(rect(.0480, .0370, .006, 5), .0374, (-.0180, -.0060)), front(rect(.0466, .0356, .005, 5), .0384, (-.0180, -.0060))]), 'dark_hide', sharp=40)
t.add(loft([front(rect(.0492, .0382, .007, 5), .0350, (-.0180, -.0060)), front(rect(.0492, .0382, .007, 5), .0364, (-.0180, -.0060))]), 'chrome', sharp=40)
t.add(loft([front(rect(.0110, .0070, .002, 4), .0380, (-.0480, .0170)), front(rect(.0110, .0070, .002, 4), .0394, (-.0480, .0170))]), 'chrome', .0005, 1); t.add(loft([front(rect(.0092, .0052, .0012, 4), .0390, (-.0480, .0170)), front(rect(.0092, .0052, .0012, 4), .0397, (-.0480, .0170))]), 'tomato_glass')
t.add(box(.0215, .0275, -.0160, .0040, .0376, .0404), 'chrome', .0012, 2)
for k in range(5): t.add(box(.0222, .0268, -.0135 + k * .0035, -.0121 + k * .0035, .0402, .0410), 'chrome', .0003, 1)
for y in (-.0300, .0180): t.add(lathe([(0, y - .008), (.0024, y - .0075), (.0024, y + .0075), (0, y + .008)], 12, (-.0672, 0, .0366)), 'chrome')
for s in (-1, 1): t.add(tube([(s * (.0745 + .0032 * math.sin(a / 2)), .0335 + .0055 * math.cos(a), -.004 + .0055 * math.sin(a)) for a in np.linspace(0, TAU, 17)], .0011, 6), 'chrome')

# ---------------------------------------------------------------- radio: red enamel, bright trim, cloth behind bars
t = Thing('radio')
R = lambda k, z: front(rect(.086 - k, .052 - k, .016 - k * .7, 7), z)
t.add(loft([R(.0045, -.0300), R(.0014, -.0290), R(0, -.0262), R(0, .0262), R(.0010, .0284), R(.0030, .0297), R(.0060, .0300)]), 'tomato_paint', sharp=42, fine=.06)
t.add(loft([R(-.0008, -.0032), R(-.0016, -.0024), R(-.0016, .0024), R(-.0008, .0032)], (False, False)), 'chrome', sharp=50)
g = lambda k, z: front(rect(.0370 - k, .0390 - k, .007, 5), z, (-.0365, -.0010))
t.add(loft([g(-.0024, .0292), g(-.0024, .0318), g(-.0012, .0328), g(.0006, .0326), g(.0014, .0304)], (False, False)), 'chrome', sharp=50); t.add((g(.0008, .0306), [tuple(range(24))]), 'speaker_cloth')
for k in range(11): y = -.0010 + (k - 5) * .0066; w = .0362 - (.003 if abs(k - 5) == 5 else 0); t.add(moved(box(-w, w, -.0014, .0014, 0, .0022), (-.0365, y, .0306)), 'chrome', .0007, 1)
# the scale, with a needle that points at nothing, and the two knobs under it
D = (.0420, .0300)
s_ = lambda k, z: front(rect(.0360 - k, .0125 - k, .004, 5), z, D)
t.add(loft([s_(-.0016, .0292), s_(-.0016, .0314), s_(-.0006, .0322), s_(.0008, .0318), s_(.0010, .0306)], (False, False)), 'chrome', sharp=50); t.add((s_(.0008, .0308), [tuple(range(24))]), 'dial_paper')
for k in range(19): h = .0042 if k % 3 == 0 else .0024; x = D[0] - .0305 + k * .0610 / 18; t.add(box(x - .0003, x + .0003, D[1] + .0070 - h, D[1] + .0070, .0308, .0311), 'ink')
for k in range(10): x = D[0] - .0305 + k * .0610 / 9; t.add(box(x - .0003, x + .0003, D[1] - .0078, D[1] - .0056, .0308, .0311), 'tomato_paint')
t.add(box(D[0] - .0305, D[0] + .0305, D[1] - .0004, D[1] + .0004, .0308, .0311), 'ink'); t.add(box(D[0] + .0062, D[0] + .0074, D[1] - .0100, D[1] + .0100, .0310, .0316), 'tomato_paint')
for x, y, r in ((.0510, -.0080, .0185), (.0510, -.0365, .0100)):
    c = (x, y, 0); t.add(turned([(r + .0016, .0292), (r + .0016, .0306), (r + .0004, .0312), (r - .002, .0312)][::-1], 36, c), 'chrome', sharp=45)
    t.add(turned([(0, .0384), (r * .55, .0382), (r * .62, .0374), (r * .72, .0374), (r * .86, .0382), (r * .97, .0372), (r, .0350), (r, .0300)], 36, c), 'ivory', sharp=50); t.add(ribbed(int(r * 1700), r - .0002, .0007, .0312, .0366), 'ivory', sharp=30, bend=lambda P, c=c: P + np.array(c)); t.add(moved(box(-.0006, .0006, r * .30, r * .90, .0378, .0385), c, (0, 0, -.6)), 'tomato_paint')
# handle, on two bright pins, and the aerial, pulled right out
hd = curve([(-.0700, .0460, 0), (-.0692, .0640, 0), (-.0600, .0800, 0), (-.0400, .0838, 0), (.0400, .0838, 0), (.0500, .0800, 0), (.0592, .0640, 0), (.0600, .0460, 0)], 6)
t.add(tube(hd, .0052, 12, .62, up=(0, 0, 1)), 'ivory', sharp=60)
for x in (-.0700, .0600): t.add(turned([(0, .0072), (.0040, .0066), (.0048, .0050), (.0048, -.0050), (.0040, -.0066), (0, -.0072)], 16, (x, .0535, 0)), 'chrome', sharp=50); t.add(lathe([(.0085, .0490), (.0088, .0525), (.0068, .0542), (0, .0545)], 18, (x, 0, 0)), 'chrome')
a0, a1 = A(.0740, .0450, -.0180), A(.1300, .2720, -.0260); d = unit(a1 - a0); p = lambda k: a0 + (a1 - a0) * k
t.add(lathe([(.0085, .0480), (.0085, .0530), (.0060, .0560), (0, .0565)], 18, (.0745, 0, -.018)), 'chrome')
for k0, k1, r in ((0, .30, .0034), (.29, .55, .0027), (.54, .78, .0020), (.77, 1., .0014)): t.add(tube([p(k0), p(k1)], r, 10), 'chrome', sharp=50); t.add(tube([p(k1 - .012), p(k1)], r + .0005, 10), 'chrome', sharp=50)
t.add(lathe([(0, -.0060), (.0035, -.0055), (.0052, -.0025), (.0055, .001), (.0040, .0048), (0, .0062)], 16, tuple(a1)), 'tomato_paint', sharp=70)

# ---------------------------------------------------------------- music box: a drum of painted tin. A hill, a house, and room for one figure that has come off
t = Thing('music')
t.add(lathe([(.0590, -.0330), (.0596, -.0310), (.0596, .0200), (.0590, .0215)], 72), 'drum', sharp=60, fine=.03)
t.add(lathe([(0, -.0395), (.0520, -.0395), (.0560, -.0400), (.0620, -.0392), (.0640, -.0370), (.0640, -.0330), (.0622, -.0308), (.0594, -.0304)], 56), 'brass', sharp=45)
t.add(lathe([(.0594, .0190), (.0624, .0196), (.0644, .0220), (.0644, .0285), (.0630, .0320), (.0600, .0335), (.0565, .0325), (.0555, .0290)], 56), 'butter_paint', sharp=50)
t.add(lathe([(.0645, .0245), (.0652, .0252), (.0645, .0260)], 56), 'brass')
for k in range(20): a = (k + .5) * TAU / 20; t.add(lathe([(.0022, 0), (.0018, .0012), (0, .0018)], 8, (0, 0, 0), 'z'), 'brass', bend=lambda P, a=a: np.c_[P[:, 0] * math.cos(a) + (P[:, 2] + .0594) * math.sin(a), P[:, 1] - .0268, -P[:, 0] * math.sin(a) + (P[:, 2] + .0594) * math.cos(a)])
t.add(lathe([(.0560, .0296), (.0400, .0300)], 56), 'brass')
hill = lambda x, z: .0300 + .0180 * math.exp(-((x - .012) ** 2 + z ** 2) / .00052) + .0050 * math.exp(-((x + .020) ** 2 + (z - .010) ** 2) / .0002)
def lawn(u, v): r = .0480 * v; a = -u * TAU; x, z = r * math.cos(a), r * math.sin(a); return x, hill(x, z) - (.0012 if v > .99 else 0), z
t.add(sheet(lawn, 40, 12), 'grass_felt', sharp=80)
hx, hz = .013, 0.; hy = hill(hx, hz) - .0012
roof = lambda s: loft([[(-.0100, .0122 + .0078, 0), (-.0100, .0110, s * .0086), (-.0100, .0100, s * .0082), (-.0100, .0186, 0)], [(.0100, .0122 + .0078, 0), (.0100, .0110, s * .0086), (.0100, .0100, s * .0082), (.0100, .0186, 0)]])
w_ = [(-.0082, 0, -.0062), (-.0082, 0, .0062), (-.0082, .0118, .0062), (-.0082, .0186, 0), (-.0082, .0118, -.0062)]
house = [(loft([w_, [(-x, y, z) for x, y, z in w_]]), 'cream_paint'), (roof(1), 'tomato_paint'), (roof(-1), 'tomato_paint'), (box(.0035, .0062, .0140, .0226, -.0036, -.0010), 'tomato_paint'), (box(-.0015, .0015, 0, .0066, .0060, .0066), 'blue_paint')] + [(box(x - .0014, x + .0014, .0040, .0072, .0060, .0065), 'butter_paint') for x in (-.0050, .0050)]
for sh, st in house: t.add(moved(sh, (hx, hy, hz), (0, .5, 0)), st, .0002, 1)
for x, z, h in ((-.004, -.022, .013), (.036, -.010, .010), (.030, .020, .012)): t.add(lathe([(.0008, 0), (.0008, .004), (.0046, .0042), (.0030, h * .6), (.0010, h), (0, h + .001)], 10, (x, hill(x, z) - .001, z)), 'pine', sharp=60)
f_ = (-.020, hill(-.020, .010), .010); t.add(lathe([(.0052, -.0006), (.0052, .0010), (.0044, .0016), (0, .0016)], 20, f_), 'brass'); t.add(lathe([(.0009, .001), (.0009, .0075), (0, .0078)], 10, f_), 'chrome')
t.add(lathe([(.0100, 0), (.0100, .0016), (.0070, .0026), (.0045, .0028)], 20, (0, 0, 0), 'x'), 'brass', bend=lambda P: P + np.array((.0592, -.006, 0)))
t = Thing('music_crank')
t.add(tube(curve([(.0560, -.0060, 0), (.0700, -.0060, 0), (.0768, -.0050, 0), (.0782, .0010, 0), (.0782, .0180, 0), (.0796, .0240, 0), (.0860, .0252, 0), (.0980, .0252, 0)], 4), .0025, 10, up=(0, 0, 1)), 'brass', sharp=60)
t.add(lathe([(0, .0800), (.0036, .0802), (.0052, .0818), (.0058, .0850), (.0072, .0905), (.0074, .0960), (.0056, .1005), (0, .1018)], 20, (0, .0252, 0), 'x'), 'tomato_paint', sharp=60); t.add(lathe([(.0040, .0660), (.0046, .0668), (.0046, .0682), (.0040, .0690)], 16, (0, -.0060, 0), 'x'), 'brass')

# ---------------------------------------------------------------- hand mirror. Its glass is added by the game's own tools: tools/models/bag.ts
t = Thing('mirror')
t.add(turned([(0, -.0088), (.0300, -.0088), (.0560, -.0084), (.0720, -.0076), (.0815, -.0056), (.0858, -.0020), (.0864, .0018), (.0842, .0056), (.0806, .0078), (.0776, .0074)], 72), 'pink_paint', sharp=60)
t.add(turned([(.0780, .0074), (.0772, .0084), (.0758, .0080), (.0748, .0062), (.0746, .0050)], 72), 'brass', sharp=60); t.add(turned([(.0750, .0055), (0, .0055)], 60), 'ink')
for k in range(48): a = k * TAU / 48; t.add(moved(lathe([(.0021, 0), (.0016, .0013), (0, .0019)], 8, (0, 0, 0), 'z'), (.0815 * math.cos(a), .0815 * math.sin(a), .0070)), 'pink_light')
for r in (.030, .056): t.add(turned([(r - .0016, -.0084), (r, -.0100), (r + .0016, -.0084)], 60), 'pink_light')
for k in range(8): a = k * TAU / 8; t.add(moved(loft([[(x, y, z) for x, y, z in ((0, .012, -.0086), (.0045, .021, -.0086), (0, .030, -.0086), (-.0045, .021, -.0086))], [(0, .015, -.0104), (.0022, .021, -.0106), (0, .026, -.0104), (-.0022, .021, -.0106)]], (False, True)), (0, 0, 0), (0, 0, a)), 'pink_light')
row = lambda y, w, d: level(egg(w, d, 2.2, 28), y)
t.add(loft([row(y, w, d) for y, w, d in ((-.0780, .0300, .0062), (-.0830, .0215, .0074), (-.0880, .0150, .0082), (-.0930, .0118, .0084), (-.0985, .0108, .0086), (-.1100, .0108, .0092), (-.1300, .0116, .0102), (-.1500, .0128, .0112), (-.1680, .0132, .0116), (-.1790, .0122, .0110), (-.1840, .0104, .0100))][::-1]), 'pink_paint', sharp=60)
for y in (-.0955, -.1810): t.add(loft([row(y - .0022, .0108, .0094), row(y - .0012, .0134, .0114), row(y + .0012, .0134, .0114), row(y + .0022, .0108, .0094)]), 'brass', sharp=60)
t.add(lathe([(0, -.2060), (.0070, -.2045), (.0125, -.1995), (.0142, -.1935), (.0125, -.1875), (.0085, -.1830)], 28), 'pink_paint', sharp=70)

# ---------------------------------------------------------------- the same mirror, once it is somebody else's gift: a jester's cap, half of it black and half red, with a bell on each of its three points. Its handle is the other one's
t = Thing('mirror_joker')
def cap(k=1., z=0., half=False, n=12):
    """The outline of a cap with three points, from the middle below and round, or only its right half. The same as in src/tools/uses/shards.ts."""
    o, (x, y) = [], (0., -.64)
    for cx, cy, tx, ty in ((.4, -.66, .62, -.5), (.46, -.06, .84, .22), (.70, .66, .32, .42), (.20, .72, 0, 1)):
        for i in range(n): f = i / n; u = 1 - f; o.append((u * u * x + 2 * u * f * cx + f * f * tx, u * u * y + 2 * u * f * cy + f * f * ty))
        x, y = tx, ty
    o.append((x, y)); o += [] if half else [(-a, b) for a, b in o[1:-1][::-1]]
    return [(a * k * .112, (b + .1) * k * .112 - .0145, z) for a, b in o]
def bell(x, y, z=.0012, tilt=0.):
    P = lambda shape: moved(moved(shape, (0, 0, 0), (0, 0, tilt)), (x, y, z))
    t.add(P(lathe([(0, -.0088), (.0050, -.0074), (.0086, -.0026), (.0090, 0), (.0086, .0026), (.0050, .0074), (.0022, .0088), (0, .0090)], 20)), 'brass', sharp=80)
    t.add(P(lathe([(.0091, -.0010), (.0098, -.0004), (.0098, .0004), (.0091, .0010)], 20)), 'brass'); t.add(P(box(-.0050, .0050, -.0056, -.0044, -.0088, .0088)), 'ink')
BODY = ((.80, -.0092), (.95, -.0078), (1.02, -.0040), (1.05, .0010), (1.03, .0058), (.97, .0084), (.91, .0080), (.895, .0060), (.89, .0015))
for s, c in ((1, 'safety_red'), (-1, 'ink_shiny')):
    rows = [cap(k, z, True) for k, z in BODY]
    t.add(loft(rows if s > 0 else [[(-x, y, z) for x, y, z in r][::-1] for r in rows], (True, True), False), c, sharp=70)
    way = curve([(s * x, y, z) for x, y, z in ((.0915, .0300, -.0040), (.0985, .0400, -.0035), (.109, .046, -.003), (.128, .040, -.002), (.137, .020, 0), (.1355, .002, .001))], 7); r = np.interp(np.linspace(0, 1, len(way)), (0, .25, .6, 1), (.0105, .0125, .0092, .0030))
    t.add(tube(way, r, 18, .8, up=(0, 0, 1)), c, sharp=80)
    for k in (10, 20): t.add(tube([way[k] + (r[k] * 1.03) * np.array([math.cos(a) * -s * .55, math.cos(a) * .83, math.sin(a) * .82]) for a in np.linspace(0, TAU, 25)[:-1]], .0010, 6, cap='loop'), 'brass', sharp=80)
    bell(s * .1352, -.0065)
t.add(tube(cap(.945, .0086), .0011, 8, cap='loop'), 'brass', sharp=80)
t.add(tube(cap(.62, -.0093), .0011, 8, cap='loop'), 'brass', sharp=80)
bell(0, .1180, .0012, PI)
t.add(loft([row(y, w, d) for y, w, d in ((-.0480, .0140, .0060), (-.0640, .0150, .0072), (-.0800, .0142, .0080), (-.0880, .0128, .0083), (-.0930, .0114, .0084), (-.0985, .0108, .0086), (-.1100, .0108, .0092), (-.1300, .0116, .0102), (-.1500, .0128, .0112), (-.1680, .0132, .0116), (-.1790, .0122, .0110), (-.1840, .0104, .0100))][::-1]), 'ink_shiny', sharp=60)
for y in (-.0955, -.1810): t.add(loft([row(y - .0022, .0108, .0094), row(y - .0012, .0134, .0114), row(y + .0012, .0134, .0114), row(y + .0022, .0108, .0094)]), 'brass', sharp=60)
t.add(lathe([(0, -.2100), (.0040, -.2075), (.0110, -.2010), (.0142, -.1935), (.0125, -.1875), (.0085, -.1830)], 28), 'safety_red', sharp=70)

# ---------------------------------------------------------------- eraser: used at one corner only, by someone pressing hard
t = Thing('eraser')
def worn(P):
    Q = P.copy(); over = Q @ np.array([.45, .35, -.82]) / .9964 - .0468 + .0012 * np.sin(Q[:, 0] * 500); k = np.maximum(0, over)[:, None]; return Q - k * np.array([.45, .35, -.82]) * .93
E = lambda k, z: front(rect(.032 - k, .016 - k, .0055 - k * .5, 5), z)
rows = [E(.0040, -.0550), E(.0012, -.0538), E(0, -.0510)] + [E(0, z) for z in (-.045, -.038, -.030, -.020, 0, .030, .0510)] + [E(.0012, .0538), E(.0040, .0550)]
t.add(loft(rows), 'rubber_pink', sharp=60, fine=.007, bend=worn)
S = lambda k, z: front(rect(.0330 + k, .0170 + k, .0050, 5), z)
for z0, z1, c in ((-.0080, .0030, 'sky_card'), (.0030, .0064, 'white_card'), (.0064, .0380, 'sky_card'), (.0380, .0414, 'white_card'), (.0414, .0520, 'sky_card')): t.add(loft([S(.0008, z0), S(.0008, z1)], (False, False)), c, sharp=50)
t.add(loft([S(-.0006, -.0079), S(.0008, -.0080)], (False, False)), 'white_card'); t.add(loft([S(.0008, .0520), S(-.0006, .0519)], (False, False)), 'white_card')
t.add(moved(loft([level(rect(.0105, .0115, .0105, 8), 0), level(rect(.0105, .0115, .0105, 8), .0003)]), (0, .0178, .0222)), 'white_card'); t.add(moved(loft([level(rect(.0070, .0080, .0070, 8), 0), level(rect(.0070, .0080, .0070, 8), .0003)]), (0, .0180, .0222)), 'sky_card')
t.add(moved(box(-.0290, .0290, 0, .0002, -.0004, .0004), (0, -.0179, .0220)), 'white_card')

# ---------------------------------------------------------------- the key of the blue door: old, plain, and longer than it needs to be. Its bow towards +z
t = Thing('key')
flat = lambda a, r, z: (r * math.cos(a), 0, z + r * math.sin(a))
t.add(tube([(.0138 * math.cos(a) * (1.08 - .08 * math.sin(a)), 0, .0305 + .0128 * math.sin(a)) for a in np.linspace(0, TAU, 41)], .0034, 12, .78, up=(0, 1, 0)), 'old_brass', sharp=80)
t.add(turned([(0, .0195), (.0040, .0190), (.0056, .0170), (.0040, .0152), (.0036, .0140), (.0058, .0128), (.0058, .0104), (.0038, .0092), (.0032, .0080), (.0030, -.0420), (.0034, -.0430), (.0034, -.0460), (.0024, -.0480), (0, -.0486)], 24), 'old_brass', sharp=45)
bit = [(.002, -.0290), (.0165, -.0290), (.0165, -.0322), (.0118, -.0322), (.0118, -.0342), (.0175, -.0342), (.0175, -.0376), (.0100, -.0376), (.0100, -.0394), (.0165, -.0394), (.0165, -.0442), (.002, -.0442)]
t.add(loft([[(x, y, z) for x, z in bit] for y in (-.0020, .0020)]), 'old_brass', .0004, 1)

# ---------------------------------------------------------------- what the camera hands over; its picture is added by tools/models/bag.ts
t = Thing('print'); q = lambda k, z: front(rect(.046 - k, .056 - k, .0022, 4), z)
t.add(loft([q(.0003, .0012), q(0, .0016), q(0, .0032), q(.0003, .0035)]), 'white_card', sharp=30)

if __name__ == '__main__':
    mine = list(Thing.all.values())
    # What a mirror can give back: some of what stands about, as something that can fly.
    import kitchen, living, rooms, school_things
    whole = lambda name, *of: [Thing(f'back_{name}').put(Thing.all[n]) for n in of][0]
    mine += [whole('chair', 'chair'), whole('blue_chair', 'chair_blue'), whole('ball', 'ball'), whole('clock', 'clock')]
    save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bag.bin.gz'), STUFFS, mine)
