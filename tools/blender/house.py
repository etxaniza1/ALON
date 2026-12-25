"""Everything that stands in the house of the meadow, modelled in Blender. The walls, the roof and the stairs are in
tools/models/house.ts, which reads the file this writes.

    pip install bpy numpy && python tools/blender/house.py

Places are in the space of the house: src/world/hills/houseSite.ts has its plan, and the two must agree."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import living, kitchen, study
from rooms import window, leaf, casing
from stuffs import STUFFS

F, TOP, LOW, CELLAR_TOP, FRONT, BACK, X = .2, 2.8, -2.5, -.25, 4.2, -5.2, 5.4
UP, UPPER_TOP = 3.1, 5.7
T = Thing.all
TV, SOFA, LAMP, SHELF, TABLE, FRIDGE, BED, NIGHT = (-3.3, .12), (-3.3, 2.85), (-4.72, 3.5), (-1.45, -.06), (2.95, 2.55), (1.95, .08), (-4.5, -3.78), (-3.55, -4.62)
PI = math.pi

# what is walked into
T['tv_stand'].solid((-.72, .72, 0, .42, -.32, .25)); T['tv'].solid((-.545, .545, .42, 1.3, -.40, .23)); T['bookcase'].solid((-.61, .61, 0, .8, -.2, .2)); T['clock'].solid((-.27, .27, 0, .43, -.09, .08))
T['sofa'].solid((-1.2, 1.2, 0, .30, -.44, .45), (-1.06, 1.06, .3, .89, -.46, -.20), (-1.23, -.97, .3, .665, -.44, .45), (.97, 1.23, .3, .665, -.44, .45), (-.96, .96, .3, .45, -.2, .43))
T['low_table'].solid((-.5, .5, .30, .392, -.28, .28), (-.46, .46, 0, .30, -.25, .25)); T['lamp'].solid((-.12, .12, 0, .06, -.12, .12), (-.03, .03, 0, 1.4, -.03, .03)); T['stand'].solid((-.13, .13, 0, .15, -.13, .13), (-.03, .03, 0, 1.7, -.03, .03))
T['kitchen'].solid((2.42, 3.17, 0, .9, -.3, .32), (3.17, 3.77, 0, .905, -.3, .33), (3.77, 5.15, 0, .9, -.3, .32), (4.52, 5.15, 0, .9, .3, 3.13), (2.88, 4.62, 1.5, 2.17, -.3, .04), (3.52, 3.72, .9, 1.1, .03, .24))
T['fridge'].solid((-.34, .34, 0, 1.58, -.34, .33)); T['table'].solid((-.62, .62, .63, .74, -.48, .48), (-.58, .58, 0, .63, -.44, .44))
for n in ('chair', 'chair_blue'): T[n].solid((-.21, .21, .40, .47, -.2, .2), (-.20, .20, 0, .40, -.21, .19), (-.19, .19, .47, .95, -.24, -.18))
T['bed'].solid((-.54, .54, .22, .52, -1.04, 1.04), (-.55, .55, 0, 1.0, -1.075, -1.0), (-.55, .55, 0, .61, 1.0, 1.075)); T['nightstand'].solid((-.235, .235, 0, .48, -.2, .2)); T['chest'].solid((-.44, .44, 0, .455, -.27, .27)); T['ball'].solid((-.11, .11, -.15, .12, -.11, .11))
T['bath'].solid((-.36, .36, 0, .58, -.85, .85)); T['basin'].solid((-.28, .28, .74, .88, -.22, .22), (-.09, .09, 0, .74, -.11, .05)); T['lavatory'].solid((-.19, .19, 0, .426, -.2, .30), (-.22, .22, .3, .77, -.365, -.18))
T['shelves'].solid((2, 4.1, .33, .37, .62, 1), (2, 4.1, .78, .82, .62, 1), (2, 4.1, 1.23, 1.27, .62, 1), (3.2, 3.75, .37, .645, .67, .95), (2, 2.05, 0, 1.5, .62, 1), (4.05, 4.1, 0, 1.5, .62, 1)); T['boiler'].solid((-.27, .27, 0, 1.35, -.27, .27), (-.06, .06, 1.35, 2.25, -.06, .06))

T['writing_desk'].solid((-.72, .72, .60, .74, -.34, .34), (-.67, .67, 0, .60, -.30, .27)); T['bookshelf'].solid((-.63, .63, 0, 2.01, -.15, .17)); T['armchair'].solid((-.435, .435, 0, .44, -.36, .345), (-.36, .36, .44, .98, -.50, -.22), (-.435, -.285, .44, .62, -.36, .345), (.285, .435, .44, .62, -.36, .345))
T['bench'].solid((-.62, .62, 0, .446, -.17, .17), (.04, .44, .446, .57, -.125, .125)); T['plant'].solid((-.17, .17, 0, .30, -.17, .17), (-.06, .06, .30, 1.0, -.06, .06)); T['packed'].solid((-.31, .31, 0, .635, -.24, .24), (.37, .92, 0, .425, -.24, .30))

# what is looked at from a hand's breadth is kept whole, the rest may lose points nobody would miss
inside, near, upper = Thing('furniture'), Thing('near'), Thing('upstairs'); above = lambda n, x, y, z, turn=0., size=1.: upper.put(T[n], (x, y, z), turn, size); put = lambda n, x, y, z, turn=0., size=1.: (near if n in ('setting', 'clock') else inside).put(T[n], (x, y, z), turn, size)
put('tv_stand', TV[0], F, TV[1]); put('tv', TV[0], F, TV[1]); put('sofa', SOFA[0], F, SOFA[1], PI); put('rug', -3.3, F + .001, 1.575); put('low_table', -3.3, F, 1.62); put('glass', -3.08, F + .392, 1.62)
put('lamp', LAMP[0], F, LAMP[1]); put('stand', .88, F, 3.64); put('coat', .88, F + .075, 3.45, PI); put('bookcase', SHELF[0], F, SHELF[1]); put('clock', SHELF[0] + .15, F + .8, SHELF[1] - .02)
put('kitchen', 0, F, 0); put('fridge', FRIDGE[0], F, FRIDGE[1]); put('table', TABLE[0], F, TABLE[1]); put('chair', TABLE[0], F, TABLE[1] + .72, PI); put('setting', TABLE[0], F + .7405, TABLE[1] + .28); put('pendant', TABLE[0], F, TABLE[1])
above('bed', BED[0], UP, BED[1]); above('nightstand', NIGHT[0], UP, NIGHT[1]); above('small_lamp', NIGHT[0] - .08, UP + .48, NIGHT[1] - .06); above('chair_blue', -2.55, UP, -3.1, math.atan2(BED[0] + 2.55, BED[1] + 3.1)); above('chest', -1.35, UP, -4.6); above('ball', -1.3, UP + .609, -4.6)
above('bath', 4.77, UP, -2.1); above('basin', 2.9, UP, -3.474); above('mirror', 2.9, UP + 1.45, -3.668); above('lavatory', 1.55, UP, -3.33); above('roll', .9, UP + .72, -2.95, PI / 2)
# the study; the foot of the stairs; and along the front upstairs, a chair at the window and what was never unpacked
put('writing_desk', -4.80, F, -2.0, PI / 2); put('sheets', -4.74, F + .74, -1.92, PI / 2); put('small_lamp', -4.86, F + .74, -2.52); put('chair', -4.12, F, -2.0, -PI / 2); put('bookshelf', -4.2, F, -4.79); put('armchair', -1.55, F, -4.15, -.75)
put('bench', 2.75, F, -.68, PI); put('plant', 1.22, F, -3.40)
above('chair_blue', -2.9, UP, 2.72); above('packed', 4.1, UP, .02)
put('shelves', 0, LOW, 0); put('boiler', 4.75, LOW, .55); put('chair_blue', 1.75, LOW, -.25, math.atan2(.4 - 1.75, -1.3 + .25), .6); put('bulb', 2.7, LOW + 1.86, -1.3)
for x, z in ((.05, -2.4), (2.7, -2.1), (-3, -2.7)): put('dome', x, TOP, z)
put('dome', 4.75, F - .25, -4.42); put('bulb', 2.6, .97, -4.42)
for x, z in ((.05, -2.4), (2.7, -2.1), (-2.6, 1.8), (2.6, 1.8)): above('dome', x, UPPER_TOP, z)
for z in (-2.35, -3.1, -3.85): put('frame', -.6, F + 1.5, z, PI / 2)
# the bathroom's door stands open against the wall, and has for a long time
leaf('bath_door', .8, 2.0, 'door_white').solid((0, .8, 0, 2, -.03, .03)); above('bath_door', 1.02, UP, -.60)

second = Thing('second_place').put(T['chair'], (TABLE[0], F, TABLE[1] - .72)).put(T['setting'], (TABLE[0], F + .7405, TABLE[1] - .28), PI)

out = Thing('fittings')
WINDOWS = [('front', -2.9, .75, 1.15, 2.3), ('front', 3.2, .75, 1.15, 2.3), ('west', 1.8, .65, 1.15, 2.3), ('west', -2, .6, 1.15, 2.3), ('east', 1.8, .65, 1.25, 2.3), ('east', -2.1, .6, 1.15, 2.3), ('back', -2.3, .6, 1.15, 2.3),
    ('front', -2.9, .75, 4.05, 5.2), ('front', 3.2, .75, 4.05, 5.2), ('front', 0, .5, 4.3, 5.2), ('west', 1.8, .65, 4.05, 5.2), ('west', -2, .6, 4.05, 5.2), ('east', 1.8, .65, 4.05, 5.2), ('east', -2.1, .35, 4.4, 5.2), ('back', -2.3, .6, 4.05, 5.2), ('back', 2.6, .5, 4.05, 5.2)]
for i, (side, at, h, y0, y1) in enumerate(WINDOWS):
    w = window(f'window_{i}', h, y0, y1, None if h <= .5 or (side, at) == ('east', -2.1) else 'curtain_lilac' if y0 > UP and at < 0 and side in ('back', 'west') else 'curtain_cream'); w.solid((-h - .1, h + .1, y0 - .02, y0 + .014, -.325, -.13))
    out.put(w, *{'front': ((at, 0, FRONT), 0), 'back': ((at, 0, BACK), PI), 'east': ((X, 0, at), PI / 2), 'west': ((-X, 0, at), -PI / 2)}[side])
for w, h, deep, x, y, z, turn in ((.512, 2.05, .125, 0, F, 4.075, 0), (.46, 2.04, .1, .05, F, -.4, 0), (.41, 2.01, .1, -.7, F, -1.15, PI / 2), (.675, 2.04, .1, .8, F, -1.385, PI / 2), (.41, 2.01, .1, .8, F, -4.45, PI / 2), (.89, 2.14, .1, 1.3, F, 1.6, PI / 2),
    (.46, 2.04, .1, .05, UP, -.4, 0), (.41, 2.01, .1, -.7, UP, -1.15, PI / 2), (.39, 2.01, .1, .8, UP, -1.1, PI / 2)):
    c = Thing('casing'); casing(c, w, h, deep); c.solid((-w - .075, -w - .02, 0, h, -deep - .024, deep + .024), (w + .02, w + .075, 0, h, -deep - .024, deep + .024)); out.put(c, (x, y, z), turn)
out.put(study.flight(4.3, F, 1.1, UP, 14)); out.put(study.rail(4.3, F, 1.1, UP, TOP, .12))
s = Thing('step'); s.add(box(-.85, .85, -.12, .10, FRONT - .02, FRONT + .75), 'stone', .018, 3, fine=.2); s.solid((-.85, .85, -.12, .10, FRONT - .02, FRONT + .75)); out.put(s)
s = Thing('chimney'); q = lambda k, y: [(3.2 - k, y, -1.5 - k), (3.2 + k, y, -1.5 - k), (3.2 + k, y, -1.5 + k), (3.2 - k, y, -1.5 + k)]; HIGHER = (0, UP - F, 0)
s.add(loft([q(.30, 3.6), q(.30, 6.05), q(.33, 6.05), q(.33, 6.12), q(.36, 6.12), q(.36, 6.22), q(.32, 6.25), q(.17, 6.25), q(.17, 5.9)], (False, True)), 'brick', sharp=25, fine=.3); s.add(lathe([(.13, 6.2), (.14, 6.42), (.155, 6.43), (.155, 6.46), (.12, 6.46), (.11, 6.2)], 24, (3.2, 0, -1.5)), 'brick'); out.put(s, HIGHER)
s = Thing('round_pane'); s.add(lathe([(.30, -.02), (.30, .015), (.315, .03), (.36, .034), (.385, .028), (.392, .012), (.392, -.02)], 44, (0, 5.35, FRONT), 'z'), 'trim'); s.add(lathe([(.31, .004), (.0, .0045)], 44, (0, 5.35, FRONT), 'z'), 'round_glass')
for a in (0, PI / 2): s.add(moved(box(-.31, .31, -.011, .011, .003, .02), (0, 5.35, FRONT), (0, 0, a)), 'trim')
out.put(s, HIGHER)

doors = [('front_door', 1.0, 2.05, 'door_blue', (-.5, F, 4.07), 0), ('bedroom_door', .8, 2.0, 'door_white', (-.7, UP, -1.55), -PI / 2), ('small_door', .8, 2.0, 'door_white', (.8, F, -4.85), -PI / 2)]
leaves = [Thing(n).put(leaf('leaf', w, h, c), at, turn) for n, w, h, c, at, turn in doors]
solid = []
for t, more in ((inside, near.solids + upper.solids), (out, [])):
    k = Thing('solid_' + t.name)
    for p, f in t.solids + more: k.add((p, f), 'trim')
    solid.append(k)
# for other places: the coat with the wall at z = 0, and a door of the house seen from outside its room
coat = Thing('coat_hung').put(T['coat'], (0, -.23, .115)); home = Thing('home_door').put(leaf('leaf', .8, 2.0, 'door_white'), (-.4, 0, .004)); casing(home, .41, 2.01, .022)
small = Thing('small_chair').put(T['chair_blue'], size=.72)
loose = [coat, home, small, T['dome']]
if __name__ == '__main__': save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'house.bin.gz'), STUFFS, [inside, near, upper, out, second, *leaves, *solid, *loose])
