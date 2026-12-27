"""How they move: one body, and three ways of being short of something. As for the one in the wood, whose bones these are.
python3 moves.py body.blend out.blend out.glb [clip ...]"""
import sys, os, math, numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sun'))
import move as m
from move import V, D, W, NO, FLAT, FPS, add, eul, keyed, lerp, pace, rot, s_, unit, X_, zero
import shape as s

# at rest: folded, its long neck out in front of it, its hands not far from the floor
STAND = dict(hips=V(0, -.09, -.05), hipr=V(6, 0, 0), trunk=V(24, 0, 0), neck=V(16, 0, 0), head=V(4, 0, 0), footI=V(.15, 0, .05), footD=V(-.13, 0, -.09), handI=V(.37, .56, .24), handD=V(-.36, .52, .17), elbowI=V(.6, 0, -1), elbowD=V(-.6, 0, -1), wristI=V(6, 0, -30), wristD=V(6, 0, -30), curlI=V(14, 18, 22, 28, 12), curlD=V(20, 16, 18, 24, 14))
def stand(**k): p = zero(); p.update({n: np.copy(v) for n, v in {**STAND, **k}.items()}); return p
def fingers(p, a, n=8):
    for k, o in (('I', 0), ('D', 2.1)): p['curl' + k] = p['curl' + k] + V(*[n * math.sin(a + o - .7 * i) for i in range(4)], n * .4 * math.sin(a + o))


def quieto(t):
    T = 8.; a = W * t / T; p = stand(); b, c = math.sin(2 * a), math.sin(a)
    add(p, hips=V(.030 * c, -.005 * (1 + b), .010 * math.cos(a)), hipr=V(0, 2 * c, 1.4 * c), trunk=V(1.5 * b, -3 * c, -2 * c), clavI=V(0, 0, 2 * b), clavD=V(0, 0, -2 * b), neck=V(-2 * b, 2 * math.sin(a + .8), 3 * math.sin(a - .5)), handI=V(.03 * c, .012 * b, .03 * math.sin(a - .7)), handD=V(.03 * c, .012 * b, .03 * math.sin(a - 1.2))); fingers(p, 2 * a); return p


# it sees and hears nothing: it stands against a wall, holding its own hands, and tells it to somebody
def hablar(t):
    T = 6.; a = W * t / T; p = stand(); b, c = math.sin(2 * a), math.sin(a)
    p.update(hips=V(.05 * c, -.10 - .012 * b, -.03), hipr=V(4, 3 * c, 3 * c), trunk=V(20 + 3 * b, -5 * c, -5 * c), neck=V(12 + 5 * math.sin(3 * a), 6 * c, 9 * math.sin(a - .6)), head=V(3 + 4 * math.sin(3 * a - .7), 5 * math.sin(a + .7), 10 * math.sin(a - 1)), handI=V(.075, 1.42 + .02 * b, .62), handD=V(-.065, 1.38 + .02 * b, .60), elbowI=V(1, -.5, -.3), elbowD=V(-1, -.5, -.3), aimI=V(-.75, .25, .45, -.35, -.5, -.6), aimD=V(.75, .25, .45, .35, -.5, -.6), curlI=V(48, 52, 56, 58, 24), curlD=V(40, 46, 50, 54, 20))
    for k, o in (('I', 0), ('D', 1.4)): p['curl' + k] = p['curl' + k] + V(*[13 * math.sin(4 * a + o - .9 * i) for i in range(4)], 6 * math.sin(4 * a + o))
    return p


def walk(p, f, L, stance, lift, wide, heel=17, off=34):
    """Feet over the ground, the heel first; `f` in strides."""
    for k, m_, o in (('I', 1, 0), ('D', -1, .5)):
        z, y, u = pace(f + o, stance, L, lift); st = ((f + o) % 1) / stance; p['foot' + k] = V(wide * m_, y, z)
        pitch = -heel * (1 - s_(0, .13, st)) + off * s_(.68, 1, st) ** 1.4 if u < 0 else lerp(off, -heel, s_(0, .85, u)) + 14 * math.sin(math.pi * min(1, u * 2.2)) * (u < .4545); p['footr' + k] = V(pitch, 6 * m_, 0); p['toe' + k] = off * .8 * (s_(.68, 1, st) if u < 0 else 1 - s_(0, .3, u))
        if pitch > 0: r = pitch * D; q = s.BALL - s.ANKLE; p['foot' + k] += V(0, 0, q[2]) - V(0, q[1] * math.cos(r) - q[2] * math.sin(r) - q[1], q[1] * math.sin(r) + q[2] * math.cos(r))
        elif u < 0 or u > .8: p['foot' + k][1] += .041 * math.sin(-pitch * D)


ANDAR, TANTEAR, CORRER = dict(T=1.9, v=1.35), dict(T=2.8, v=.72), dict(T=.86, v=5.2)


def andar(t):
    """It takes one step, and another, as if each had been thought of separately."""
    f = t / ANDAR['T']; a = W * f; p = stand(); f2 = f + .035 * math.sin(2 * a); walk(p, f2, ANDAR['v'] * ANDAR['T'], .62, .17, .115)
    p['hips'] = V(-.045 * math.cos(a - .55), -.165 + .034 * math.cos(2 * a - .9), .02); p['hipr'] = V(8 + 2 * math.cos(2 * a), -9 * math.cos(a), -3.5 * math.sin(a)); p['trunk'] = V(25 + 2.5 * math.cos(2 * a - 1), 14 * math.cos(a - .25), 4 * math.sin(a - .3)); p['neck'] = V(15 + 5 * math.cos(2 * a - 1.8), -4 * math.cos(a), 6 * math.sin(a - 1)); p['head'] = V(3 + 3 * math.cos(2 * a - 2.4), 0, 5 * math.sin(a - 1.4))
    for k, m_, o in (('I', 1, 0), ('D', -1, .5)): c = math.cos(a + W * o - .45); p['hand' + k] = V((.36 + .02 * math.sin(a)) * m_, .47 + .07 * c * c, .24 - .27 * c); p['wrist' + k] = V(8 + 14 * math.sin(a + W * o - 1.2), 0, -35); p['curl' + k] = V(*[18 + 5 * i + 8 * math.sin(a + W * o - 1.4 - .3 * i) for i in range(4)], 12); p['elbow' + k] = V(.5 * m_, 0, -1); p['clav' + k] = V(0, -5 * c * m_, 0)
    return p


def tantear(t):
    """What cannot see: its toes find the floor before it does, and its hands what is in front."""
    f = t / TANTEAR['T']; a = W * f; p = stand(); walk(p, f, TANTEAR['v'] * TANTEAR['T'], .70, .24, .12, heel=-14, off=26)
    p['hips'] = V(-.06 * math.cos(a - .5), -.20 + .025 * math.cos(2 * a - .9), .0); p['hipr'] = V(5, -6 * math.cos(a), -4 * math.sin(a)); p['trunk'] = V(20, 8 * math.cos(a - .25), 4 * math.sin(a - .3)); p['neck'] = V(8, 14 * math.sin(a - .4), 12 * math.sin(a - .8)); p['head'] = V(2, 24 * math.sin(a - .9), 14 * math.sin(a - 1.3))
    for k, m_, o in (('I', 1, 0), ('D', -1, .5)):
        c, q = math.cos(a + W * o - .3), math.sin(a + W * o - .3); p['hand' + k] = V((.30 + .16 * q) * m_, 1.44 + .13 * c, 1.12 - .16 * c); p['elbow' + k] = V(1 * m_, -.6, -.3); p['aim' + k] = V(.18 * m_, .55 + .2 * c, 1, -.1 * m_, -.6, .9); p['curl' + k] = V(*[12 + 14 * math.sin(2 * (a + W * o) - .8 * i) for i in range(4)], 6); p['spread' + k] = 14
    return p


def escuchar(t):
    """Not a thing of it moves but its head, and that, by very little."""
    T = 6.; a = W * t / T; p = stand(); q = (t / T) % 1; g = s_(.30, .36, q) - s_(.86, .93, q); b = math.sin(a)
    p.update(hips=V(.04, -.16, .02), hipr=V(6, 8, 0), trunk=V(26, 16, 8), neck=V(12, 18 - 26 * g, 16 - 20 * g), head=V(6, 62 - 104 * g, 20 - 34 * g), handI=V(.44, 1.60, .52), elbowI=V(1, -.9, -.2), aimI=V(.1, 1, .1, -.7, 0, .5), curlI=V(16, 14, 16, 22, 8), spreadI=9, handD=V(-.46, .92, .66), aimD=V(-.1, .25, 1, 0, -1, .3), curlD=V(6, 6, 8, 12, 4), spreadD=12, footD=V(-.15, 0, -.24), footrD=V(24, -6, 0), toeD=22); add(p, trunk=V(.6 * b, 0, 0)); return p


def correr(t):
    """Upright, and its arms left to come along as they can."""
    f = t / CORRER['T']; a = W * f; p = stand(); L = CORRER['v'] * CORRER['T']
    p['hips'] = V(-.03 * math.cos(a), -.27 + .055 * math.cos(2 * a + 1.4), -.05); p['hipr'] = V(20, -14 * math.cos(a), -3 * math.sin(a)); p['trunk'] = V(32 + 4 * math.cos(2 * a), 26 * math.cos(a - .2), 4 * math.sin(a)); p['neck'] = V(-2 + 9 * math.cos(2 * a - 1.2), -8 * math.cos(a), 10 * math.sin(a - .9)); p['head'] = V(-2 + 6 * math.cos(2 * a - 2), 0, 12 * math.sin(a - 1.5))
    for k, m_, o in (('I', 1, 0), ('D', -1, .5)):
        z, y, u = pace(f + o, .34, L, .40); st = ((f + o) % 1) / .34; pitch = lerp(-6, 44, s_(.4, 1, st)) if u < 0 else lerp(44, -6, s_(.25, 1, u)) + 34 * math.sin(math.pi * u); p['foot' + k] = V(.10 * m_, y, np.clip(z * .62, -1.05, 1.0) - .10); p['footr' + k] = V(pitch, 5 * m_, 0); p['toe' + k] = min(30, max(0, pitch)) if u < 0 else 10; r = max(0, pitch) * D; q = s.BALL - s.ANKLE; p['foot' + k] -= V(0, q[1] * math.cos(r) - q[2] * math.sin(r) - q[1], 0) * (1 if u < 0 else 1 - math.sin(math.pi * u))
        c = math.cos(a + W * o - .7); q_ = math.sin(a + W * o - .7); p['hand' + k] = V((.52 + .12 * q_) * m_, 1.02 + .30 * abs(c), .52 - .62 * c); p['elbow' + k] = V(1 * m_, .1, -.7); p['wrist' + k] = V(30 * math.sin(a + W * o - 1.9), 0, -20); p['curl' + k] = V(*[10 + 16 * math.sin(a + W * o - 1.6 - .4 * i) for i in range(4)], 6); p['spread' + k] = 12
    return p


# it has seen you, and nothing it can say about it: it shows the others where
senalar = (2.6, keyed([
    (0, STAND), (.10, {'head': V(4, 0, 0), 'neck': V(16, 0, 0), 'trunk': V(24, 0, 0)}), (.20, {'head': V(-6, 0, 16), 'neck': V(-6, 0, 6), 'trunk': V(8, 0, 0), 'hips': V(0, -.03, -.05), 'handD': STAND['handD'], 'curlD': STAND['curlD'], 'aimD': NO}),
    (.55, {'head': V(-6, 0, 18), 'neck': V(-6, 0, 6), 'trunk': V(8, 0, 0), 'handD': V(-.44, .80, .50), 'elbowD': V(-1, -.3, -.5), 'curlD': V(10, 50, 60, 66, 30)}),
    (.95, {'handD': V(-.10, 2.10, 1.62), 'aimD': V(.04, .02, 1, .2, -1, 0), 'curlD': V(-4, 76, 82, 84, 52), 'elbowD': V(-.5, -1, 0), 'trunk': V(14, 12, 0), 'hipr': V(6, 8, 0), 'hips': V(0, -.06, .04), 'head': V(2, 0, -14), 'neck': V(4, -6, -4)}), (1.05, {'handD': V(-.10, 2.05, 1.66)}),
    (1.9, {'handD': V(-.10, 2.07, 1.65), 'aimD': V(.04, .02, 1, .2, -1, 0), 'curlD': V(-4, 76, 82, 84, 52), 'trunk': V(14, 12, 0), 'head': V(2, 0, -18), 'neck': V(4, -6, -4), 'hipr': V(6, 8, 0), 'hips': V(0, -.06, .04)}),
    (2.6, {**STAND, 'aimD': NO}),
], 2.6))

HIT = .62   # both of its hands close
coger = (1.8, keyed([
    (0, STAND),
    (.34, {'handI': V(.92, 1.96, .10), 'handD': V(-.92, 1.96, .10), 'elbowI': V(1, -.2, -.6), 'elbowD': V(-1, -.2, -.6), 'aimI': V(.35, .8, .5, -.5, -.3, .8), 'aimD': V(-.35, .8, .5, .5, -.3, .8), 'curlI': V(16, 16, 18, 22, 6), 'curlD': V(16, 16, 18, 22, 6), 'spreadI': 20, 'spreadD': 20, 'trunk': V(2, 0, 0), 'hips': V(0, -.10, -.16), 'neck': V(-10, 0, 0), 'head': V(-4, 0, 10), 'jaw': 10}),
    (.48, {'footI': V(.16, .10, .34), 'footrI': V(-12, 6, 0)}), (HIT, {'handI': V(.16, 1.66, 1.42), 'handD': V(-.16, 1.62, 1.42), 'elbowI': V(1, -.1, 0), 'elbowD': V(-1, -.1, 0), 'aimI': V(-.15, .30, 1, -1, 0, -.1), 'aimD': V(.15, .30, 1, 1, 0, -.1), 'curlI': V(30, 30, 32, 34, 20), 'curlD': V(30, 30, 32, 34, 20), 'trunk': V(34, 0, 0), 'hipr': V(14, 0, 0), 'hips': V(0, -.22, .24), 'neck': V(26, 0, 0), 'head': V(6, 0, -6), 'jaw': 26, 'footI': V(.16, 0, .50), 'footrI': V(0, 6, 0)}),
    (.80, {'curlI': V(52, 54, 56, 58, 34), 'curlD': V(52, 54, 56, 58, 34), 'neck': V(34, 0, 0), 'head': V(4, 0, 18), 'jaw': 28}), (1.15, {'handI': V(.15, 1.62, 1.26), 'handD': V(-.15, 1.58, 1.26), 'spreadI': 6, 'spreadD': 6, 'head': V(4, 0, 22), 'neck': V(34, 0, 0), 'jaw': 20, 'trunk': V(34, 0, 0), 'hips': V(0, -.22, .24), 'footI': V(.16, 0, .50)}), (1.45, {'footI': V(.155, .06, .22)}),
    (1.8, {**STAND, 'aimI': NO, 'aimD': NO, 'spreadI': 0, 'spreadD': 0, 'jaw': 0, 'footrI': V(0, 6, 0)}),
], 1.8))

FREE = 1.70   # it lets go of what it throws
lanzar = (2.8, keyed([
    (0, STAND), (.50, {'handD': V(-.46, .30, .66), 'elbowD': V(-1, .1, -.6), 'curlD': V(4, 4, 6, 10, 0), 'spreadD': 14, 'trunk': V(46, 12, 0), 'hips': V(0, -.42, -.10), 'hipr': V(20, 6, 0), 'neck': V(-8, 0, 0), 'head': V(6, 0, 8), 'grip': 0}),
    (.66, {'handD': V(-.46, .28, .68), 'curlD': m.GRIP, 'spreadD': 0, 'grip': 1}), (.80, {'handD': V(-.50, .40, .60), 'hips': V(0, -.40, -.10), 'trunk': V(44, 8, 0), 'footI': STAND['footI'], 'footrI': V(0, 6, 0)}),
    (1.38, {'handD': V(-.66, 2.62, -.50), 'elbowD': V(-1, -.1, -.4), 'wristD': V(-30, 0, 20), 'trunk': V(4, -40, 6), 'hipr': V(0, -22, 0), 'hips': V(-.03, -.12, -.16), 'neck': V(2, 14, 0), 'head': V(-2, 6, 12), 'jaw': 10, 'handI': V(.42, 1.66, .95), 'elbowI': V(1, -.4, 0), 'curlI': V(0, 0, 4, 8, 0), 'spreadI': 14, 'footI': V(.20, .14, .30), 'footrI': V(-14, 6, 0)}),
    (1.58, {'handD': V(-.66, 2.72, .10), 'footI': V(.20, 0, .54), 'footrI': V(0, 6, 0)}), (FREE, {'handD': V(-.38, 2.40, 1.10), 'elbowD': V(-1, .2, -.1), 'wristD': V(12, 0, 10), 'curlD': V(40, 40, 40, 40, 20), 'trunk': V(34, 24, 0), 'hipr': V(14, 16, 0), 'hips': V(0, -.22, .20), 'neck': V(18, -8, 0), 'head': V(4, 0, -8), 'jaw': 24, 'grip': 1}), (FREE + .034, {'grip': 0, 'curlD': V(10, 10, 12, 16, 6)}),
    (1.94, {'handD': V(.08, 1.10, 1.02), 'elbowD': V(-1, .3, -.2), 'wristD': V(34, 0, 0), 'trunk': V(52, 38, 0), 'hipr': V(22, 20, 0), 'hips': V(.02, -.30, .22), 'handI': V(.62, 1.20, -.30), 'spreadI': 0, 'head': V(0, 0, -10), 'neck': V(10, -10, 0), 'footD': STAND['footD'], 'footrD': V(26, -6, 0), 'toeD': 22, 'jaw': 14}),
    (2.8, {**STAND, 'grip': 0, 'jaw': 0, 'footrD': V(0, -6, 0), 'toeD': 0, 'spreadD': 0}),
], 2.8))

encajar = (1.5, keyed([
    (0, STAND), (.09, {'head': V(-24, 16, 24), 'neck': V(-30, 6, 6), 'trunk': V(4, 14, 0), 'jaw': 20, 'hips': V(0, -.10, -.14)}),
    (.26, {'head': V(-22, 22, 30), 'neck': V(-46, 8, 10), 'trunk': V(-14, 20, 6), 'hipr': V(-8, 8, 0), 'hips': V(-.04, -.20, -.34), 'handI': V(.86, 1.30, .56), 'handD': V(-.84, 1.40, .50), 'curlI': V(0, 0, 4, 8, 0), 'curlD': V(0, 0, 4, 8, 0), 'spreadI': 16, 'spreadD': 16, 'jaw': 30, 'footD': V(-.16, .10, -.26)}), (.42, {'footD': V(-.18, 0, -.46), 'hips': V(-.05, -.26, -.36)}),
    (.72, {'head': V(14, 8, -20), 'neck': V(34, 0, -8), 'trunk': V(30, 6, 0), 'hipr': V(10, 4, 0), 'handD': V(-.40, 1.50, .56), 'elbowD': V(-1, -.4, -.4), 'jaw': 6, 'hips': V(-.03, -.24, -.26), 'footD': V(-.18, 0, -.46)}), (1.15, {'footD': V(-.15, .06, -.24)}),
    (1.5, {**STAND, 'jaw': 0, 'spreadI': 0, 'spreadD': 0}),
], 1.5))

# what the three of them come out of: one heap, that stands up
HEAP = dict(hips=V(0, -1.10, -.10), hipr=V(40, 0, 0), trunk=V(74, 0, 0), neck=V(38, 0, 0), head=V(70, 0, 0), footI=V(.24, 0, .16), footD=V(-.22, 0, .06), kneeI=V(.7, .1, 1), kneeD=V(-.7, .1, 1), handI=V(.48, .06, .72), handD=V(-.50, .06, .64), elbowI=V(1, .3, -.6), elbowD=V(-1, .3, -.6), aimI=FLAT['I'], aimD=FLAT['D'], curlI=V(6, 4, 4, 6, 0), curlD=V(6, 4, 4, 6, 0), spreadI=12, spreadD=12)
alzarse = (5.2, keyed([
    (0, {**HEAP, 'jaw': 0}), (.8, HEAP), (.95, {'trunk': V(66, 8, 6), 'head': V(66, 8, 10)}), (1.25, {'trunk': V(72, -6, -6), 'head': V(70, -10, -12)}), (1.5, {'trunk': V(64, 4, 3), 'head': V(60, 4, 16), 'hips': HEAP['hips'], 'hipr': HEAP['hipr'], 'neck': HEAP['neck'], 'handI': HEAP['handI'], 'handD': HEAP['handD']}),
    (2.5, {'hips': V(0, -.70, .0), 'hipr': V(38, 0, 0), 'trunk': V(60, 0, 0), 'neck': V(22, 0, 0), 'head': V(50, 0, 0), 'handI': V(.46, .06, .66), 'handD': V(-.46, .06, .58), 'aimI': FLAT['I'], 'aimD': FLAT['D'], 'footI': HEAP['footI'], 'footD': HEAP['footD']}),
    (3.4, {'hips': V(0, -.10, -.02), 'hipr': V(8, 0, 0), 'trunk': V(34, 0, 0), 'neck': V(36, 0, 0), 'head': V(44, 0, 0), 'handI': V(.40, .60, .26), 'handD': V(-.40, .58, .22), 'aimI': NO, 'aimD': NO, 'spreadI': 0, 'spreadD': 0}),
    (3.9, {'neck': V(34, 0, 0), 'head': V(42, 0, 0), 'trunk': V(30, 0, 0), 'jaw': 0}), (4.08, {'neck': V(0, 0, 0), 'head': V(-4, 0, 0), 'trunk': V(8, 0, 0), 'jaw': 24, 'hips': V(0, -.03, -.04), 'hipr': V(2, 0, 0)}), (4.7, {'neck': V(2, 0, 0), 'head': V(-2, 0, 0), 'trunk': V(10, 0, 0), 'jaw': 22, 'hips': V(0, -.03, -.04)}),
    (5.2, {**STAND, 'kneeI': V(.1, 0, 1), 'kneeD': V(-.1, 0, 1), 'jaw': 0}),
], 5.2))

# and the end of it: it sits down on the floor, as one does at school when told to
SIT = {**m.SIT, 'neck': V(24, 0, 0), 'head': V(40, 0, 0), 'handI': V(.24, .62, .74), 'handD': V(-.24, .60, .72), 'aimI': V(-.7, .1, .5, -.2, -1, 0), 'aimD': V(.7, .1, .5, .2, -1, 0), 'curlI': V(34, 36, 38, 40, 18), 'curlD': V(34, 36, 38, 40, 18), 'elbowI': V(1, -.1, 0), 'elbowD': V(-1, -.1, 0), 'trunk': V(50, 0, 0)}
sentarse = (4.6, keyed([
    (0, STAND), (.7, {'head': V(-6, 0, 14), 'neck': V(0, 0, 0), 'trunk': V(14, 0, 0), 'hips': V(0, -.12, -.05)}), (1.3, {'head': V(20, 0, 4), 'neck': V(20, 0, 0), 'handI': STAND['handI'], 'handD': STAND['handD'], 'hipr': V(6, 0, 0), 'footI': STAND['footI'], 'footD': STAND['footD'], 'aimI': NO, 'aimD': NO, 'hips': V(0, -.12, -.05)}),
    (2.4, {'hips': V(0, -.86, -.34), 'hipr': V(26, 0, 0), 'trunk': V(56, 0, 0), 'handI': V(.44, .22, -.10), 'handD': V(-.44, .22, -.14), 'elbowI': V(1, .2, -.6), 'elbowD': V(-1, .2, -.6), 'footI': V(.22, 0, .30), 'footD': V(-.20, 0, .22), 'kneeI': V(.4, .6, .8), 'kneeD': V(-.4, .6, .8), 'aimI': FLAT['I'], 'aimD': FLAT['D']}),
    (3.1, {'hips': V(0, -1.43, -.34), 'hipr': V(4, 0, 0), 'trunk': V(48, 0, 0), 'handI': V(.44, .06, -.20), 'handD': V(-.44, .06, -.24), 'footI': SIT['footI'], 'footD': SIT['footD']}), (3.4, {'handI': V(.46, .30, .20), 'handD': V(-.46, .28, .18), 'aimI': NO, 'aimD': NO}), (4.2, {**SIT, 'head': V(26, 0, 0)}), (4.6, SIT),
], 4.6))


def sentado(t):
    a = W * t / 6; p = zero(); p.update({k: np.copy(v) for k, v in SIT.items()}); b = math.sin(a); return add(p, trunk=V(2 * b, 0, 1.5 * math.sin(a + 1)), head=V(2.5 * math.sin(a - .6), 0, 3 * math.sin(a + .4)), clavI=V(0, 0, 2 * b), clavD=V(0, 0, -2 * b))


CLIPS = {'Quieto': (8., quieto, True), 'Hablar': (6., hablar, True), 'Andar': (ANDAR['T'], andar, True), 'Tantear': (TANTEAR['T'], tantear, True), 'Escuchar': (6., escuchar, True), 'Correr': (CORRER['T'], correr, True), 'Senalar': (*senalar, False), 'Coger': (*coger, False), 'Lanzar': (*lanzar, False), 'Zarpazo': (*m.zarpazo, False), 'Encajar': (*encajar, False), 'Alzarse': (*alzarse, False), 'Sentarse': (*sentarse, False), 'Sentado': (6., sentado, True)}


def tails(L, R, t, dur, loop, was):
    """They hang, whatever it does, and its legs push them."""
    C = R['Cadera']; w = W * t / dur * max(1, round(dur / 2.4)) if loop else W * t / 2.4
    for i, (k, legs) in enumerate((('I', ('_I',)), ('D', ('_D',)), ('A', ('_I', '_D')))):
        back = max(math.atan2(-(R['Muslo' + g] @ V(0, -1, 0))[2], max(.15, -(R['Muslo' + g] @ V(0, -1, 0))[1])) for g in legs); d = C.T @ V(0, -1, 0); hang = math.atan2(-d[2], -d[1]); a = max(-.15, back * .9, -.05) + .06; want = hang + a if d[1] < 0 else .4
        want = np.clip(want, -.3, 1.5) + .05 * math.sin(w + i * 2); now = was.get(k, want); now = want if loop else now + (want - now) * .35; was[k] = now; L[f'Faldon_{k}1'] = rot(X_ * now) @ rot(V(0, 0, 1) * .05 * math.sin(w * 1 + i)); L[f'Faldon_{k}2'] = rot(X_ * (.10 * math.sin(w + i * 2 - 1) - .35 * max(0, a - .06)))


if __name__ == '__main__':
    import bpy
    from mathutils import Matrix
    src, out, glb = sys.argv[1:4]; only = sys.argv[4:]; bpy.ops.wm.open_mainfile(filepath=src); rig = bpy.data.objects['Tres']; arm = rig.data; A = np.array([[1., 0, 0], [0, 0, -1], [0, 1, 0]])
    bones = {b.name: (b.parent.name if b.parent else None, A.T @ np.array(b.head_local), A.T @ np.array(b.tail_local)) for b in arm.bones}; rest = {b.name: np.array(b.matrix_local.to_3x3()) for b in arm.bones}; order = [b.name for b in arm.bones]; plain = {**bones, 'Mandibula': ('Cabeza', *bones['Mandibula'][1:])}
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
    still = [b for b in order if b.startswith(('Cabeza_', 'Ojo_'))]     # the game's to move
    for name, (dur, f, loop) in CLIPS.items():
        if only and name not in only: continue
        n = int(round(dur * FPS)); act = bpy.data.actions.new(name); act.use_fake_user = True; rig.animation_data_create(); rig.animation_data.action = act; Q, LOC, was = {b: [] for b in order}, [], {}
        for i in range(n + 1):
            t = (i % n if loop else i) / FPS; p = f(t); R, O, L = m.solve(p, plain); tails(L, R, t, dur, loop, was)
            for b in order: B = rest[b]; M = B.T @ (A @ L.get(b, np.eye(3)) @ A.T) @ B; Q[b].append(Matrix(M.tolist()).to_quaternion())
            LOC.append(rest['Cadera'].T @ (A @ p['hips']))
        def curve(b, path, vals):
            for c in range(len(vals[0])): fc = act.fcurve_ensure_for_datablock(rig, f'pose.bones["{b}"].{path}', index=c, group_name=b); fc.keyframe_points.add(len(vals)); fc.keyframe_points.foreach_set('co', np.c_[np.arange(len(vals)), [v[c] for v in vals]].ravel()); fc.keyframe_points.foreach_set('interpolation', [1] * len(vals)); fc.update()
        for b in order:
            if b in still or b == 'Agarre': continue
            l = Q[b]
            for i in range(1, len(l)):
                if l[i].dot(l[i - 1]) < 0: l[i].negate()
            curve(b, 'rotation_quaternion', l)
        curve('Cadera', 'location', LOC)
    rig.animation_data.action = bpy.data.actions[only[0] if only else 'Quieto']; bpy.context.scene.render.fps = FPS; bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_animation_mode='ACTIONS', export_yup=True, export_force_sampling=False, export_optimize_animation_size=True, export_image_format='AUTO'); print('exported')
