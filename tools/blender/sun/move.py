"""How it moves. Everything is worked out here, bone by bone, and written into the .blend as actions.
python3 move.py body.blend out.blend out.glb"""
import sys, math, numpy as np
from scipy.interpolate import PchipInterpolator
import shape as s
from shape import V, unit, lerp

FPS = 30
X_, Y_, Z_ = np.eye(3)


def rot(v):
    """Rotation by a vector: its length is the angle."""
    v = np.asarray(v, float); a = np.linalg.norm(v)
    if a < 1e-9: return np.eye(3)
    x, y, z = v / a; K = np.array([[0, -z, y], [z, 0, -x], [-y, x, 0]]); return np.eye(3) + math.sin(a) * K + (1 - math.cos(a)) * K @ K




def log_(R):
    c = np.clip((np.trace(R) - 1) / 2, -1, 1); a = math.acos(c); w = V(R[2, 1] - R[1, 2], R[0, 2] - R[2, 0], R[1, 0] - R[0, 1])
    if a < 1e-5: return w / 2
    if math.pi - a < 1e-3: q = np.sqrt(np.clip((np.diag(R) + 1) / 2, 0, 1)); i = int(np.argmax(q)); return a * unit(R[:, i] + np.eye(3)[i])
    return w * a / (2 * math.sin(a))


D = math.pi / 180
FLAT = {'I': V(.25, -.05, 1, 0, -1, 0), 'D': V(-.25, -.05, 1, 0, -1, 0)}; NO = np.zeros(6)
eul = lambda e: rot(Y_ * e[1] * D) @ rot(X_ * e[0] * D) @ rot(Z_ * e[2] * D)   # nods, turns to its left, tilts to its right; degrees
MIR = np.diag([-1., 1, 1])


def basis(u, n): u = unit(u); n = unit(n - u * (n @ u)); return np.stack([u, n, np.cross(u, n)], 1)


# ---------------------------------------------------------------- from a pose to bones
def zero():
    p = dict(hips=V(0, 0, 0), hipr=V(0, 0, 0), trunk=V(0, 0, 0), neck=V(0, 0, 0), head=V(0, 0, 0), jaw=0., stir=1., grip=0., torn=0.)
    for k, m in (('I', 1), ('D', -1)):
        p[f'foot{k}'] = V(.17 * m, 0, 0); p[f'footr{k}'] = V(0, 6 * m, 0); p[f'toe{k}'] = 0.; p[f'knee{k}'] = V(.10 * m, 0, 1); p[f'clav{k}'] = V(0, 0, 0)
        p[f'hand{k}'] = V(.62 * m, .86, .10); p[f'elbow{k}'] = V(.45 * m, .0, -1); p[f'wrist{k}'] = V(0, 0, 0); p[f'curl{k}'] = V(18, 18, 18, 18, 10); p[f'spread{k}'] = 0.; p[f'poke{k}'] = np.zeros(4); p[f'aim{k}'] = np.zeros(6)   # where its fingers point and its palm looks, in the world; nothing: it hangs from the wrist
    return p


def solve(p, bones):
    """Bones for a pose, and nothing of its hands or feet under the ground."""
    p = {k: np.copy(v) if np.ndim(v) else v for k, v in p.items()}
    for _ in range(6):
        R, O, L = joints(p, bones); low = 0
        for k in 'ID':
            y = min((O[f'{n}{j}_{k}'] + R[f'{n}{j}_{k}'] @ (bones[f'{n}{j}_{k}'][2] - bones[f'{n}{j}_{k}'][1]))[1] - (.012 if j < 3 else .004) for n in s.FINGERS for j in (1, 2, 3)); y = min(y, O[f'Mano_{k}'][1] - .026)
            if y < 0: p[f'hand{k}'][1] -= y; low = min(low, y)
            b = bones[f'Dedos_{k}']; y = min((O[f'Dedos_{k}'] + R[f'Dedos_{k}'] @ (b[2] + V(0, 0, .02) - b[1]))[1] - .012, O[f'Dedos_{k}'][1] - .024, (O[f'Pie_{k}'] + R[f'Pie_{k}'] @ V(0, -.075, -.05))[1] - .004)
            if y < 0: p[f'foot{k}'][1] -= y; low = min(low, y)
        if low > -.001: break
    return R, O, L


def joints(p, bones):
    """World rotation and place of every bone."""
    head = {n: b[1] for n, b in bones.items()}; R, O, L = {}, {}, {}
    def put(n, local=None, world=None):
        par = bones[n][0]
        if par is None: O[n] = head[n] + p['hips']; base = np.eye(3)
        else: O[n] = O[par] + R[par] @ (head[n] - head[par]); base = R[par]
        R[n] = base @ local if world is None else world; L[n] = base.T @ R[n]
    put('Cadera', eul(p['hipr']))
    for n in ('Columna1', 'Columna2', 'Pecho'): put(n, eul(p['trunk'] / 3))
    for n in ('Cuello1', 'Cuello2', 'Cuello3'): put(n, eul(p['neck'] / 3))
    want = eul(p['head']); half = R['Cuello3'].T @ want; put('Cabeza', half); put('Mandibula', rot(X_ * p['jaw'] * D))
    for S, m in (('_I', 1), ('_D', -1)):
        k = S[1]; M = np.eye(3) if m > 0 else MIR; put('Clavicula' + S, eul(p['clav' + k]))
        def two(a, b, end, target, pole, rest_pole):
            put(a, np.eye(3)); o = O[a]; l1, l2 = np.linalg.norm(head[b] - head[a]), np.linalg.norm(end - head[b]); d = target - o; r = np.clip(np.linalg.norm(d), abs(l1 - l2) + .02, (l1 + l2) * .9985); d = unit(d); n = np.cross(d, unit(pole)); n = unit(n)
            c = np.clip((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1); side = np.cross(n, d); u1 = d * c + side * math.sqrt(1 - c * c); mid = o + u1 * l1; u2 = unit(o + d * r - mid)
            rd = unit(end - head[a]); rn = np.cross(rd, rest_pole); F1, F2 = basis(head[b] - head[a], rn), basis(end - head[b], rn); put(a, world=basis(u1, n) @ F1.T); put(b, world=basis(u2, n) @ F2.T); return r
        leg = two('Muslo' + S, 'Pierna' + S, M @ s.ANKLE, p['foot' + k] + V(0, s.ANKLE[1], 0), p['knee' + k], Z_)
        put('Pie' + S, world=eul(p['footr' + k])); put('Dedos' + S, rot(-X_ * p['toe' + k] * D))
        two('Brazo' + S, 'Antebrazo' + S, M @ s.WRIST, p['hand' + k], p['elbow' + k], -Z_)
        ax, out = M @ s.arm, M @ s.across; flex = unit(np.cross(ax, -out)) ; fl, sd, tw = p['wrist' + k] * D
        FA = R['Antebrazo' + S]; free = rot(ax * m * tw * .5) @ rot(ax * m * tw * .5) @ rot(flex * fl) @ rot(out * m * sd); aim = p['aim' + k]; w = min(1, np.linalg.norm(aim[:3])); turn = m * tw * .5
        if w > .01:
            H = FA.T @ basis(aim[:3], aim[3:]) @ basis(ax, -out).T; free = free @ rot(w * log_(free.T @ H)); q_ = free @ -out; q_ = q_ - ax * (q_ @ ax); turn = .5 * math.atan2(np.cross(-out, q_) @ ax, -out @ q_)
        put('Giro' + S, rot(ax * turn)); put('Mano' + S, rot(ax * turn).T @ free)
        for i, n in enumerate(('Indice', 'Medio', 'Anular', 'Menique', 'Pulgar')):
            c = p['curl' + k][i] * D; sp = p['spread' + k] * D * [1, .3, -.4, -1.1, 1.6][i] * -m; axis = flex if n != 'Pulgar' else unit(flex * .6 - Z_ * .0 + ax * m * .55)
            put(n + '1' + S, rot(out * sp) @ rot(axis * c * .85)); put(n + '2' + S, rot(axis * c * 1.15)); put(n + '3' + S, rot(axis * c * .8))
    put('Agarre', np.eye(3)); return R, O, L


# ---------------------------------------------------------------- clips
def keyed(keys, dur):
    """keys: [(time, {what: value})]; whatever a key does not mention goes on by."""
    base = zero(); tracks = {}
    for t, k in keys:
        for n, v in k.items(): tracks.setdefault(n, []).append((t, np.asarray(v, float)))
    f = {}
    for n, l in tracks.items():
        if l[0][0] > 0: l.insert(0, (0, np.asarray(base[n], float)))
        t = [a for a, _ in l]; v = np.array([b for _, b in l])
        f[n] = (lambda q, v=v: v[0]) if len(l) == 1 else (lambda q, g=PchipInterpolator(t, v), a=t[0], b=t[-1]: g(min(max(q, a), b)))
    def at(t):
        p = zero()
        for n, g in f.items(): p[n] = g(t) if np.ndim(base[n]) else float(g(t))
        return p
    return at


# how it stands when nothing happens: all of its height, its back straight, its arms down by its sides, its face a little bent to whoever it is
STAND = dict(hips=V(0, -.05, -.01), hipr=V(2, 0, 0), trunk=V(3, 0, 0), neck=V(2, 0, 0), head=V(9, 0, 10), footI=V(.19, 0, .06), footD=V(-.17, 0, -.08), handI=V(.47, .80, .12), handD=V(-.46, .77, .06), elbowI=V(.8, 0, -1), elbowD=V(-.8, 0, -1), wristI=V(6, 0, -30), wristD=V(6, 0, -30), curlI=V(16, 20, 24, 30, 12), curlD=V(22, 18, 20, 26, 14))
W = 2 * math.pi


def add(p, **k):
    for n, v in k.items(): p[n] = p[n] + (np.asarray(v, float) if np.ndim(p[n]) else v)
    return p


def stand(): p = zero(); p.update({k: v.copy() for k, v in STAND.items()}); return p


def reposo(t):
    T = 8.; a = W * t / T; p = stand(); b = math.sin(2 * a); c = math.sin(a)
    # it breathes high in its chest, and its weight goes from one leg to the other
    add(p, hips=V(.035 * c, -.006 * (1 + b), .012 * math.cos(a)), hipr=V(0, 2 * c, 1.6 * c), trunk=V(1.6 * b, -7 * c, -3 * c), clavI=V(0, 0, 3.5 * b), clavD=V(0, 0, -3.5 * b), neck=V(-1.5 * b, 0, 0))
    # its head goes over slowly to the other side, and comes back all at once
    q = (t / T) % 1; g = s_(.18, .62, q) - s_(.80, .835, q); p['head'] = V(9 + 1.5 * b, 5 * math.sin(a + 1) - 4 * g, 12 - 30 * g)
    add(p, handI=V(.03 * c, .012 * b, .03 * math.sin(a - .7)), handD=V(.03 * c, .012 * b, .03 * math.sin(a - 1.2)))
    # and now and then it looks at one of its hands, and tries the fingers
    u = s_(.40, .50, q) - s_(.70, .79, q); p['handD'] = lerp(p['handD'], V(-.38, 1.72, .70), u); p['elbowD'] = lerp(p['elbowD'], V(-1, -.4, -.4), u); p['aimD'] = u * np.r_[V(.25, 1, .1), V(0, -.1, -1)]; p['head'] = p['head'] + u * V(10, -16, 0); p['curlD'] = p['curlD'] + u * V(*[22 * math.sin(W * t * 1.25 - .9 * i) for i in range(4)], 0)
    for k, ph in (('I', 0), ('D', 2.1)): p['curl' + k] = p['curl' + k] + V(*[10 * math.sin(2 * a + ph - .7 * i) for i in range(4)], 4 * math.sin(2 * a + ph))
    return p


def s_(a, b, v): q = min(1, max(0, (v - a) / (b - a))); return q * q * (3 - 2 * q)


def pace(ph, stance, stride, lift, floor=0.):
    """A foot over one stride of phase 0..1: (forwards, height, how far through its flight or -1). It is on the ground for the first part and goes back at an even speed."""
    ph %= 1
    if ph < stance: return stride * stance * (.5 - ph / stance), floor, -1
    u = (ph - stance) / (1 - stance); v = stance * stride; d = (1 - stance) * stride   # leaves and arrives at the speed of the ground
    h00, h10, h01, h11 = 2 * u**3 - 3 * u**2 + 1, u**3 - 2 * u**2 + u, -2 * u**3 + 3 * u**2, u**3 - u**2
    return h00 * -v / 2 + h01 * v / 2 - (h10 + h11) * d, floor + lift * math.sin(math.pi * u) ** 1.3, u


ANDAR, CORRER = dict(T=2.0, v=1.25), dict(T=.80, v=5.6)


def andar(t, T=ANDAR['T'], lean=3., low=0., twist=13., bob=1., arms=None):
    """Upright, with long steps, and its arms swinging from the shoulder. `arms`: what those do instead."""
    v = ANDAR['v']; f = t / T; a = W * f; p = stand(); L = v * T
    p['hips'] = V(-.055 * math.cos(a - .55), -.115 - low + .036 * bob * math.cos(2 * a - .9), .01); p['hipr'] = V(2 + .4 * lean + 2 * math.cos(2 * a), -10 * math.cos(a), -3.5 * math.sin(a)); p['trunk'] = V(lean + 2 * math.cos(2 * a - 1), twist * math.cos(a - .25), 4 * math.sin(a - .3)); p['neck'] = V(0, -.25 * twist * math.cos(a), 0); p['head'] = V(9 + 1.5 * math.cos(2 * a - 1.6), 0, 8 + 4 * math.sin(a - .8))
    for k, m, o in (('I', 1, 0), ('D', -1, .5)):
        z, y, u = pace(f + o, .62, L, .20); ph = (f + o) % 1; p['foot' + k] = V(.135 * m, y, z); st = ph / .62
        if u < 0: pitch = -17 * (1 - s_(0, .13, st)) + 38 * s_(.68, 1, st) ** 1.4
        else: pitch = lerp(38, -17, s_(0, .85, u)) + 14 * math.sin(math.pi * min(1, u * 2.2)) * (u < .4545)
        toe = 30 * s_(.68, 1, st) if u < 0 else 30 * (1 - s_(0, .3, u)); p['footr' + k] = V(pitch, 7 * m, 0); p['toe' + k] = toe
        # the heel stays over the toes it turns on, or the toes over the heel
        if pitch > 0: r = pitch * D; q = s.BALL - s.ANKLE; p['foot' + k] += V(0, 0, q[2]) - V(0, q[1] * math.cos(r) - q[2] * math.sin(r) - q[1], q[1] * math.sin(r) + q[2] * math.cos(r))
        elif u < 0 or u > .8: r = pitch * D; p['foot' + k][1] += .075 * math.sin(-r) * .55
        c = math.cos(a + W * o - .35); p['hand' + k] = V((.40 + .03 * math.sin(a)) * m, .72 + .13 * c * c, .10 - .50 * c); p['wrist' + k] = V(10 + 16 * math.sin(a + W * o - .9), 0, -35); p['curl' + k] = V(*[18 + 5 * i + 9 * math.sin(a + W * o - 1.2 - .3 * i) for i in range(4)], 12); p['elbow' + k] = V(.55 * m, 0, -1); p['clav' + k] = V(0, -6 * c * m, 0)
    if arms: arms(p, a)
    return p


def correr(t):
    """On all fours: its arms are long enough."""
    T, v = CORRER['T'], CORRER['v']; f = t / T; a = W * f; p = zero(); L = v * T
    p['hips'] = V(0, -.62 + .10 * math.sin(a + .6), -.42); fold = math.sin(a - .5)
    p['hipr'] = V(52 + 13 * fold, 0, 2 * math.sin(a)); p['trunk'] = V(26 - 24 * fold, 0, 3 * math.sin(a)); p['neck'] = V(-42 + 6 * fold, 0, 0); p['head'] = V(4 + 5 * math.sin(a - 1.1), 0, 10 + 4 * math.sin(a)); p['jaw'] = 9 + 4 * math.sin(a); p['stir'] = 1.8
    for k, m, o in (('I', 1, .02), ('D', -1, .14)):     # behind
        z, y, u = pace(f + o, .30, L, .30); p['foot' + k] = V(.20 * m, y + .02, np.clip(z * .56, -.95, .95) * 1. - .34); st = ((f + o) % 1) / .30; pitch = 14 + 42 * s_(.35, 1, st) if u < 0 else lerp(56, 14, s_(.1, .9, u)) + 22 * math.sin(math.pi * u); p['footr' + k] = V(pitch, 6 * m, 0); p['toe' + k] = min(30, max(0, pitch - 4)) if u < 0 else 12
        q = s.BALL - s.ANKLE; r = pitch * D; p['foot' + k] -= V(0, q[1] * math.cos(r) - q[2] * math.sin(r) - q[1], 0) if u < 0 or u > .9 or u < .1 else V(0, -.10, 0) * math.sin(math.pi * u) ** .5 + V(0, (q[1] * math.cos(r) - q[2] * math.sin(r) - q[1]), 0) * (1 - math.sin(math.pi * u)); p['knee' + k] = V(.45 * m, 0, 1)
    for k, m, o in (('I', 1, .50), ('D', -1, .62)):     # in front
        z, y, u = pace(f + o, .30, L, .34); p['hand' + k] = V(.36 * m, .05 + y, np.clip(z * .56, -1., 1.) + 1.02); st = ((f + o) % 1) / .30
        flat = 1 - (0 if u < 0 else math.sin(math.pi * u) ** .7); p['wrist' + k] = V(lerp(48, -28, flat), 0, -60); p['curl' + k] = V(*[lerp(42, -14, flat)] * 4, lerp(30, 0, flat)); p['spread' + k] = 9 * flat; e = lerp(-5, 62, s_(.45, 1, st)) if u < 0 else lerp(62, -18, s_(.35, 1, u)); p['aim' + k] = np.r_[V(.12 * m, -math.sin(e * D), math.cos(e * D)), V(0, -math.cos(e * D), -math.sin(e * D))]; p['elbow' + k] = V(.8 * m, .35, -.8); p['clav' + k] = V(0, (-8 if m > 0 else 8) * math.cos(a + W * o), 0)
    return p


GRIP = V(80, 82, 80, 76, 50)
BARK = V(.10, .25, 1, -1, .0, -.1); HOLD = V(.55, 2.12, .52)
asomarse = (5.6, keyed([
    (0, {**STAND, 'hips': V(-.30, -.10, 0), 'hipr': V(4, 0, 0), 'head': V(0, 0, 0), 'neck': V(0, 0, 0), 'trunk': V(10, 0, 0), 'handI': V(.42, 1.55, .10), 'elbowI': V(.35, -.6, -1), 'curlI': V(20, 20, 20, 20, 10), 'aimI': NO, 'jaw': 0, 'spreadI': 0}),
    (.7, {'handI': HOLD + V(.07, 0, -.02), 'aimI': BARK, 'curlI': V(0, 0, 0, 2, 0), 'spreadI': 14, 'hips': V(-.30, -.10, 0), 'hipr': V(4, 0, 0), 'head': V(0, 0, 0), 'neck': V(0, 0, 0), 'trunk': V(10, 0, 0)}),
    (1.0, {'handI': HOLD, 'curlI': V(30, 34, 32, 28, 16), 'spreadI': 9}),
    (2.1, {'hips': V(-.02, -.18, .02), 'hipr': V(4, 0, -10), 'trunk': V(10, 4, -36), 'neck': V(0, 0, -22), 'head': V(2, -6, -46), 'handI': HOLD, 'curlI': V(32, 34, 32, 26, 16)}),
    (3.3, {'hips': V(-.01, -.18, .02), 'trunk': V(10, 4, -38), 'neck': V(0, 0, -24), 'head': V(3, -8, -52), 'jaw': 0, 'curlI': V(20, 34, 32, 26, 16)}),
    (3.5, {'curlI': V(33, 20, 32, 26, 16)}), (3.7, {'jaw': 7, 'curlI': V(33, 35, 19, 26, 16)}), (3.9, {'curlI': V(33, 35, 33, 14, 16)}), (4.1, {'curlI': V(33, 35, 33, 28, 16), 'jaw': 7}),
    (4.5, {'jaw': 0, 'hips': V(-.01, -.18, .02), 'hipr': V(4, 0, -10), 'trunk': V(10, 4, -38), 'neck': V(0, 0, -24), 'head': V(3, -8, -52), 'handI': HOLD, 'curlI': V(33, 35, 33, 28, 16)}),
    (4.95, {'hips': V(-.36, -.10, 0), 'hipr': V(4, 0, 0), 'trunk': V(10, 0, 0), 'neck': V(0, 0, 0), 'head': V(0, 0, 0), 'handI': HOLD, 'aimI': BARK, 'curlI': V(30, 32, 30, 26, 14)}), (5.15, {'curlI': V(4, 4, 4, 6, 0), 'handI': HOLD + V(.06, 0, -.04)}), (5.6, {'hips': V(-.30, -.10, 0), 'handI': V(.42, 1.55, .10), 'aimI': NO, 'curlI': V(20, 20, 20, 20, 10), 'spreadI': 0}),
], 5.6))

CROUCH = dict(hips=V(0, -.72, -.22), hipr=V(34, 0, 0), trunk=V(38, 0, 0), neck=V(-14, 0, 0), head=V(12, 0, 0), kneeI=V(.75, 0, 1), kneeD=V(-.75, 0, 1), footI=V(.30, 0, .10), footD=V(-.30, 0, -.16), handD=V(-.48, .06, .86), elbowD=V(-1, .3, -.6), aimD=FLAT['D'], curlD=V(6, 4, 4, 6, 0), spreadD=12, handI=V(.52, .62, .72), elbowI=V(1, .3, -.6), wristI=V(20, 0, -40), curlI=V(24, 28, 30, 34, 14))
buscar = (6.4, keyed([
    (0, STAND), (1.0, CROUCH),
    (1.9, {'trunk': V(40, 24, 0), 'neck': V(-10, 16, 0), 'head': V(16, 46, 16), 'hips': V(.05, -.74, -.20)}), (2.35, {'head': V(12, 50, -14), 'trunk': V(40, 25, 0)}),
    (2.9, {'handI': V(.56, .80, .74), 'aimI': NO}), (3.3, {'handI': V(.50, .06, 1.02), 'aimI': FLAT['I'], 'curlI': V(6, 4, 4, 6, 0), 'spreadI': 12}),
    (3.5, {'trunk': V(46, -20, 0), 'neck': V(-12, -14, 0), 'head': V(20, -40, -12), 'hips': V(-.03, -.76, -.12)}), (4.0, {'head': V(6, -46, 18), 'trunk': V(44, -22, 0)}), (4.55, {'head': V(6, -44, 18), 'jaw': 0, 'trunk': V(44, -22, 0), 'neck': V(-12, -14, 0), 'hips': V(-.03, -.76, -.12)}),
    (4.68, {'head': V(-2, 0, 24), 'jaw': 5, 'trunk': V(40, 0, 0), 'neck': V(-16, 0, 0)}), (5.2, {'head': V(-2, 0, 24), 'handD': V(-.48, .06, .86), 'handI': V(.50, .06, 1.02), 'aimI': FLAT['I'], 'aimD': FLAT['D'], 'curlD': V(6, 4, 4, 6, 0), 'curlI': V(6, 4, 4, 6, 0), 'footI': CROUCH['footI'], 'footD': CROUCH['footD'], 'kneeI': CROUCH['kneeI'], 'kneeD': CROUCH['kneeD'], 'spreadI': 12, 'spreadD': 12, 'hips': V(0, -.74, -.18), 'hipr': V(34, 0, 0), 'elbowI': V(1, .3, -.6), 'elbowD': V(-1, .3, -.6), 'trunk': V(40, 0, 0), 'neck': V(-16, 0, 0)}),
    (6.4, {**STAND, 'kneeI': V(.1, 0, 1), 'kneeD': V(-.1, 0, 1), 'jaw': 0, 'spreadI': 0, 'spreadD': 0, 'aimI': NO, 'aimD': NO}),
], 6.4))

FREE = 1.62   # when it lets go of what it throws
lanzar = (2.8, keyed([
    (0, STAND),
    (.45, {'handD': V(-.66, 2.80, .36), 'elbowD': V(-1, -.4, -.5), 'curlD': V(10, 8, 10, 14, 5), 'wristD': V(-20, 0, 0), 'spreadD': 10, 'head': V(8, 4, 8)}),
    (.70, {'handD': V(-.45, 3.30, .18), 'wristD': V(24, 0, 10), 'head': V(12, 8, -6), 'neck': V(2, 0, -5), 'trunk': V(5, 6, 0)}), (.84, {'curlD': GRIP, 'spreadD': 0, 'handD': V(-.45, 3.30, .18), 'grip': 0, 'torn': 0, 'jaw': 0, 'hips': STAND['hips']}),
    (.98, {'handD': V(-.66, 3.10, .06), 'head': V(4, -14, 26), 'jaw': 16, 'grip': 1, 'torn': 1, 'trunk': V(4, -14, 0), 'footI': STAND['footI'], 'footrI': V(0, 6, 0)}),
    (1.38, {'handD': V(-.74, 2.44, -.62), 'elbowD': V(-1, -.2, -.3), 'wristD': V(-34, 0, 30), 'head': V(-2, 0, 4), 'jaw': 8, 'trunk': V(6, -40, 6), 'hipr': V(2, -22, 0), 'hips': V(-.03, -.14, -.14), 'handI': V(.44, 1.70, .95), 'elbowI': V(1, -.4, 0), 'curlI': V(0, 0, 4, 8, 0), 'spreadI': 14, 'neck': V(2, 6, 0), 'footI': V(.20, .13, .30), 'footrI': V(-14, 6, 0)}),
    (1.52, {'handD': V(-.70, 2.62, .12), 'footI': V(.21, 0, .52), 'footrI': V(0, 6, 0)}),
    (FREE, {'handD': V(-.40, 2.44, 1.10), 'elbowD': V(-1, .2, -.1), 'wristD': V(12, 0, 10), 'curlD': V(44, 44, 44, 44, 20), 'grip': 1, 'trunk': V(34, 24, 0), 'hipr': V(14, 16, 0), 'hips': V(0, -.22, .20), 'jaw': 26, 'head': V(4, 0, 0), 'neck': V(-10, -8, 0)}),
    (FREE + .034, {'grip': 0, 'curlD': V(12, 12, 14, 18, 6)}),
    (1.86, {'handD': V(.10, 1.16, 1.02), 'elbowD': V(-1, .3, -.2), 'wristD': V(34, 0, 0), 'trunk': V(52, 38, 0), 'hipr': V(22, 20, 0), 'hips': V(.02, -.30, .22), 'handI': V(.62, 1.30, -.30), 'elbowI': V(1, 0, -.6), 'spreadI': 0, 'head': V(2, 0, -6), 'footD': STAND['footD'], 'footrD': V(26, -6, 0), 'toeD': 22, 'jaw': 14}),
    (2.15, {'torn': 1, 'jaw': 0, 'footrD': V(20, -6, 0), 'toeD': 16}),
    (2.8, {**STAND, 'torn': 0, 'grip': 0, 'jaw': 0, 'footrD': V(0, -6, 0), 'toeD': 0, 'spreadD': 0, 'footI': STAND['footI']}),
], 2.8))

HIT = .74
zarpazo = (1.9, keyed([
    (0, STAND),
    (.50, {'handI': V(1.02, 2.98, -.52), 'elbowI': V(1, .1, -.7), 'wristI': V(-20, 0, 0), 'aimI': V(.35, 1, .1, -.2, -.1, 1), 'curlI': V(26, 28, 30, 34, 16), 'spreadI': 20, 'trunk': V(8, 40, -8), 'hipr': V(2, 22, 0), 'hips': V(.06, -.12, -.12), 'neck': V(2, -14, 0), 'head': V(6, -4, -12), 'handD': V(-.50, 1.10, .62), 'jaw': 20, 'footD': V(-.18, .12, .10)}),
    (.62, {'handI': V(1.12, 2.92, -.34), 'aimI': V(.35, 1, -.2, -.2, .1, 1), 'jaw': 24, 'footD': V(-.20, 0, .46)}),
    (HIT, {'handI': V(.52, 1.42, 1.44), 'elbowI': V(1, .25, -.4), 'aimI': V(.1, -.1, 1, -.8, -.6, 0), 'curlI': V(24, 24, 26, 28, 18), 'trunk': V(40, -12, 4), 'hipr': V(14, -8, 0), 'hips': V(-.02, -.30, .24), 'jaw': 26, 'head': V(4, 0, 4), 'neck': V(-10, 4, 0)}),
    (.90, {'handI': V(-.62, .98, 1.02), 'elbowI': V(1, .3, -.1), 'aimI': V(-.8, -.5, .5, -.4, -.5, -.8), 'curlI': V(44, 46, 48, 50, 26), 'spreadI': 6, 'trunk': V(48, -40, 6), 'hipr': V(18, -22, 0), 'hips': V(-.05, -.34, .22), 'neck': V(-12, 16, 0), 'head': V(4, 4, 12), 'handD': V(-.66, 1.00, -.30), 'jaw': 18, 'footrI': V(24, 6, 0), 'toeI': 20, 'footI': STAND['footI']}),
    (1.18, {'handI': V(-.56, .92, .92), 'trunk': V(47, -38, 6), 'jaw': 5, 'footrI': V(22, 6, 0), 'toeI': 18, 'footD': V(-.20, 0, .46)}),
    (1.55, {'footD': V(-.19, .07, .16), 'aimI': NO}),
    (1.9, {**STAND, 'aimI': NO, 'jaw': 0, 'footrI': V(0, 6, 0), 'toeI': 0, 'spreadI': 0}),
], 1.9))

rugir = (3.2, keyed([
    (0, STAND),
    (.55, {'hips': V(0, -.34, -.10), 'hipr': V(20, 0, 0), 'trunk': V(52, 0, 0), 'neck': V(6, 0, 0), 'head': V(42, 0, 0), 'handI': V(.30, .86, .50), 'handD': V(-.30, .86, .50), 'curlI': V(52, 54, 56, 58, 30), 'curlD': V(52, 54, 56, 58, 30), 'jaw': 0, 'stir': 1}),
    (.98, {'hips': V(0, -.02, .02), 'hipr': V(-4, 0, 0), 'trunk': V(-10, 0, 0), 'neck': V(-14, 0, 0), 'head': V(-10, 0, 6), 'handI': V(1.34, 1.72, .62), 'handD': V(-1.34, 1.72, .62), 'elbowI': V(.4, -1, -.6), 'elbowD': V(-.4, -1, -.6), 'wristI': V(-34, 0, 20), 'wristD': V(-34, 0, 20), 'curlI': V(6, 4, 6, 10, 0), 'curlD': V(6, 4, 6, 10, 0), 'spreadI': 22, 'spreadD': 22, 'jaw': 34, 'stir': 5}),
    (1.5, {'head': V(-4, 5, -8), 'jaw': 36, 'handI': V(1.30, 1.80, .70), 'handD': V(-1.36, 1.76, .66)}), (1.95, {'head': V(-6, -5, 10), 'jaw': 36, 'trunk': V(-6, 0, 0), 'stir': 5}),
    (2.3, {'jaw': 30, 'head': V(-2, 0, 0), 'hips': V(0, -.04, .02), 'handI': V(1.24, 1.70, .70), 'handD': V(-1.26, 1.70, .70)}),
    (3.2, {**STAND, 'jaw': 0, 'spreadI': 0, 'spreadD': 0, 'stir': 1}),
], 3.2))

encajar = (1.5, keyed([
    (0, STAND),
    (.09, {'head': V(-34, 16, 24), 'neck': V(-18, 6, 6), 'trunk': V(6, 14, 0), 'jaw': 20, 'hips': V(0, -.10, -.14)}),
    (.26, {'head': V(-40, 22, 30), 'neck': V(-22, 8, 8), 'trunk': V(-14, 20, 6), 'hipr': V(-8, 8, 0), 'hips': V(-.04, -.20, -.34), 'handI': V(.86, 1.30, .56), 'handD': V(-.84, 1.40, .50), 'curlI': V(0, 0, 4, 8, 0), 'curlD': V(0, 0, 4, 8, 0), 'spreadI': 16, 'spreadD': 16, 'jaw': 30, 'stir': 5, 'footD': V(-.18, .10, -.26)}),
    (.42, {'footD': V(-.20, 0, -.46), 'hips': V(-.05, -.26, -.36)}),
    (.72, {'head': V(18, 8, -20), 'neck': V(4, 0, 0), 'trunk': V(30, 6, 0), 'hipr': V(10, 4, 0), 'handD': V(-.40, 1.66, .56), 'elbowD': V(-1, -.4, -.4), 'jaw': 6, 'hips': V(-.03, -.24, -.26), 'footD': V(-.20, 0, -.46)}),
    (1.15, {'footD': V(-.18, .06, -.24), 'handD': V(-.44, 1.2, .5)}),
    (1.5, {**STAND, 'jaw': 0, 'stir': 1, 'spreadI': 0, 'spreadD': 0}),
], 1.5))

caer = (4.4, keyed([
    (0, STAND),
    (.18, {'head': V(-34, -12, -20), 'trunk': V(-8, 0, 0), 'jaw': 30, 'stir': 5, 'handI': V(.80, 1.4, .5), 'handD': V(-.80, 1.4, .5), 'hips': V(0, -.12, -.12), 'neck': V(-16, 0, 0)}),
    (.75, {'head': V(-14, 6, 24), 'hips': V(.02, -.42, -.06), 'hipr': V(6, 0, 0), 'trunk': V(14, 0, 0), 'jaw': 20, 'kneeI': V(.30, 0, 1), 'kneeD': V(-.30, 0, 1), 'footrI': V(10, 6, 0), 'footrD': V(10, -6, 0)}),
    # down on its knees
    (1.25, {'hips': V(0, -.900, .16), 'footI': V(.20, .060, -.46), 'footD': V(-.20, .060, -.52), 'footrI': V(82, 0, 0), 'footrD': V(82, 0, 0), 'toeI': 40, 'toeD': 40, 'hipr': V(4, 0, 0), 'trunk': V(26, 0, 0), 'neck': V(8, 0, 0), 'head': V(26, 0, 10), 'handI': V(.60, .72, .40), 'handD': V(-.60, .72, .40), 'curlI': V(30, 32, 34, 36, 16), 'curlD': V(30, 32, 34, 36, 16)}),
    (1.40, {'hips': V(0, -.885, .16), 'trunk': V(20, 0, 0)}), (2.0, {'trunk': V(16, 0, 0), 'head': V(-4, 0, 22), 'neck': V(-4, 0, 0), 'jaw': 10, 'handI': V(.58, .62, .20), 'handD': V(-.58, .62, .20), 'hipr': V(0, 0, 0), 'hips': V(0, -.89, .14), 'stir': 2}),
    # and all of it over to the front
    (2.35, {'aimI': NO, 'aimD': NO, 'hips': V(0, -.90, .18), 'hipr': V(6, 0, 0), 'trunk': V(24, 0, 0), 'head': V(14, 0, 22), 'neck': V(2, 0, 0), 'handI': V(.58, .62, .30), 'handD': V(-.58, .62, .30), 'footI': V(.20, .060, -.46), 'footD': V(-.20, .060, -.52)}),
    (2.85, {'hips': V(0, -1.14, .72), 'hipr': V(50, 0, 0), 'trunk': V(26, 0, 0), 'neck': V(-6, 0, 0), 'head': V(60, 0, 16), 'handI': V(.70, .52, 1.30), 'handD': V(-.74, .52, 1.40), 'elbowI': V(1, .5, -.6), 'elbowD': V(-1, .5, -.6), 'jaw': 18}),
    (3.06, {'hips': V(0, -1.585, .98), 'hipr': V(84, 0, 0), 'trunk': V(4, 0, 0), 'neck': V(-14, 4, 0), 'head': V(84, 22, 0), 'handI': V(.86, .06, 1.95), 'handD': V(-.70, .06, 2.35), 'aimI': V(.45, 0, 1, 0, -1, 0), 'aimD': V(-.2, 0, 1, 0, -1, 0), 'curlI': V(8, 8, 10, 14, 4), 'curlD': V(8, 8, 10, 14, 4), 'spreadI': 10, 'spreadD': 10, 'jaw': 14, 'stir': 1, 'footrI': V(100, 8, 0), 'footrD': V(100, -8, 0), 'toeI': 10, 'toeD': 10, 'footI': V(.24, .03, -.50), 'footD': V(-.24, .03, -.56), 'kneeI': V(.30, -.4, 1), 'kneeD': V(-.30, -.4, 1)}),
    (3.20, {'hips': V(0, -1.560, .98), 'head': V(80, 23, 0), 'jaw': 6}), (3.34, {'hips': V(0, -1.585, .98), 'head': V(84, 22, 0), 'jaw': 8, 'curlD': V(8, 8, 10, 14, 4)}), (3.9, {'curlD': V(26, 24, 20, 20, 10), 'jaw': 4, 'stir': .15}), (4.4, {'curlD': V(14, 14, 14, 16, 6), 'jaw': 4, 'stir': 0}),
], 4.4))

# by itself, on the ground, with its back to whoever comes: its knees up, and its face down between them
SIT = dict(hips=V(0, -1.43, -.30), hipr=V(6, 0, 0), trunk=V(58, 0, 0), neck=V(16, 0, 0), head=V(66, 0, 8), footI=V(.26, .02, .62), footD=V(-.24, .02, .54), footrI=V(0, 10, 0), footrD=V(0, -10, 0), kneeI=V(.35, 1, .5), kneeD=V(-.35, 1, .5), handI=V(.30, .30, .92), handD=V(-.34, .26, .86), elbowI=V(1, .1, 0), elbowD=V(-1, .1, 0), curlI=V(30, 34, 38, 40, 18), curlD=V(34, 36, 38, 42, 18))
FLOOR = dict(handI=V(.62, .05, .10), handD=V(-.66, .05, .02), aimI=FLAT['I'], aimD=FLAT['D'], curlI=V(6, 4, 4, 6, 0), curlD=V(6, 4, 4, 6, 0), spreadI=12, spreadD=12)


def sentado(t):
    T = 6.; a = W * t / T; p = zero(); p.update({k: np.copy(v) for k, v in SIT.items()}); b = math.sin(a)
    # it rocks, hardly at all, and picks at something in front of it
    add(p, trunk=V(2.5 * b, 0, 1.5 * math.sin(a + 1)), head=V(3 * math.sin(a - .6), 0, 3 * math.sin(a + .4)), clavI=V(0, 0, 3 * b), clavD=V(0, 0, -3 * b), handI=V(0, .02 * math.sin(3 * a), .02 * math.sin(2 * a)))
    p['curlI'] = p['curlI'] + V(*[9 * math.sin(3 * a - .8 * i) for i in range(4)], 5 * math.sin(3 * a)); return p


levantarse = (5.8, keyed([
    (0, {**SIT, 'aimI': NO, 'aimD': NO, 'spreadI': 0, 'spreadD': 0, 'stir': 1}),
    # it has heard them: it stops, and its face comes up, and round
    (.5, {'trunk': V(56, 0, 0), 'head': V(60, 0, 0)}), (1.5, {'trunk': V(30, 0, 0), 'neck': V(0, 0, 0), 'head': V(-4, 0, 0), 'handI': SIT['handI'], 'handD': SIT['handD'], 'stir': 1}),
    (2.0, {'head': V(-4, 4, 0), 'trunk': V(28, 2, 0), 'neck': V(0, 0, 0)}), (2.75, {'trunk': V(24, 34, 0), 'neck': V(0, 40, 0), 'head': V(4, 156, 14), 'stir': 1, 'aimI': NO, 'aimD': NO, 'spreadI': 0, 'spreadD': 0, 'curlI': SIT['curlI'], 'curlD': SIT['curlD'], 'handI': SIT['handI'], 'handD': SIT['handD'], 'jaw': 0}),
    (3.35, {'head': V(4, 160, 20), 'trunk': V(24, 40, 0), 'neck': V(0, 40, 0), 'jaw': 6, 'hips': SIT['hips'], 'hipr': SIT['hipr'], 'footI': SIT['footI'], 'footD': SIT['footD'], 'kneeI': SIT['kneeI'], 'kneeD': SIT['kneeD'], 'elbowI': V(1, .4, -.4), 'elbowD': V(-1, .4, -.4), **FLOOR}),
    # and then all of the rest of it, over its own knees
    (4.0, {'hips': V(0, -1.12, .10), 'hipr': V(44, 0, 0), 'trunk': V(40, 6, 0), 'neck': V(-10, 6, 0), 'head': V(16, 20, 8), 'footI': V(.26, 0, .34), 'footD': V(-.24, 0, .24), 'jaw': 2, 'handI': V(.62, .05, .52), 'handD': V(-.62, .05, .46), 'aimI': FLAT['I'], 'aimD': FLAT['D'], 'curlI': V(6, 4, 4, 6, 0), 'curlD': V(6, 4, 4, 6, 0), 'spreadI': 12, 'spreadD': 12, 'kneeI': V(.6, .2, 1), 'kneeD': V(-.6, .2, 1)}),
    (4.9, {'hips': V(0, -.46, .06), 'hipr': V(30, 0, 0), 'trunk': V(48, 0, 0), 'neck': V(-6, 0, 0), 'head': V(20, 0, -6), 'footI': V(.24, 0, .20), 'footD': V(-.20, 0, 0), 'aimI': NO, 'aimD': NO, 'handI': V(.46, .40, .50), 'handD': V(-.46, .36, .40)}),
    (5.8, {**STAND, 'kneeI': V(.1, 0, 1), 'kneeD': V(-.1, 0, 1), 'footrI': V(0, 6, 0), 'footrD': V(0, -6, 0), 'jaw': 0, 'spreadI': 0, 'spreadD': 0, 'aimI': NO, 'aimD': NO, 'stir': 1}),
], 5.8))

# ---------------------------------------------------------------- to begin with, when all it wants is company
UPR = np.r_[0, 1, .05, 0, 0, 1.]   # an open hand held up to somebody
KNEES = dict(handI=V(.37, .86, .56), handD=V(-.37, .86, .56), elbowI=V(.75, -1, -.5), elbowD=V(-.75, -1, -.5), aimI=V(-.15, -.35, 1, 0, -1, -.35), aimD=V(.15, -.35, 1, 0, -1, -.35), curlI=V(24, 26, 28, 30, 12), curlD=V(24, 26, 28, 30, 12), spreadI=6, spreadD=6)
DOWN = dict(hips=V(0, -1.43, -.16), hipr=V(-4, 0, 0), trunk=V(16, 0, 0), neck=V(-6, 0, 0), head=V(0, 0, 9), footI=V(.30, .02, .78), footD=V(-.30, .02, .84), footrI=V(0, 14, 0), footrD=V(0, -14, 0), kneeI=V(.35, 1, .5), kneeD=V(-.35, 1, .5), **KNEES)
GLAD = dict(hips=V(0, -.05, -.02), hipr=V(3, 0, 0), trunk=V(9, 0, 0), neck=V(2, 0, 0), head=V(8, 0, 9), footI=V(.17, 0, .04), footD=V(-.17, 0, -.02), kneeI=V(.1, 0, 1), kneeD=V(-.1, 0, 1), footrI=V(0, 8, 0), footrD=V(0, -8, 0), handI=V(.15, 2.06, .48), handD=V(-.15, 2.02, .49), elbowI=V(1, -.2, -.4), elbowD=V(-1, -.2, -.4), aimI=V(-1, -.25, .25, 0, .3, -1), aimD=V(1, -.25, .25, 0, .3, -1), curlI=V(26, 30, 32, 34, 14), curlD=V(26, 30, 32, 34, 14), spreadI=0, spreadD=0)
HIDE = dict(hips=V(0, -1.43, -.16), hipr=V(-2, 0, 0), trunk=V(40, 0, 0), neck=V(10, 0, 0), head=V(44, 0, 0), handI=V(.20, 1.02, .74), handD=V(-.20, 1.02, .74), elbowI=V(.8, -1, .3), elbowD=V(-.8, -1, .3), aimI=V(-.22, 1, .30, 0, .3, -1), aimD=V(.22, 1, .30, 0, .3, -1), curlI=V(10, 10, 12, 14, 6), curlD=V(10, 10, 12, 14, 6), spreadI=10, spreadD=10)
FEET = {k: DOWN[k] for k in ('footI', 'footD', 'footrI', 'footrD', 'kneeI', 'kneeD')}


def pose(d): p = zero(); p.update({k: np.copy(v) for k, v in d.items()}); return p


def esperar(t):
    """On the ground in front of whoever it is, its hands on its knees, no taller than they are."""
    T = 6.; a = W * t / T; p = pose(DOWN); b = math.sin(2 * a); c = math.sin(a)
    return add(p, trunk=V(1.2 * b, 2 * c, 2.5 * c), head=V(1.5 * math.sin(2 * a - .8), 3 * math.sin(a - .5), 4 * math.sin(a - .4)), clavI=V(0, 0, 2 * b), clavD=V(0, 0, -2 * b))


def contento(t):
    """On its feet, its hands together, from one foot to the other."""
    T = 5.; a = W * t / T; p = pose(GLAD); b = math.sin(2 * a); c = math.sin(a)
    add(p, hips=V(.06 * c, -.012 * (1 + b), 0), hipr=V(0, 5 * c, 2 * c), trunk=V(1.2 * b, 5 * c, -3 * c), head=V(1.5 * b, 0, 7 * math.sin(a - .4)), handI=V(.03 * c, .01 * b, 0), handD=V(.03 * c, .01 * b, 0), clavI=V(0, 0, 2 * b), clavD=V(0, 0, -2 * b))
    for k in 'ID': p['curl' + k] = p['curl' + k] + V(*[8 * math.sin(2 * a - .8 * i) for i in range(4)], 0)
    return p


def llorar(t):
    """Its face in its hands."""
    T = 2.4; a = W * t / T; p = pose({**FEET, **HIDE}); q = abs(math.sin(3 * a)) * (.5 + .5 * math.sin(a))
    return add(p, trunk=V(2.2 * q + 1.5 * math.sin(a), 0, 0), clavI=V(0, 0, 5 * q), clavD=V(0, 0, -5 * q), handI=V(0, .012 * q, 0), handD=V(0, .012 * q, 0), hips=V(0, .008 * q, 0))


wave = lambda x, r: {'handD': V(-.86 + x, 2.02, .42), 'aimD': np.r_[r, 1, .05, 0, 0, 1.]}
saludar = (3.0, keyed([
    (0, DOWN), (.45, {**wave(0, 0), 'elbowD': V(-1, -.8, 0), 'curlD': V(2, 0, 0, 4, 0), 'spreadD': 16, 'head': V(-2, 0, 14), 'trunk': V(10, 0, -4), 'jaw': 0}),
    (.70, wave(-.10, -.35)), (.98, wave(.10, .35)), (1.26, wave(-.10, -.35)), (1.54, wave(.10, .35)), (1.82, wave(-.09, -.3)), (2.1, {**wave(0, 0), 'head': V(-2, 0, 14), 'curlD': V(2, 0, 0, 4, 0), 'spreadD': 16, 'trunk': V(10, 0, -4), 'elbowD': V(-1, -.8, 0)}),
    (3.0, DOWN),
], 3.0))
MID = dict(hips=V(0, -1.05, .10), hipr=V(36, 0, 0), trunk=V(34, 0, 0), neck=V(-12, 0, 0), head=V(10, 0, 4), footI=V(.26, 0, .30), footD=V(-.24, 0, .22), kneeI=V(.5, .3, 1), kneeD=V(-.5, .3, 1), handI=V(.62, .05, .44), handD=V(-.62, .05, .40), aimI=FLAT['I'], aimD=FLAT['D'], curlI=V(6, 4, 4, 6, 0), curlD=V(6, 4, 4, 6, 0), spreadI=12, spreadD=12)
PUSH = dict(hips=V(0, -1.40, -.12), trunk=V(26, 0, 0), handI=V(.60, .05, .16), handD=V(-.60, .05, .12), aimI=FLAT['I'], aimD=FLAT['D'], elbowI=V(1, .3, -.5), elbowD=V(-1, .3, -.5), curlI=V(6, 4, 4, 6, 0), curlD=V(6, 4, 4, 6, 0), spreadI=12, spreadD=12)
RISE = dict(hips=V(0, -.40, .06), hipr=V(26, 0, 0), trunk=V(30, 0, 0), neck=V(-6, 0, 0), head=V(12, 0, 4), footI=V(.20, 0, .10), footD=V(-.20, 0, .06), handI=V(.42, .78, .44), handD=V(-.42, .78, .44), aimI=NO, aimD=NO)
ponerse = (2.8, keyed([(0, DOWN), (.55, PUSH), (1.15, MID), (1.9, RISE), (2.8, GLAD)], 2.8))
sentarse = (2.6, keyed([(0, GLAD), (.75, RISE), (1.4, MID), (2.0, PUSH), (2.6, DOWN)], 2.6))
taparse = (1.6, keyed([(0, DOWN), (.5, {'head': V(16, 0, 0), 'trunk': V(22, 0, 0), 'handI': V(.36, 1.0, .72), 'handD': V(-.36, 1.0, .72)}), (1.6, {**FEET, **HIDE})], 1.6))
# they come down off it slowly, and take their time
destaparse = (4.4, keyed([
    (0, {**FEET, **HIDE, 'jaw': 0, 'stir': 1}), (.9, {'trunk': V(26, 0, 0), 'head': V(6, 0, 0), 'neck': V(2, 0, 0), 'handI': V(.19, 1.24, .66), 'handD': V(-.19, 1.24, .66), 'spreadI': 10, 'spreadD': 10}),
    (1.5, {'trunk': V(24, 0, 0), 'head': V(2, 0, 0), 'handI': V(.20, 1.22, .66), 'handD': V(-.20, 1.22, .66), 'curlI': V(12, 12, 14, 16, 8), 'curlD': V(12, 12, 14, 16, 8), 'spreadI': 22, 'spreadD': 22}),
    (2.7, {'head': V(-6, 0, -12), 'handI': V(.24, .84, .72), 'handD': V(-.24, .84, .72), 'curlI': V(34, 38, 36, 40, 16), 'curlD': V(34, 38, 36, 40, 16), 'jaw': 0}),
    (3.1, {'head': V(-6, 0, -34), 'jaw': 9, 'trunk': V(22, 0, 0), 'stir': 1.6}), (3.7, {'head': V(-6, 0, -36), 'handI': V(.44, .30, .60), 'handD': V(-.44, .30, .60), 'jaw': 9, 'aimI': FLAT['I'], 'aimD': FLAT['D']}),
    (4.4, {**PUSH, 'head': V(4, 0, -20), 'jaw': 0, 'hipr': DOWN['hipr'], 'neck': DOWN['neck'], 'stir': 1}),
], 4.4))
# underhand, as to a child
tirar = (2.6, keyed([
    (0, GLAD), (.40, {'handD': V(-.60, 2.9, .30), 'elbowD': V(-1, -.4, -.4), 'aimD': NO, 'curlD': V(10, 8, 10, 14, 5), 'spreadD': 10}),
    (.66, {'handD': V(-.44, 3.24, .22), 'head': V(8, 4, 2), 'curlD': V(10, 8, 10, 14, 5)}), (.80, {'curlD': GRIP, 'spreadD': 0, 'grip': 0, 'torn': 0, 'handD': V(-.44, 3.24, .22)}),
    (.92, {'handD': V(-.62, 3.02, .28), 'grip': 1, 'torn': 1, 'head': V(8, -4, 12)}), (1.28, {'handD': V(-.50, 1.10, -.42), 'elbowD': V(-.6, 0, -1), 'trunk': V(16, -14, 0), 'hipr': V(6, -10, 0), 'hips': V(0, -.12, -.06), 'footI': V(.18, .10, .24)}),
    (1.42, {'handD': V(-.42, 1.02, -.20), 'footI': V(.18, 0, .38)}), (FREE, {'handD': V(-.26, 1.62, .98), 'curlD': V(40, 40, 40, 40, 20), 'grip': 1, 'trunk': V(16, 12, 0), 'hipr': V(6, 8, 0), 'hips': V(0, -.12, .12), 'head': V(6, 0, 4)}),
    (FREE + .034, {'grip': 0, 'curlD': V(8, 8, 10, 12, 4)}), (1.86, {'handD': V(-.20, 2.14, .92), 'head': V(4, 0, 12), 'spreadD': 12}), (2.1, {'torn': 1, 'footI': V(.18, .05, .2)}),
    (2.6, {**GLAD, 'torn': 0, 'grip': 0}),
], 2.6))
CAUGHT = .42   # when it has it
coger = (2.7, keyed([
    (0, GLAD), (.22, {'handD': V(-.34, 2.16, .84), 'elbowD': V(-1, -.2, -.3), 'aimD': UPR, 'curlD': V(4, 2, 4, 8, 0), 'spreadD': 18, 'trunk': V(12, 6, 0), 'head': V(6, 0, 4), 'handI': V(.40, 1.80, .80), 'elbowI': V(1, -.2, -.3), 'aimI': UPR, 'curlI': V(4, 2, 4, 8, 0), 'spreadI': 18}),
    (CAUGHT - .034, {'grip': 0, 'torn': 1, 'handD': V(-.30, 2.10, .92), 'curlD': V(10, 8, 10, 14, 4)}), (CAUGHT, {'grip': 1, 'curlD': GRIP, 'handD': V(-.30, 2.08, .88)}),
    (.62, {'handD': V(-.24, 1.86, .58), 'hips': V(0, -.16, -.08), 'trunk': V(4, 0, 0), 'head': V(14, 0, 0), 'spreadD': 0}), (.84, {'hips': V(0, .0, 0)}), (1.04, {'hips': V(0, -.12, 0)}), (1.24, {'hips': V(0, .0, 0), 'handD': V(-.20, 1.84, .56), 'aimD': UPR, 'aimI': V(-.4, 1, .1, -.4, 0, -1), 'handI': V(.14, 1.72, .60), 'head': V(18, 0, 16), 'curlI': V(20, 20, 22, 26, 10), 'spreadI': 4}),
    (1.55, {'handD': V(-.24, 1.90, .56), 'aimD': NO, 'head': V(14, 0, 10)}), (2.0, {'handD': V(-.46, 3.20, .24), 'grip': 1, 'torn': 1, 'elbowD': V(-1, -.4, -.4)}), (2.12, {'grip': 0, 'torn': 0, 'curlD': V(14, 14, 16, 20, 6)}),
    (2.7, {**GLAD, 'grip': 0, 'torn': 0}),
], 2.7))
BATS = .36   # when what comes back to it meets its hand
rechazar = (1.1, keyed([
    (0, STAND), (.20, {'handI': V(.98, 2.30, -.10), 'elbowI': V(1, -.2, -.6), 'aimI': V(.4, 1, -.1, -1, .3, .2), 'curlI': V(8, 8, 10, 12, 4), 'spreadI': 16, 'trunk': V(16, 30, 0), 'hipr': V(4, 14, 0), 'head': V(6, 0, -8), 'jaw': 10}),
    (BATS, {'handI': V(.10, 2.00, 1.12), 'aimI': V(-.4, 1, .2, -.4, 0, 1), 'trunk': V(26, -14, 0), 'hipr': V(10, -8, 0), 'hips': V(0, -.18, .14), 'jaw': 22}),
    (.52, {'handI': V(-.62, 1.70, .74), 'aimI': V(-1, .5, .3, -.4, 0, 1), 'trunk': V(30, -30, 0), 'head': V(4, 0, 16), 'jaw': 12}), (.75, {'aimI': NO}), (1.1, {**STAND, 'aimI': NO, 'jaw': 0, 'spreadI': 0}),
], 1.1))

LADO = dict(T=.72, v=1.6)


def lado(t):
    """To its left with its face to whoever it is, and the other way when it is played backwards: one foot out and the other after it, never across. Only the hips and what is under them are used."""
    T, v = LADO['T'], LADO['v']; f = t / T; a = W * f; p = stand(); L = v * T
    p['hips'] = V(.05 * math.cos(a - .4), -.12 + .045 * math.cos(2 * a - .9), 0); p['hipr'] = V(3, 0, -4 * math.sin(a - .3)); p['trunk'] = V(5, 0, 5 * math.sin(a - .6))
    for k, m, o in (('I', 1, 0), ('D', -1, .5)):
        x, y, u = pace(f + o, .56, L, .15); p['foot' + k] = V(.36 * m + x, y, .02 * m); p['footr' + k] = V(12 * math.sin(math.pi * max(0, u)), 12 * m, 0); p['knee' + k] = V(.35 * m, 0, 1); p['toe' + k] = 0.
    return p


CLIPS = {'Lado': (LADO['T'], lado, True), 'Reposo': (8., reposo, True), 'Asomarse': (*asomarse, False), 'Andar': (ANDAR['T'], andar, True), 'Correr': (CORRER['T'], correr, True), 'Buscar': (*buscar, False), 'Rugir': (*rugir, False), 'Lanzar': (*lanzar, False), 'Zarpazo': (*zarpazo, False), 'Encajar': (*encajar, False), 'Caer': (*caer, False), 'Sentado': (6., sentado, True), 'Levantarse': (*levantarse, False), 'Esperar': (6., esperar, True), 'Contento': (5., contento, True), 'Llorar': (2.4, llorar, True), 'Saludar': (*saludar, False), 'Ponerse': (*ponerse, False), 'Sentarse': (*sentarse, False), 'Taparse': (*taparse, False), 'Destaparse': (*destaparse, False), 'Tirar': (*tirar, False), 'Coger': (*coger, False), 'Rechazar': (*rechazar, False)}
TORN = ('Rayo%02d', None)


if __name__ == '__main__':
    import bpy
    from acts import MORE; CLIPS.update(MORE)
    from mathutils import Matrix, Vector
    src, out, glb = sys.argv[1:4]; bpy.ops.wm.open_mainfile(filepath=src); [bpy.data.actions.remove(a) for a in list(bpy.data.actions)]; rig = bpy.data.objects['Sol']; arm = rig.data; A = np.array([[1., 0, 0], [0, 0, -1], [0, 1, 0]])   # game to Blender
    bones = {b.name: (b.parent.name if b.parent else None, A.T @ np.array(b.head_local), A.T @ np.array(b.tail_local)) for b in arm.bones}
    rest = {b.name: np.array(b.matrix_local.to_3x3()) for b in arm.bones}; rays = sorted({n[:-1] for n in bones if n.startswith('Rayo')})
    # the one it tears off is the one nearest to where its hand goes
    near = V(-.40, 3.60, 0); torn = min(rays, key=lambda r: np.linalg.norm(lerp(*bones[r + 'a'][1:], .5) - near)); print('tears', torn, bones[torn + 'a'][1])
    order = [b.name for b in arm.bones]; report = {}
    for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
    only = sys.argv[4].split(',') if len(sys.argv) > 4 else None   # a few of them, to look at
    for name, (dur, f, loop) in CLIPS.items():
        if only and name not in only: continue
        n = int(round(dur * FPS)); act = bpy.data.actions.new(name); act.use_fake_user = True; rig.animation_data_create(); rig.animation_data.action = act; Q, LOC, SC, G = {b: [] for b in order}, [], {torn + 'a': [], 'Agarre': []}, []
        for i in range(n + 1):
            t = (i % n if loop else i) / FPS; p = f(t); R, O, L = solve(p, bones)
            for j, r in enumerate(rays):
                root, tip = bones[r + 'a'][1], bones[r + 'b'][2]; u = unit(tip - root); side = np.cross(Z_, u); w1 = W * t / dur * max(1, round(dur / 2.6)) if loop else W * t / 2.6; st = p['stir']; q = 4.5 * st ** .6
                fast = W * t * 7.3 if not loop else 0; shake = max(0, st - 2) * 2.2
                a1 = q * math.sin(w1 + j * 2.4) + shake * math.sin(fast + j * 1.9); a2 = 1.6 * q * math.sin(w1 + j * 2.4 - .9) + shake * 1.4 * math.sin(fast + j * 1.9 - .8); L[r + 'a'] = rot(side * a1 * D) @ rot(Z_ * .5 * q * math.sin(w1 + j * 1.3) * D); L[r + 'b'] = rot(side * a2 * D)
            for b in order: B = rest[b]; m = B.T @ (A @ L[b] @ A.T) @ B; Q[b].append(Matrix(m.tolist()).to_quaternion())
            LOC.append(rest['Cadera'].T @ (A @ p['hips'])); SC[torn + 'a'].append(max(.001, 1 - p['torn'])); SC['Agarre'].append(1. if p['grip'] > .5 else .001); G.append((R, O, p))
        def curve(b, path, vals):
            pb = rig.pose.bones[b]
            for c in range(len(vals[0])):
                fc = act.fcurve_ensure_for_datablock(rig, f'pose.bones["{b}"].{path}', index=c, group_name=b); fc.keyframe_points.add(len(vals)); fc.keyframe_points.foreach_set('co', np.c_[np.arange(len(vals)), [v[c] for v in vals]].ravel()); fc.keyframe_points.foreach_set('interpolation', [1] * len(vals)); fc.update()
        for b in order:
            l = Q[b]
            for i in range(1, len(l)):
                if l[i].dot(l[i - 1]) < 0: l[i].negate()
            curve(b, 'rotation_quaternion', l)
        curve('Cadera', 'location', LOC)
        for b, v in SC.items(): curve(b, 'scale', [(x, x, x) for x in v])
        report[name] = G
    import pickle; pickle.dump({k: [(r, o) for r, o, _ in g] for k, g in report.items()}, open('/tmp/sol/moves.pkl', 'wb'))
    rig.animation_data.action = bpy.data.actions[only[0] if only else 'Reposo']; bpy.context.scene.render.fps = FPS; bpy.context.scene.frame_start, bpy.context.scene.frame_end = 0, 240
    bpy.ops.wm.save_as_mainfile(filepath=out, compress=True)
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_animation_mode='ACTIONS', export_yup=True, export_force_sampling=False, export_optimize_animation_size=True, export_image_format='AUTO'); print('exported')
