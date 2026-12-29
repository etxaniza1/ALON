"""The rest of what it does: how it stands and goes in each of the three, more ways of throwing and of hitting, what it does
in between, what it does with its hands while it talks, and how it comes by its eyes. Same poses and keys as in move.py."""
import math, numpy as np
from move import V, W, D, NO, GRIP, FREE, HIT, FLAT, UPR, STAND, GLAD, DOWN, HIDE, FEET, PUSH, MID, zero, stand, pose, add, s_, keyed, joints, andar, pace, lerp, unit
import shape as s

BONES = {**s.BONES, 'Agarre': ('Mano_D', V(0, 0, 0), V(0, 0, 0))}
UPON = V(0, .75, -1, 0, 1, .75)            # a palm that comes down on something
AT = {'I': V(-.50, .42, -1, -.5, -.8, -.1), 'D': V(.50, .42, -1, .5, -.8, -.1)}   # fingers towards its own face, from below and outside
ONE = V(2, 78, 80, 78, 46)                 # the first one straight, and no other
EYE = {'I': (.1923, .1322), 'D': (-.1834, .0955)}   # where the painting has them, from the middle of its face


def face(x, y, d): return s.HEAD + V(x, y, .150 * math.sqrt(max(.02, 1 - (x * x + y * y) / s.DISC ** 2)) + d)


def touch(p):
    """`poke`: how much of it, and where on its face, across, up and out of it, the tip of its first finger is."""
    for k in 'ID':
        w, x, y, d = p['poke' + k]
        if w < .001: continue
        was = p['hand' + k].copy()
        for _ in range(9):
            R, O, _L = joints(p, BONES); n = f'Indice3_{k}'; tip = O[n] + R[n] @ (BONES[n][2] - BONES[n][1]); p['hand' + k] = p['hand' + k] + O['Cabeza'] + R['Cabeza'] @ (face(x, y, d) - BONES['Cabeza'][1]) - tip
        p['hand' + k] = lerp(was, p['hand' + k], w)
    return p


def clip(dur, keys, more=None):
    f = keyed(keys, dur)
    def at(t):
        p = f(t)
        if more: more(p, t)
        return touch(p)
    return dur, at, False


both = lambda n, v, m=V(-1, 1, 1): {n + 'I': v, n + 'D': v * (np.r_[m, m] if len(v) == 6 else m)}
fingers = lambda c, sp: {'curlI': c, 'curlD': c, 'spreadI': sp, 'spreadD': sp}
REST = {**STAND, 'aimI': NO, 'aimD': NO, 'jaw': 0, 'spreadI': 0, 'spreadD': 0, 'stir': 1, 'toeI': 0, 'toeD': 0, 'footrI': V(0, 6, 0), 'footrD': V(0, -6, 0), 'kneeI': V(.1, 0, 1), 'kneeD': V(-.1, 0, 1), 'clavI': V(0, 0, 0), 'clavD': V(0, 0, 0)}

# ---------------------------------------------------------------- on fire: wide, its claws up by its shoulders, never still
WIDE = {**STAND, 'hips': V(0, -.13, -.02), 'hipr': V(5, 0, 0), 'trunk': V(7, 0, 0), 'neck': V(4, 0, 0), 'head': V(17, 0, 0), 'footI': V(.33, 0, .14), 'footD': V(-.31, 0, -.12), 'kneeI': V(.4, 0, 1), 'kneeD': V(-.4, 0, 1), **both('hand', V(.90, 1.62, .52)), **both('elbow', V(1, -.1, -.9)), **both('aim', V(-.1, .55, 1, -.3, -1, .4)), **fingers(V(26, 28, 30, 34, 16), 18)}


def ardiendo(t):
    T = 3.2; a = W * t / T; p = pose({**WIDE, 'jaw': 5.}); b, c = math.sin(2 * a), math.sin(a); j = math.sin(7 * a) * math.sin(3 * a)
    add(p, hips=V(.10 * c, -.030 * b, .02 * math.cos(a)), hipr=V(0, 7 * c, 4 * c), trunk=V(3.5 * b, 15 * math.sin(a - .3), -6 * c), neck=V(0, -5 * c, 0), head=V(2 * b, 0, 13 * math.sin(a - .8)), jaw=5 + 5 * b, clavI=V(0, 0, 7 * b), clavD=V(0, 0, -7 * b), stir=1.)
    for k, m, o in (('I', 1, 0.), ('D', -1, 2.2)): add(p, **{'hand' + k: V(.05 * m * math.sin(a + o), .17 * math.sin(a + o), .12 * math.cos(a + o)), 'curl' + k: V(*[16 * math.sin(3 * a + o - .7 * i) + 5 * j for i in range(4)], 6 * b)})
    return p


def acecha(p, a):
    p['head'] = V(18, 0, 9 * math.sin(a - .8)); p['jaw'] = 7 + 4 * math.sin(2 * a); p['stir'] = 1.8
    for k, m, o in (('I', 1, 0), ('D', -1, math.pi)): c = math.cos(a + o - .35); p['hand' + k] = V((.92 - .06 * c) * m, 1.52 - .20 * c, .52 - .26 * c); p['elbow' + k] = V(m, -.1, -.9); p['aim' + k] = V(-.1 * m, .4, 1, -.3 * m, -1, .3); p['curl' + k] = V(*[26 + 14 * math.sin(2 * a + o - .7 * i) for i in range(4)], 14); p['spread' + k] = 18; p['clav' + k] = V(0, -9 * c * m, 5 * c); p['foot' + k][0] += .09 * m


# ---------------------------------------------------------------- burnt out: as straight as a post, but for its head
POST = {**STAND, 'hips': V(0, -.012, 0), 'hipr': V(0, 0, 0), 'trunk': V(-3, 0, 0), 'neck': V(2, 0, 12), 'head': V(8, 0, 44), 'footI': V(.11, 0, 0), 'footD': V(-.11, 0, 0), **both('hand', V(.36, .70, .0)), **both('elbow', V(.3, 0, -1)), **both('aim', V(.06, -1, .02, 0, 0, 1)), **fingers(V(2, 0, 0, 4, 0), 15)}


def poste(t):
    T = 6.; a = W * t / T; p = pose(POST); q = (t / T) % 1; g = s_(.30, .33, q) - s_(.62, .65, q); h = s_(.80, .82, q) - s_(.97, .995, q)
    add(p, head=V(0, 0, -86 * g) + V(14, 0, 0) * h, neck=V(0, 0, -22 * g), trunk=V(0, 0, 3 * math.sin(a)))
    for k, o in (('I', 0), ('D', 1.7)): p['curl' + k] = p['curl' + k] + V(*[7 * math.sin(11 * a + o + 1.9 * i) for i in range(4)], 3 * math.sin(9 * a + o)); p['clav' + k] = V(0, 0, (1 if k == 'I' else -1) * 14 * h)
    return p


def rigido(p, a):
    p['hipr'] = V(0, -6 * math.cos(a), 0); p['trunk'] = V(-3, 4 * math.cos(a), 0); p['neck'] = V(2, 0, 10); p['head'] = V(8, 0, 40 + 3 * math.sin(2 * a))
    for k, m, o in (('I', 1, 0), ('D', -1, 2)): p['hand' + k] = V(.36 * m, .70, .02); p['elbow' + k] = V(.3 * m, 0, -1); p['aim' + k] = V(.06 * m, -1, .02, 0, 0, 1); p['curl' + k] = V(*[4 + 6 * math.sin(5 * a + o + 1.9 * i) for i in range(4)], 0); p['spread' + k] = 15; p['clav' + k] = V(0, 0, 0)


def contenta(p, a):
    """While it is glad: springy, its hands together."""
    p['trunk'] = V(8, 9 * math.cos(a - .25), 7 * math.sin(a - .3)); p['head'] = V(9, 0, -9 * math.sin(a - .5)); q = .05 * math.cos(2 * a - 1.2)
    for k, m in (('I', 1), ('D', -1)): p['hand' + k] = GLAD['hand' + k] + V(.05 * math.sin(a), q, .02); p['elbow' + k] = GLAD['elbow' + k]; p['aim' + k] = GLAD['aim' + k]; p['curl' + k] = GLAD['curl' + k] + V(*[6 * math.sin(2 * a - .8 * i) for i in range(4)], 0); p['clav' + k] = V(0, 0, 0)


RUN = dict(T=.72, v=5.6)


def carrera(t):
    """On two legs, all of it upright, one arm out for whoever it is and the other left behind."""
    T, v = RUN['T'], RUN['v']; f = t / T; a = W * f; p = stand(); L = v * T; b = math.cos(2 * a - .5)
    p['hips'] = V(-.04 * math.cos(a), -.21 + .075 * b, .0); p['hipr'] = V(16 + 3 * b, -16 * math.cos(a), -5 * math.sin(a)); p['trunk'] = V(14 + 4 * b, 24 * math.cos(a - .2) - 14, 6 * math.sin(a)); p['neck'] = V(-6, 6, 0); p['head'] = V(4 + 4 * b, 0, 12 + 9 * math.sin(a)); p['jaw'] = 18 + 6 * b; p['stir'] = 2.4
    for k, m, o in (('I', 1, 0), ('D', -1, .5)):
        z, y, u = pace(f + o, .27, L, .52); st = ((f + o) % 1) / .27; pitch = -8 + 46 * s_(.3, 1, st) if u < 0 else lerp(48, -12, s_(.25, .95, u)) + 40 * math.sin(math.pi * min(1, u * 1.7)) * (u < .588)
        p['foot' + k] = V(.12 * m, y, float(np.clip(z, -1.0, .80)) + .06); p['footr' + k] = V(pitch, 6 * m, 0); p['toe' + k] = 28 * s_(.4, 1, st) if u < 0 else 10; q = s.BALL - s.ANKLE; r = max(0, pitch) * D
        if u < 0 or u < .12: p['foot' + k] -= V(0, q[1] * math.cos(r) - q[2] * math.sin(r) - q[1], 0)
    c = math.cos(a); p['handI'] = V(.30, 2.02 + .10 * math.sin(2 * a), 1.38 + .10 * c); p['elbowI'] = V(1, -.5, -.2); p['aimI'] = V(-.1, .15, 1, 0, -1, .2); p['curlI'] = V(*[16 + 18 * math.sin(2 * a - .8 * i) for i in range(4)], 8); p['spreadI'] = 18
    p['handD'] = V(-.74, 1.36 + .22 * c, -.66 - .16 * c); p['elbowD'] = V(-1, .3, -.4); p['curlD'] = V(12, 14, 18, 24, 6); p['spreadD'] = 12
    return p


# ---------------------------------------------------------------- other ways of throwing: all of them let go when the first does, and can wait where that can
def tears(then, dur=2.8, **k):
    return clip(dur, [(0, REST), (.45, {'handD': V(-.66, 2.80, .36), 'elbowD': V(-1, -.4, -.5), 'curlD': V(10, 8, 10, 14, 5), 'wristD': V(-20, 0, 0), 'spreadD': 10, 'head': V(8, 4, 8)}),
        (.70, {'handD': V(-.45, 3.30, .18), 'wristD': V(24, 0, 10), 'head': V(12, 8, -6), 'neck': V(2, 0, -5), 'trunk': V(5, 6, 0)}), (.84, {'curlD': GRIP, 'spreadD': 0, 'handD': V(-.45, 3.30, .18), 'grip': 0, 'torn': 0, 'jaw': 0, 'hips': STAND['hips'], **k}),
        (.98, {'handD': V(-.66, 3.10, .06), 'head': V(4, -14, 26), 'jaw': 16, 'grip': 1, 'torn': 1, 'trunk': V(4, -14, 0)}), *then, (dur - .65, {'torn': 1}), (dur, {**REST, 'torn': 0, 'grip': 0})])


# from its other side, flat, and all the way round to this one
abanico = tears([
    (1.34, {'handD': V(.66, 1.72, .10), 'elbowD': V(-.4, .5, 1), 'wristD': V(0, 0, -20), 'trunk': V(10, 48, 0), 'hipr': V(4, 26, 0), 'hips': V(.04, -.20, -.08), 'head': V(12, -30, -14), 'neck': V(0, -26, 0), 'handI': V(.92, 1.30, -.62), 'elbowI': V(1, .2, -.5), 'curlI': V(0, 0, 4, 8, 0), 'spreadI': 16, 'jaw': 10, 'footD': V(-.20, .10, .20)}),
    (1.48, {'handD': V(.60, 1.74, .34), 'footD': V(-.24, 0, .44)}), (FREE, {'handD': V(-.28, 1.86, 1.28), 'elbowD': V(-1, .1, .2), 'curlD': V(44, 44, 44, 44, 20), 'grip': 1, 'trunk': V(14, -2, 0), 'hipr': V(8, -4, 0), 'hips': V(-.02, -.24, .10), 'jaw': 26, 'head': V(8, 0, 6), 'neck': V(0, 0, 0)}), (FREE + .034, {'grip': 0, 'curlD': V(8, 6, 8, 12, 4), 'spreadD': 16}),
    (1.84, {'handD': V(-1.30, 1.98, .34), 'elbowD': V(-.8, -.2, -.6), 'trunk': V(8, -46, 0), 'hipr': V(4, -22, 0), 'handI': V(.62, 1.24, .60), 'spreadI': 0, 'head': V(8, 16, 18), 'neck': V(0, 22, 0), 'jaw': 14, 'footD': V(-.24, 0, .44)}), (2.12, {'handD': V(-1.22, 1.70, .10), 'trunk': V(6, -38, 0)}), (2.45, {'footD': V(-.2, .07, .14), 'spreadD': 0}),
], footD=STAND['footD'])
# and with both hands, from behind its head, down on to them
alto = tears([
    (1.12, {**both('hand', V(.16, 3.34, .22)), 'elbowI': V(1, .3, -.2)}),
    (1.40, {'handD': V(-.10, 3.36, -.56), 'handI': V(.14, 3.30, -.52), 'elbowD': V(-1, .8, .3), 'elbowI': V(1, .8, .3), 'wristD': V(-40, 0, 0), 'wristI': V(-40, 0, 0), 'curlI': GRIP * .6, 'trunk': V(-20, 0, 0), 'hipr': V(-7, 0, 0), 'hips': V(0, .0, .10), 'head': V(-2, 0, 0), 'neck': V(-6, 0, 0), 'footrI': V(16, 6, 0), 'footrD': V(16, -6, 0), 'toeI': 14, 'toeD': 14, 'jaw': 20, 'footI': STAND['footI']}),
    (1.50, {'footI': V(.20, .09, .34), 'handD': V(-.12, 3.44, -.30), 'handI': V(.14, 3.38, -.28)}), (FREE, {'handD': V(-.14, 2.92, 1.02), 'handI': V(.20, 2.84, 1.00), 'elbowD': V(-1, .3, 0), 'elbowI': V(1, .3, 0), 'wristD': V(14, 0, 0), 'wristI': V(14, 0, 0), 'grip': 1, 'trunk': V(26, 0, 0), 'hipr': V(12, 0, 0), 'hips': V(0, -.20, .24), 'head': V(6, 0, 0), 'neck': V(-10, 0, 0), 'jaw': 34, 'stir': 4, 'footI': V(.20, 0, .58), 'footrI': V(0, 6, 0), 'toeI': 0, 'footrD': V(26, -6, 0), 'toeD': 22}),
    (FREE + .034, {'grip': 0, **fingers(V(10, 10, 12, 16, 6), 14)}), (1.88, {**both('hand', V(.42, .92, 1.06)), 'trunk': V(62, 0, 0), 'hipr': V(30, 0, 0), 'hips': V(0, -.34, .22), 'head': V(-6, 0, 0), 'neck': V(-22, 0, 0), 'jaw': 16, 'stir': 2}), (2.2, {'footI': V(.20, 0, .58), 'footrD': V(20, -6, 0), 'toeD': 16}), (2.5, {'footI': V(.2, .06, .3)}),
])

# ---------------------------------------------------------------- and of hitting: all come down when the first does
reves = clip(1.8, [
    (0, REST), (.46, {'handD': V(.70, 2.28, .30), 'elbowD': V(-.3, .3, 1), 'aimD': V(1, .5, -.2, .2, -.3, -1), 'curlD': V(26, 28, 30, 34, 16), 'spreadD': 18, 'trunk': V(8, 52, 0), 'hipr': V(4, 26, 0), 'hips': V(.05, -.16, -.10), 'neck': V(0, -30, 0), 'head': V(12, -34, -18), 'handI': V(.86, 1.06, -.46), 'jaw': 16, 'footD': V(-.18, .12, .16)}),
    (.60, {'handD': V(.66, 2.20, .50), 'footD': V(-.26, 0, .50), 'trunk': V(10, 48, 0)}), (HIT, {'handD': V(-.10, 1.62, 1.62), 'elbowD': V(-1, .2, .1), 'aimD': V(.2, 0, 1, 1, 0, -.1), 'trunk': V(18, 2, 0), 'hipr': V(8, 0, 0), 'hips': V(-.02, -.28, .22), 'neck': V(-4, 0, 0), 'head': V(8, 0, 8), 'jaw': 28}),
    (.92, {'handD': V(-1.42, 1.76, .52), 'elbowD': V(-.7, -.1, -.7), 'aimD': V(-1, .2, .3, .3, 0, 1), 'trunk': V(14, -48, 0), 'hipr': V(6, -24, 0), 'head': V(10, 24, 22), 'neck': V(0, 26, 0), 'handI': V(.70, 1.30, .66), 'jaw': 18, 'footD': V(-.26, 0, .50)}), (1.2, {'handD': V(-1.36, 1.50, .30), 'trunk': V(12, -42, 0), 'jaw': 6}), (1.5, {'aimD': NO, 'footD': V(-.2, .07, .18)}), (1.8, REST),
])
machaque = clip(2.2, [
    (0, REST), (.42, {**both('hand', V(.34, 3.62, -.10)), **both('elbow', V(1, .2, -.4)), **fingers(V(66, 70, 70, 68, 40), 0), 'trunk': V(-14, 0, 0), 'hipr': V(-4, 0, 0), 'hips': V(0, .03, .02), 'head': V(16, 0, 14), 'jaw': 22, 'footrI': V(22, 6, 0), 'footrD': V(22, -6, 0), 'toeI': 20, 'toeD': 20, 'stir': 3}), (.58, {**both('hand', V(.32, 3.66, -.18)), 'trunk': V(-18, 0, 0), 'hips': V(0, .04, .0)}),
    (HIT, {**both('hand', V(.24, .62, 1.52)), **both('elbow', V(1, .4, -.2)), 'trunk': V(56, 0, 0), 'hipr': V(34, 0, 0), 'hips': V(0, -.52, .06), 'neck': V(-22, 0, 0), 'head': V(8, 0, 0), 'jaw': 34, 'footrI': V(0, 6, 0), 'footrD': V(0, -6, 0), 'toeI': 0, 'toeD': 0, 'kneeI': V(.5, 0, 1), 'kneeD': V(-.5, 0, 1)}), (.82, {**both('hand', V(.26, .10, 1.46)), 'hips': V(0, -.60, .06), 'stir': 5}),
    (1.02, {'head': V(-6, 0, -16), 'jaw': 14}), (1.30, {**both('hand', V(.30, .12, 1.30)), 'trunk': V(52, 0, 0), 'head': V(-8, 0, 20), 'hips': V(0, -.56, .04), 'jaw': 6, 'stir': 1}), (2.2, REST),
])

# ---------------------------------------------------------------- when there is nothing in its hand
call = V(-.15, .20, 1, 0, 1, -.2)
llamar = clip(2.3, [
    (0, REST), (.45, {'handD': V(-.30, 1.86, 1.14), 'elbowD': V(-1, -.7, 0), 'aimD': call, 'curlD': V(4, 4, 8, 14, 0), 'head': V(12, 0, 24), 'trunk': V(8, 8, 0), 'handI': V(.40, 1.0, -.22), 'jaw': 0}),
    *[(.62 + .42 * i + o, {'curlD': c}) for i in range(3) for o, c in ((0, V(4, 4, 8, 14, 0)), (.2, V(72, 60, 46, 38, 14)))], (1.75, {'handD': V(-.30, 1.86, 1.14), 'aimD': call, 'head': V(12, 0, 30), 'curlD': V(4, 4, 8, 14, 0), 'trunk': V(8, 8, 0), 'jaw': 9}), (2.3, REST),
])
crujir = clip(2.4, [
    (0, REST), (.40, {'head': V(4, 0, 30), 'clavI': V(0, 0, 8), 'clavD': V(0, 0, -8)}), (.52, {'head': V(2, -8, 66), 'neck': V(0, 0, 18), 'stir': 3}), (.80, {'head': V(4, -8, 60), 'neck': V(0, 0, 16)}), (1.04, {'head': V(4, 0, -26)}), (1.14, {'head': V(2, 8, -66), 'neck': V(0, 0, -18), 'stir': 3, 'trunk': V(3, 0, 0)}),
    (1.62, {'head': V(-12, 0, 0), 'neck': V(-8, 0, 0), 'trunk': V(-14, 0, 0), 'hips': V(0, .02, .04), **both('hand', V(1.42, 1.62, -.30)), **both('elbow', V(0, .2, -1)), **fingers(V(0, 0, 0, 0, 0), 22), 'clavI': V(0, 0, 0), 'clavD': V(0, 0, 0), 'jaw': 16, 'stir': 2}), (1.86, {**both('hand', V(1.46, 1.66, -.36)), 'jaw': 18}), (2.4, REST),
])
def palms(x): return both('hand', V(x, 1.92, .74))
aplaudir = clip(2.6, [
    (0, REST), (.42, {**palms(.42), **both('elbow', V(1, -.6, -.2)), **both('aim', V(-.05, .62, .8, -1, 0, 0)), **fingers(V(2, 2, 2, 4, 0), 5), 'head': V(10, 0, 22), 'trunk': V(5, 0, 0)}),
    *[k for i in range(4) for k in ((.60 + .42 * i, palms(.035)), (.82 + .42 * i, palms(.36)))], (2.12, {**both('aim', V(-.05, .62, .8, -1, 0, 0)), 'head': V(12, 0, -20), 'jaw': 8, **fingers(V(2, 2, 2, 4, 0), 5)}), (2.6, REST),
])

# ---------------------------------------------------------------- how loud it is
SLAM = {**both('elbow', V(1, .3, -.3)), 'trunk': V(56, 0, 0), 'hipr': V(36, 0, 0), 'hips': V(0, -.62, -.04), 'neck': V(-24, 0, 0), 'head': V(-4, 0, 0), 'kneeI': V(.6, 0, 1), 'kneeD': V(-.6, 0, 1)}
golpes = clip(3.3, [
    (0, REST), (.38, {**both('hand', V(.46, 3.50, .0)), **fingers(V(70, 72, 72, 70, 40), 0), 'trunk': V(-12, 0, 0), 'hips': V(0, .02, 0), 'jaw': 14, 'head': V(4, 0, 0)}), (.58, {**both('hand', V(.44, .07, 1.06)), **SLAM, 'jaw': 26, 'stir': 5}),
    (.84, {'handD': V(-.70, 1.60, .60), 'trunk': V(48, -14, 0), 'handI': V(.44, .07, 1.06)}), (1.02, {'handD': V(-.40, .07, 1.10), 'trunk': V(57, 10, 0), 'head': V(-4, 0, 16)}), (1.24, {'handI': V(.70, 1.50, .60), 'trunk': V(48, 14, 0), 'handD': V(-.40, .07, 1.10)}), (1.42, {'handI': V(.40, .07, 1.12), 'trunk': V(57, -8, 0), 'head': V(-4, 0, -16), **SLAM}),
    (1.80, {'hips': V(0, -.06, .02), 'hipr': V(-4, 0, 0), 'trunk': V(-20, 0, 0), 'neck': V(-12, 0, 0), 'head': V(-12, 0, 0), **both('hand', V(1.12, 2.62, .52)), **both('elbow', V(1, -.8, -.2)), **fingers(V(20, 22, 24, 28, 10), 22), 'jaw': 36, 'stir': 5, 'kneeI': V(.1, 0, 1), 'kneeD': V(-.1, 0, 1)}), (2.6, {'jaw': 34, **both('hand', V(1.20, 2.50, .56)), 'trunk': V(-17, 0, 0), 'head': V(-8, 0, 0), 'hips': V(0, -.06, .02)}), (3.3, REST),
], lambda p, t: add(p, head=V(0, 7 * math.sin(26 * t), 9 * math.sin(19 * t)) * (s_(1.7, 1.9, t) - s_(2.5, 2.8, t))))
grito = clip(3.2, [
    (0, {**POST, 'jaw': 0, 'stir': 1}), (.7, {'head': V(26, 0, 0), 'neck': V(6, 0, 0), 'jaw': 0, 'stir': .2}), (.9, {'head': V(26, 0, 0)}), (1.0, {**POST, 'neck': V(-10, 0, 0), 'head': V(-4, 0, 0), 'jaw': 40, 'stir': 6, 'spreadI': 24, 'spreadD': 24, **both('hand', V(.62, .92, -.16)), 'trunk': V(-8, 0, 0)}), (2.5, {'jaw': 42, 'stir': 6, 'neck': V(-10, 0, 0), 'head': V(-2, 0, 0)}), (2.62, {'jaw': 0, 'stir': 0}), (3.2, {**POST, 'jaw': 0, 'stir': 1}),
], lambda p, t: add(p, head=V(5 * math.sin(61 * t), 16 * math.sin(47 * t), 26 * math.sin(37 * t)) * (s_(.98, 1.06, t) - s_(2.45, 2.6, t))))
# got from the side: it folds over it, and holds itself there
doblarse = clip(1.5, [
    (0, REST), (.09, {'trunk': V(14, -18, 22), 'head': V(6, 14, -30), 'jaw': 24, 'hips': V(-.10, -.12, -.10)}), (.28, {'trunk': V(34, -30, 28), 'hipr': V(8, -10, 8), 'hips': V(-.20, -.30, -.18), 'neck': V(6, 0, 10), 'head': V(20, 10, -36), 'handD': V(.16, 1.62, .34), 'elbowD': V(-1, 0, .2), 'curlD': V(30, 32, 34, 36, 16), 'handI': V(1.02, 1.50, .30), 'curlI': V(0, 0, 4, 8, 0), 'spreadI': 18, 'jaw': 32, 'stir': 5, 'footD': V(-.34, .10, -.20)}),
    (.42, {'footD': V(-.50, 0, -.22), 'hips': V(-.24, -.34, -.18)}), (.80, {'handD': V(.10, 1.60, .32), 'trunk': V(36, -20, 20), 'head': V(6, 0, 20), 'jaw': 8, 'hips': V(-.20, -.28, -.14), 'handI': V(.70, 1.0, .30)}), (1.15, {'footD': V(-.32, .06, -.14)}), (1.5, REST),
])

# ---------------------------------------------------------------- its eyes. It has none, and it has fingers
def pokes(d, w=1., x=0., y=0.): return {f'poke{k}': V(w, EYE[k][0] + x * (1 if k == 'I' else -1), EYE[k][1] + y, d) for k in 'ID'}


STAB = 4.75; OUT = 6.45   # when they go in, and when they come out


def eyes(low, end, back):
    """`low`: where it sits or stands, `back` how it leans, `end` how it is left."""
    up = both('hand', V(.42, low['hips'][1] + 2.92, .86)); near = {**up, **both('elbow', V(1, -.55, .1)), 'aimI': AT['I'], 'aimD': AT['D'], 'curlI': ONE, 'curlD': ONE, 'spreadI': 0, 'spreadD': 0}
    body = {k: low[k] for k in ('hips', 'hipr', 'trunk', 'neck')}; chest = both('hand', V(.26, low['hips'][1] + 2.20, .66))
    def more(p, t):
        q = s_(STAB, STAB + .12, t) - s_(OUT - .25, OUT, t); sh = s_(3.9, 4.5, t) - s_(STAB - .2, STAB - .1, t); a = 9.5 * (t - STAB)
        # round and round in there, until they are large enough
        for k, m in (('I', 1), ('D', -1)): p['poke' + k] = p['poke' + k] + V(0, .017 * m * math.sin(a) * q, .015 * math.cos(a) * q, .003 * math.sin(38 * t) * sh); p['wrist' + k] = p['wrist' + k] + V(0, 0, 14 * math.sin(a) * q); p['elbow' + k] = p['elbow' + k] + V(0, .35 * math.sin(a), .1) * q
        add(p, head=V(3 * math.sin(a * 1.0), 5 * math.sin(a * .5), 6 * math.sin(a * .5 + .6)) * q + V(.6, .8, .8) * math.sin(41 * t) * sh, trunk=V(2.5 * math.sin(a), 0, 2 * math.sin(a * .5)) * q)
    first = [(0, {**FEET, **HIDE, 'jaw': 0, 'stir': 1, **pokes(.2, 0)}), (.9, {'trunk': V(26, 0, 0), 'head': V(6, 0, 0), 'neck': V(2, 0, 0), **both('hand', V(.19, 1.24, .66)), 'spreadI': 10, 'spreadD': 10})] if low is DOWN else [(0, {**low, 'jaw': 0, 'stir': 1, **pokes(.2, 0)}), (.9, {'head': V(10, 0, -8)})]
    return clip(9.2, [
        *first, (1.7, {**body, **chest, 'aimI': HIDE['aimI'], 'aimD': HIDE['aimD'], **fingers(V(20, 24, 26, 30, 12), 8), 'head': V(4, 0, -10)}), (2.5, {'head': V(2, 0, -26)}),
        # it looks at them, with nothing to look with; and at one of them after the other
        (2.9, {**chest, 'curlI': V(20, 24, 26, 30, 12), 'curlD': V(20, 24, 26, 30, 12), 'aimI': HIDE['aimI'], 'aimD': HIDE['aimD'], 'head': V(2, 0, -26), **body, **pokes(.2, 0), 'jaw': 0}),
        (3.75, {**near, 'head': V(0, 0, -5), **pokes(.15)}), (4.35, {**pokes(.045), 'head': V(2, 0, 0), 'jaw': 0, **near}), (STAB - .10, {**pokes(.24), 'head': V(-4, 0, 0), 'jaw': 0, 'stir': 1, 'trunk': low['trunk'] - V(2, 0, 0)}),
        (STAB, {**pokes(-.065), 'head': V(-20, 0, 4), 'trunk': low['trunk'] - V(back, 0, 0), 'jaw': 24, 'stir': 6}), (STAB + .5, {'head': V(6, 0, -4), 'trunk': low['trunk'] + V(8, 0, 0), 'jaw': 12, **pokes(-.065)}), (OUT - .5, {'head': V(12, 0, 5), 'trunk': low['trunk'] + V(14, 0, 0), 'jaw': 4, 'stir': 4}), (OUT - .12, {**pokes(-.070), 'head': V(8, 0, 0), 'jaw': 10, **near}),
        # out, both at once
        (OUT, {**pokes(.12), 'head': V(-14, 0, 0), 'trunk': low['trunk'] - V(4, 0, 0), 'jaw': 28, 'stir': 6}), (OUT + .35, {**pokes(.22, 0), **both('hand', V(.62, low['hips'][1] + 2.30, .74)), **both('aim', V(.1, 1, .4, 0, .4, -1)), **fingers(V(8, 40, 44, 46, 20), 8), 'head': V(16, 0, 0)}),
        (7.3, {'head': V(38, 0, 0), 'neck': low['neck'] + V(12, 0, 0), 'trunk': low['trunk'] + V(16, 0, 0), 'jaw': 0, 'stir': 1, **both('hand', V(.40, low['hips'][1] + 2.04, .74))}), (7.75, {'head': V(38, 0, 0)}),
        # and now there is somebody looking
        (8.15, {'head': V(-2, 0, 16), 'neck': low['neck'], 'trunk': low['trunk'], 'hips': low['hips'], 'hipr': low['hipr']}), (8.7, {'head': V(-2, 0, 30), 'jaw': 9, **both('aim', V(.1, 1, .4, 0, .4, -1)), **both('hand', V(.42, low['hips'][1] + 1.96, .70)), **fingers(V(8, 40, 44, 46, 20), 8)}), (9.2, end),
    ], more)


SEAT = {**PUSH, 'head': V(4, 0, 12), 'jaw': 0, 'hipr': DOWN['hipr'], 'neck': DOWN['neck'], 'stir': 1}
ojos = eyes(DOWN, SEAT, 10)
ojos_pie = eyes({**GLAD, 'trunk': V(5, 0, 0)}, REST, 16)
# up from there with its back first, one bone after another, and its face at the very end
erguirse = clip(3.0, [
    (0, {**DOWN, **SEAT}), (.55, {**both('hand', V(.60, .05, .34)), 'hips': V(0, -1.20, .0), 'hipr': V(44, 0, 0), 'trunk': V(48, 0, 0), 'head': V(40, 0, 0), 'footI': V(.26, 0, .34), 'footD': V(-.24, 0, .26), 'kneeI': V(.6, .2, 1), 'kneeD': V(-.6, .2, 1), 'aimI': FLAT['I'], 'aimD': FLAT['D']}),
    (1.15, {'hips': V(0, -.34, .02), 'hipr': V(56, 0, 0), 'trunk': V(66, 0, 0), 'neck': V(20, 0, 0), 'head': V(96, 0, 0), 'footI': V(.20, 0, .16), 'footD': V(-.18, 0, .04), 'aimI': NO, 'aimD': NO, 'spreadI': 0, 'spreadD': 0, **both('hand', V(.34, .40, .74))}), (1.45, {'hips': V(0, -.16, .0), 'hipr': V(44, 0, 0), 'trunk': V(66, 0, 0), 'head': V(92, 0, 0)}),
    (2.15, {'hips': V(0, -.05, -.01), 'hipr': V(6, 0, 0), 'trunk': V(20, 0, 0), 'neck': V(22, 0, 0), 'head': V(62, 0, 0), **both('hand', V(.42, .72, .30))}), (2.5, {'trunk': V(2, 0, 0), 'neck': V(14, 0, 0), 'head': V(46, 0, 0), 'stir': 1, 'jaw': 0}), (2.66, {'head': V(4, 0, 20), 'neck': V(0, 0, 0), 'stir': 3, 'jaw': 10}), (3.0, REST),
])

# ---------------------------------------------------------------- what it does with its hands while it is glad
GAY = {**GLAD, 'jaw': 0, 'stir': 1, 'clavI': V(0, 0, 0), 'clavD': V(0, 0, 0), 'pokeI': np.zeros(4), 'pokeD': np.zeros(4)}


def hablar(t):
    T = 4.4; a = W * t / T; p = pose(GLAD); b, c = math.sin(2 * a), math.sin(a)
    add(p, hips=V(.07 * c, -.02 * (1 + b), 0), hipr=V(0, 6 * c, 3 * c), trunk=V(2 * b, 10 * c, -5 * c), head=V(3 * b, -4 * c, 9 * math.sin(a - .5)))
    for k, m, o in (('I', 1, 0.), ('D', -1, 1.9)): u = math.sin(2 * a + o); p['hand' + k] = V((.44 + .08 * u) * m, 1.72 + .15 * math.sin(2 * a + o + .8), .74 + .07 * u); p['elbow' + k] = V(m, -.8, -.4); p['aim' + k] = V(.25 * m, .55, 1, -.25 * m, 1, -.5); p['curl' + k] = V(*[12 + 12 * math.sin(2 * a + o - .7 * i) for i in range(4)], 4); p['spread' + k] = 10
    return p


SMILE = [(-.239, -.185), (-.108, -.232), (.023, -.228), (.170, -.180), (.292, -.055)]
draw = lambda i, d=.014, w=1.: {'pokeD': V(w, *SMILE[i], d)}
# as far as the smile: along it, with one finger
dibujar = clip(5.6, [
    (0, GAY), (.5, {'handD': V(-.50, 2.24, .92), 'elbowD': V(-1, -.7, .1), 'aimD': AT['D'], 'curlD': ONE, 'handI': V(.40, 1.70, .60), 'elbowI': V(1, -.8, -.4), 'aimI': V(.2, .6, 1, -.2, 1, -.5), 'curlI': V(14, 16, 18, 22, 8), 'head': V(6, 0, 14)}),
    (1.3, {'handD': V(-.56, 2.10, .96), 'head': V(4, 0, -6)}), (2.1, {**draw(0, .06, 0), 'handD': V(-.44, 2.44, .86), 'head': V(4, 6, 10)}), (2.5, draw(0)), (2.85, draw(1)), (3.15, {**draw(2), 'head': V(4, 0, 0)}), (3.45, draw(3)), (3.8, {**draw(4), 'head': V(4, -8, -12), 'aimD': AT['D'], 'curlD': ONE, 'elbowD': V(-1, -.7, .1)}), (3.95, draw(4, .05)), (4.2, {'pokeD': V(0, .30, .02, .10), 'handD': V(-.10, 2.30, 1.0)}),
    # there, it says: that
    (4.6, {**both('hand', V(.56, 2.46, .54)), **both('elbow', V(1, -.6, -.2)), **both('aim', V(-.2, 1, .2, -.5, .1, 1)), **fingers(V(2, 0, 0, 4, 0), 18), 'head': V(4, 0, 14), 'trunk': V(6, 0, 0)}), (5.0, {**both('hand', V(.58, 2.48, .54)), 'head': V(4, 0, 20), **both('aim', V(-.2, 1, .2, -.5, .1, 1)), **fingers(V(2, 0, 0, 4, 0), 18)}), (5.6, GAY),
])
pensar = clip(2.4, [
    (0, GAY), (.5, {'pokeD': V(1, -.10, -.33, .012), 'handD': V(-.24, 2.30, .84), 'aimD': AT['D'], 'elbowD': V(-1, -.8, .1), 'curlD': ONE, 'handI': V(-.10, 1.60, .50), 'elbowI': V(1, -.6, -.2), 'aimI': V(-1, .1, .2, 0, 1, 0), 'head': V(-4, 14, 22), 'trunk': V(4, 0, 0)}), (.95, {'pokeD': V(1, -.10, -.33, .05)}), (1.1, {'pokeD': V(1, -.10, -.33, .012)}), (1.4, {'head': V(-4, -10, -16)}), (1.8, {'pokeD': V(1, -.10, -.33, .012), 'aimD': AT['D'], 'curlD': ONE, 'handI': V(-.10, 1.60, .50), 'aimI': V(-1, .1, .2, 0, 1, 0)}), (2.4, GAY),
])
# it cannot wait
saltar = clip(2.2, [
    (0, GAY), (.25, {'hips': V(0, -.24, -.04), 'trunk': V(18, 0, 0), **both('hand', V(.50, 1.60, .40)), **both('aim', V(0, 1, .4, 0, .3, 1))}), *[k for i in range(3) for k in ((.50 + .46 * i, {'hips': V(.06 * (-1) ** i, .03, 0), 'trunk': V(0, 0, 6 * (-1) ** i), 'footI': V(.17, .15, .04), 'footD': V(-.17, .15, -.02), **both('hand', V(.52, 2.72, .30)), 'head': V(4, 0, 16 * (-1) ** i), 'footrI': V(26, 8, 0), 'footrD': V(26, -8, 0)}), (.72 + .46 * i, {'hips': V(0, -.17, -.02), 'trunk': V(12, 0, 0), 'footI': GLAD['footI'], 'footD': GLAD['footD'], **both('hand', V(.48, 2.30, .44)), 'footrI': V(0, 8, 0), 'footrD': V(0, -8, 0)}))], (1.7, {**both('aim', V(0, 1, .4, 0, .3, 1)), **fingers(V(4, 2, 4, 8, 0), 18)}), (2.2, GAY),
])
pedir = clip(2.8, [
    (0, GAY), (.45, {**both('hand', V(.26, 1.66, 1.12)), **both('elbow', V(1, -.8, 0)), **both('aim', V(0, .1, 1, 0, 1, 0)), **fingers(V(4, 4, 6, 10, 0), 12), 'trunk': V(20, 0, 0), 'head': V(4, 0, 18), 'hips': V(0, -.14, .02)}), (.80, fingers(V(60, 58, 54, 50, 24), 4)), (1.05, fingers(V(4, 4, 6, 10, 0), 12)), (1.35, fingers(V(60, 58, 54, 50, 24), 4)), (1.60, {**fingers(V(4, 4, 6, 10, 0), 12), 'head': V(4, 0, -16)}), (2.15, {**both('hand', V(.26, 1.70, 1.14)), **both('aim', V(0, .1, 1, 0, 1, 0)), 'trunk': V(20, 0, 0), 'hips': V(0, -.14, .02)}), (2.8, GAY),
])
# all of this
mostrar = clip(5.0, [
    (0, GAY), (.9, {'handI': V(1.40, 2.06, .40), 'elbowI': V(0, -1, -.4), 'aimI': V(1, .25, .3, 0, 1, .2), 'curlI': V(4, 4, 8, 12, 0), 'spreadI': 14, 'trunk': V(4, 26, 0), 'head': V(4, 52, 6), 'neck': V(0, 16, 0), 'handD': V(-.24, 1.70, .52)}), (1.7, {'handI': V(1.44, 1.98, .16), 'head': V(6, 60, 8), 'trunk': V(4, 32, 0)}),
    (2.6, {'handD': V(-1.40, 2.06, .40), 'elbowD': V(0, -1, -.4), 'aimD': V(-1, .25, .3, 0, 1, .2), 'curlD': V(4, 4, 8, 12, 0), 'spreadD': 14, 'trunk': V(4, -24, 0), 'head': V(4, -48, -6), 'neck': V(0, -16, 0), 'handI': V(.92, 1.50, .44)}),
    (3.4, {'handD': V(-1.10, 1.30, .40), 'aimD': V(-.5, -.6, .7, 0, .6, .8), 'head': V(14, 0, 10), 'neck': V(2, 0, 0), 'trunk': V(8, 0, 0), 'handI': V(.90, 1.06, .36), 'aimI': V(.5, -.6, .7, 0, .6, .8)}), (4.1, {**both('hand', V(.70, .92, .30)), 'head': V(26, 0, 12), 'trunk': V(12, 0, 0), 'spreadI': 6, 'spreadD': 6}), (5.0, GAY),
])
abrazo = clip(4.2, [
    (0, GAY), (.8, {**both('hand', V(1.26, 1.94, .78)), **both('elbow', V(.6, -1, -.4)), **both('aim', V(.55, .15, 1, -.8, .2, .5)), **fingers(V(4, 4, 6, 10, 0), 14), 'trunk': V(2, 0, 0), 'head': V(6, 0, -14)}), (1.8, {**both('hand', V(1.14, 1.90, .94)), 'trunk': V(10, 0, 5), 'head': V(6, 0, 16), 'hips': V(.06, -.07, 0)}), (2.8, {**both('hand', V(1.20, 1.94, .88)), 'trunk': V(8, 0, -5), 'head': V(6, 0, -14), 'hips': V(-.06, -.07, 0), **both('aim', V(.55, .15, 1, -.8, .2, .5)), 'spreadI': 14, 'spreadD': 14}), (4.2, GAY),
])
# its own arms round itself
abrazarse = clip(3.2, [
    (0, GAY), (.7, {'handI': V(-.24, 2.12, .22), 'handD': V(.24, 2.02, .30), 'elbowI': V(.7, -.8, .8), 'elbowD': V(-.7, -.8, .8), 'aimI': V(-1, .2, -.4, .3, .2, -1), 'aimD': V(1, .2, -.4, -.3, .2, -1), **fingers(V(18, 20, 22, 26, 10), 8), 'trunk': V(8, 8, 6), 'head': V(14, 0, 22), 'hips': V(.07, -.07, 0)}), (1.4, {'trunk': V(8, -8, -6), 'head': V(14, 0, -22), 'hips': V(-.07, -.07, 0)}), (2.1, {'trunk': V(8, 8, 6), 'head': V(14, 0, 22), 'hips': V(.07, -.07, 0)}), (2.5, {'handI': V(-.24, 2.12, .22), 'handD': V(.24, 2.02, .30), 'aimI': V(-1, .2, -.4, .3, .2, -1), 'aimD': V(1, .2, -.4, -.3, .2, -1), 'elbowI': V(.7, -.8, .8), 'elbowD': V(-.7, -.8, .8)}), (3.2, GAY),
])
# no, then
caido = clip(2.2, [(0, GAY), (.35, {'head': V(4, 0, 0), 'stir': .6}), (1.3, {**both('hand', V(.36, .78, .20)), **both('elbow', V(.6, 0, -1)), 'aimI': NO, 'aimD': NO, **fingers(V(26, 30, 34, 38, 16), 0), 'trunk': V(24, 0, 0), 'neck': V(10, 0, 0), 'head': V(44, 0, 8), 'hips': V(0, -.12, -.02), 'clavI': V(0, 0, -8), 'clavD': V(0, 0, 8), 'stir': .3}), (2.2, {'head': V(46, 0, 10)})])

# ---------------------------------------------------------------- from side to side: how far it goes on the way is the game's, between the times that are given here
CRUCE = dict(T=.60, v=3.6)


def cruce(t):
    """To its left at a run with its face to whoever it is, one leg crossing in front of the other. The other way when it is played backwards. Only the hips and what is under them are used."""
    T, v = CRUCE['T'], CRUCE['v']; f = t / T; a = W * f; p = stand(); L = v * T
    p['hips'] = V(.06 * math.cos(a - .4), -.30 + .07 * math.cos(2 * a - .7), 0); p['hipr'] = V(9, 15 * math.sin(a), -5 * math.sin(a - .3))
    for k, m, o in (('I', 1, 0), ('D', -1, .5)):
        x, y, u = pace(f + o, .34, L, .26); q = math.sin(math.pi * max(0, u)); p['foot' + k] = V(.20 * m + x, y, -.03 * m + (.26 if m < 0 else -.16) * (q + .5)); p['footr' + k] = V(30 * q, 12 * m, 0); p['knee' + k] = V(.30 * m, 0, 1); p['toe' + k] = 14 * q
    return p


def sides(m):
    """`m`: 1 to its left. What goes first, what comes after it, and the same for a turn or a place."""
    a, b = ('I', 'D') if m > 0 else ('D', 'I'); return a, b, lambda x, y, z: V(x * m, y, z), lambda x, y, z: V(x, y * m, -z * m)


def brinco(m):
    """It gathers itself, goes over in one, and comes down on three of what it has. In the air from .26 to .64."""
    a, b, P, R = sides(m)
    return clip(1.5, [(0, REST),
        (.20, {'hips': P(-.16, -.62, -.06), 'hipr': R(16, 0, -6), 'trunk': R(26, -18, 12), 'neck': V(-14, 0, 0), 'head': R(6, 0, 14), 'hand' + a: P(.10, .70, .62), 'hand' + b: P(-1.05, 1.30, -.50), 'elbow' + a: P(1, .1, -.5), 'elbow' + b: P(-1, .2, -.4), 'curl' + a: V(20, 24, 28, 32, 12), 'spread' + b: 16, 'foot' + a: P(.30, 0, .10), 'foot' + b: P(-.22, 0, -.06), 'knee' + a: P(.5, 0, 1), 'knee' + b: P(-.4, 0, 1), 'jaw': 8, 'stir': 2}),
        (.28, {'hips': P(.16, -.16, .0), 'hipr': R(8, 0, 14), 'foot' + b: P(-.34, .03, -.06), 'footr' + b: V(34, 0, 0), 'toe' + b: 22, 'foot' + a: P(.62, .34, .14)}),
        (.44, {'hips': P(.10, .26, .0), 'hipr': R(10, 0, 20), 'trunk': R(10, 12, 16), 'neck': V(-6, 0, 0), 'head': R(8, 0, -22), 'hand' + a: P(1.18, 2.36, .40), 'hand' + b: P(-1.10, 2.10, -.30), 'foot' + a: P(.78, .62, .18), 'foot' + b: P(-.62, .74, -.20), 'footr' + b: V(46, 0, 0), 'curl' + a: V(4, 2, 4, 8, 0), 'spread' + a: 20, 'curl' + b: V(8, 6, 8, 12, 0), 'spread' + b: 20, 'jaw': 24, 'stir': 3.4}),
        (.64, {'hips': P(-.02, -.34, .0), 'hipr': R(14, 0, 4), 'foot' + a: P(.58, 0, .16), 'footr' + a: V(0, 0, 0), 'foot' + b: P(-.50, .22, -.18), 'hand' + b: P(-.95, 1.10, .24)}),
        (.80, {'hips': P(.14, -.86, -.06), 'hipr': R(24, 0, -4), 'trunk': R(38, 10, -18), 'neck': V(-26, 0, 0), 'head': R(2, 0, 18), 'hand' + b: P(-.62, .05, .66), 'aim' + b: FLAT[b], 'elbow' + b: P(-1, .4, -.4), 'hand' + a: P(1.12, 1.52, -.42), 'foot' + b: P(-.66, 0, -.10), 'footr' + b: V(20, 0, 0), 'toe' + b: 16, 'curl' + b: V(4, 2, 4, 6, 0), 'jaw': 10, 'stir': 4}),
        (1.02, {'hips': P(.12, -.80, -.04), 'head': R(4, 0, 26), 'hand' + b: P(-.62, .05, .64), 'aim' + b: FLAT[b], 'foot' + b: P(-.66, 0, -.10), 'foot' + a: P(.58, 0, .16), 'jaw': 14, 'stir': 1.6}),
        (1.24, {'foot' + b: P(-.34, .10, -.08), 'hand' + b: P(-.72, .50, .50), 'aim' + b: NO}), (1.5, REST)])


def esquiva(m):
    """Out from under what comes back to it: its feet go and the rest is bent backwards round where it was. They leave at .04 and are there by .34."""
    a, b, P, R = sides(m)
    return clip(1.15, [(0, REST),
        (.10, {'hips': P(.10, -.34, .04), 'hipr': R(2, -10, 22), 'trunk': R(-10, -24, 22), 'head': R(10, 0, -10), 'foot' + a: P(.62, .12, .10), 'foot' + b: P(-.24, .03, -.04), 'footr' + b: V(28, 0, 0), 'toe' + b: 18, 'hand' + a: P(.90, 1.90, .50), 'hand' + b: P(-.80, 1.40, .50), 'jaw': 20, 'stir': 3}),
        (.30, {'hips': P(.10, -.88, .10), 'hipr': R(-14, -16, 16), 'trunk': R(-44, -26, 30), 'neck': R(14, 0, -10), 'head': R(-8, -6, -30), 'foot' + a: P(.86, 0, .26), 'footr' + a: R(0, 26, 0), 'foot' + b: P(-.52, .03, .02), 'knee' + a: P(.7, .1, 1), 'knee' + b: P(-.3, 0, 1), 'hand' + a: P(.98, 1.10, -.70), 'elbow' + a: P(1, .2, -.2), 'hand' + b: P(-.40, 1.72, .92), 'elbow' + b: P(-1, -.2, -.2), 'curl' + b: V(4, 2, 4, 8, 0), 'spread' + b: 20, 'curl' + a: V(4, 2, 4, 6, 0), 'spread' + a: 16, 'jaw': 30, 'stir': 4.4}),
        (.52, {'hips': P(.12, -.84, .08), 'trunk': R(-38, -22, 26), 'head': R(-4, -6, -34), 'foot' + a: P(.86, 0, .26), 'foot' + b: P(-.52, 0, .02), 'jaw': 24}),
        (.80, {'hips': P(.06, -.42, .02), 'hipr': R(6, 0, 4), 'trunk': R(18, 0, 4), 'neck': V(-4, 0, 0), 'head': R(6, 0, 16), 'foot' + a: P(.52, .10, .16), 'foot' + b: P(-.36, 0, -.02), 'footr' + b: V(0, 0, 0), 'toe' + b: 0, 'hand' + b: P(-.70, 1.00, .50), 'hand' + a: P(.82, .90, .30), 'jaw': 12, 'stir': 1.6}), (1.15, REST)])


def al_vuelo(m):
    """It throws one while it goes over: it drops, leaves at 1.36, lets go in the air when the first does, and is down at 1.80."""
    a, b, P, R = sides(m); o = -m   # which side its throwing arm is of where it goes
    return tears([
        (1.28, {'hips': P(-.18, -.66, -.10), 'hipr': R(18, 0, -8), 'trunk': V(16, -34, -8 * m), 'neck': V(-8, 10, 0), 'head': R(6, 0, 20), 'handD': V(-.86, 1.86, -.66), 'elbowD': V(-1, 0, -.3), 'wristD': V(-30, 0, 20), 'handI': V(.50, 1.10, .80), 'elbowI': V(1, 0, -.4), 'foot' + a: P(.26, 0, .10), 'foot' + b: P(-.26, 0, -.08), 'knee' + a: P(.5, 0, 1), 'knee' + b: P(-.45, 0, 1), 'jaw': 6, 'stir': 2}),
        (1.38, {'hips': P(.18, -.10, .0), 'hipr': R(8, 0, 16), 'foot' + b: P(-.36, .04, -.06), 'footr' + b: V(36, 0, 0), 'toe' + b: 24, 'foot' + a: P(.62, .38, .12), 'handD': V(-.92, 2.70, -.40)}),
        (1.52, {'hips': P(.10, .34, .0), 'foot' + a: P(.72, .86, .06), 'foot' + b: P(-.52, .86, -.36), 'footr' + b: V(52, 0, 0), 'handD': V(-.76, 3.10, .10), 'handI': V(.98, 2.30, .30), 'curlI': V(4, 2, 4, 8, 0), 'spreadI': 20, 'trunk': V(-2, -30, -10 * m)}),
        (FREE, {'hips': P(.06, .34, .06), 'hipr': R(16, 0, 14), 'handD': V(-.34, 2.82, 1.10), 'elbowD': V(-1, .2, -.1), 'wristD': V(14, 0, 10), 'curlD': V(44, 44, 44, 44, 20), 'grip': 1, 'trunk': V(30, 22, -6 * m), 'head': V(8, 0, 8 * o), 'neck': V(-10, -8, 0), 'jaw': 34, 'stir': 4}),
        (FREE + .034, {'grip': 0, 'curlD': V(8, 8, 10, 14, 4), 'spreadD': 14}),
        (1.80, {'hips': P(-.02, -.30, .04), 'hipr': R(18, 0, 4), 'foot' + a: P(.56, 0, .18), 'foot' + b: P(-.50, .20, -.22), 'handD': V(-.10, 1.30, 1.10), 'handI': V(.86, 1.50, -.20), 'trunk': V(40, 32, -4 * m)}),
        (1.96, {'hips': P(.14, -.88, -.04), 'hipr': R(26, 0, -4), 'trunk': V(40, 20, 14 * m), 'neck': V(-28, 0, 0), 'head': R(0, 0, 20), 'foot' + b: P(-.68, 0, -.12), 'footr' + b: V(20, 0, 0), 'toe' + b: 16, 'handD': V(-.60, .05 if m > 0 else .62, .66), 'aimD': FLAT['D'] if m > 0 else NO, 'handI': V(.70, .62 if m > 0 else .05, .66), 'aimI': NO if m > 0 else FLAT['I'], 'spreadI': 14, 'jaw': 14}),
        (2.24, {'hips': P(.12, -.82, -.02), 'head': R(4, 0, 26), 'foot' + a: P(.56, 0, .18), 'foot' + b: P(-.68, 0, -.12), 'handD': V(-.60, .05 if m > 0 else .62, .64), 'handI': V(.70, .62 if m > 0 else .05, .64), 'jaw': 8, 'stir': 1.4}),
        (2.5, {'foot' + b: P(-.36, .10, -.08), 'aimD': NO, 'aimI': NO}),
    ])


AGAIN = 2.36   # when that one lets go: the first time it only looks as if it did
amago = tears([
    (1.34, {'handD': V(-.74, 2.50, -.62), 'elbowD': V(-1, -.2, -.3), 'wristD': V(-34, 0, 30), 'trunk': V(4, -40, 4), 'hipr': V(2, -20, 0), 'hips': V(-.03, -.14, -.12), 'handI': V(.46, 1.74, .95), 'elbowI': V(1, -.4, 0), 'curlI': V(0, 0, 4, 8, 0), 'spreadI': 14, 'jaw': 10}),
    (1.60, {'handD': V(-.44, 2.40, 1.12), 'elbowD': V(-1, .2, -.1), 'wristD': V(10, 0, 10), 'trunk': V(28, 20, 0), 'hipr': V(10, 12, 0), 'hips': V(0, -.20, .16), 'jaw': 30, 'head': V(4, 0, 0), 'stir': 4}),
    (1.70, {'handD': V(-.46, 2.32, 1.14), 'trunk': V(27, 20, 0), 'jaw': 26}),
    (1.92, {'handD': V(.30, 2.10, .52), 'elbowD': V(-.6, .3, .8), 'trunk': V(6, 34, -10), 'hipr': V(4, 20, 0), 'hips': V(.10, -.30, -.06), 'neck': V(0, -18, 0), 'head': V(10, -18, -32), 'handI': V(.96, 1.24, -.40), 'elbowI': V(1, .2, -.5), 'jaw': 12, 'stir': 1.6}),
    (2.16, {'handD': V(.70, 1.62, .06), 'elbowD': V(-.3, .5, 1), 'trunk': V(12, 50, 0), 'hipr': V(6, 28, 0), 'hips': V(.06, -.46, -.10), 'neck': V(0, -28, 0), 'head': V(12, -32, -20)}),
    (AGAIN, {'handD': V(-.30, 1.78, 1.28), 'elbowD': V(-1, .1, .2), 'curlD': V(44, 44, 44, 44, 20), 'grip': 1, 'trunk': V(18, -4, 0), 'hipr': V(10, -6, 0), 'hips': V(-.04, -.40, .12), 'jaw': 32, 'head': V(8, 0, 6), 'neck': V(0, 0, 0), 'stir': 4}),
    (AGAIN + .034, {'grip': 0, 'curlD': V(8, 6, 8, 12, 4), 'spreadD': 16}),
    (2.60, {'handD': V(-1.30, 2.02, .30), 'elbowD': V(-.8, -.2, -.6), 'trunk': V(10, -46, 0), 'hipr': V(4, -22, 0), 'handI': V(.62, 1.24, .60), 'spreadI': 0, 'head': V(8, 16, 18), 'neck': V(0, 22, 0), 'jaw': 14}),
    (2.90, {'handD': V(-1.20, 1.66, .10), 'trunk': V(6, -34, 0), 'spreadD': 0, 'stir': 1}),
], 3.5)

MORE = {
    'Cruce': (CRUCE['T'], cruce, True), 'BrincoI': brinco(1), 'BrincoD': brinco(-1), 'EsquivaI': esquiva(1), 'EsquivaD': esquiva(-1), 'AlVueloI': al_vuelo(1), 'AlVueloD': al_vuelo(-1), 'LanzarAmago': amago,
    'Ardiendo': (3.2, ardiendo, True), 'Poste': (6., poste, True), 'Acechar': (1.8, lambda t: andar(t, 1.8, 10., .05, 20., 1., acecha), True), 'Rigido': (1.5, lambda t: andar(t, 1.5, -3., -.02, 4., .4, rigido), True), 'Pasear': (1.5, lambda t: andar(t, 1.5, 6., -.02, 9., 2.2, contenta), True), 'Carrera': (RUN['T'], carrera, True),
    'LanzarAbanico': abanico, 'LanzarAlto': alto, 'Reves': reves, 'Machaque': machaque, 'Llamar': llamar, 'Crujir': crujir, 'Aplaudir': aplaudir, 'Golpes': golpes, 'Grito': grito, 'Doblarse': doblarse,
    'Ojos': ojos, 'OjosPie': ojos_pie, 'Erguirse': erguirse, 'Hablar': (4.4, hablar, True), 'Dibujar': dibujar, 'Pensar': pensar, 'Saltar': saltar, 'Pedir': pedir, 'Mostrar': mostrar, 'Abrazo': abrazo, 'Abrazarse': abrazarse, 'Caido': caido,
}
