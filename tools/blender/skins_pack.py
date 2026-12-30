"""The pictures of skins.py -> public/textures/lab: one for each stuff, one more with how each of them shines, and the painted day. python skins_pack.py <in dir> <public/textures/lab>"""
import os, sys
import numpy as np
from PIL import Image
# In this order they lie in the array the game makes of them: `LAYERS` in src/rendering/skins.ts
ORDER = ['tile', 'chipped', 'plaster', 'bare', 'concrete', 'terrazzo', 'lino', 'turf', 'path', 'rubber', 'boards', 'enamel', 'cloth', 'leaves', 'sky']
NEUTRAL = {'plaster', 'boards', 'enamel', 'cloth', 'lino'}
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True); lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def put(a, name, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(os.path.join(dst, name), quality=q, method=6)
atlas = np.zeros((2048, 2048))
for i, n in enumerate(ORDER):
    a = lin(np.asarray(Image.open(f'{src}/{n}.png').convert('RGB'), float) / 255)
    # what is dyed is stored about a quarter, so that a colour times four times it is that colour
    if n in NEUTRAL: a *= .25 / np.median(a)
    if n == 'lino': a *= .25 / np.quantile(a, .75)
    print(n, a.reshape(-1, 3).mean(0).round(3)); put(np.sqrt(a), f'{n}.webp', 82)
    g = Image.open(f'{src}/{n}_a.png').convert('L').resize((512, 512), Image.LANCZOS); y, x = divmod(i, 4); atlas[y * 512:y * 512 + 512, x * 512:x * 512 + 512] = np.asarray(g) / 255.
put(atlas, 'shine.webp', 84); m = lin(np.asarray(Image.open(f'{src}/mural.png').convert('RGB'), float) / 255); put(np.sqrt(m), 'day.webp', 84)
