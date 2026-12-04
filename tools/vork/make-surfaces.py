"""Prepare the exhibit's repeating color, roughness and tangent-space normal maps."""
from hashlib import md5
from io import BytesIO
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image

out = Path(__file__).resolve().parents[2] / 'artificial-voice/media/materials'
out.mkdir(parents=True, exist_ok=True)
size = 512
rng = np.random.default_rng(1780)
y, x = np.mgrid[0:size, 0:size] / size


def noise(nx, ny):
    """Interpolate a wrapped grid so the value and slope match at the seam."""
    grid = rng.uniform(-1, 1, (ny, nx))
    u, v = x * nx, y * ny
    i, j = u.astype(int), v.astype(int)
    u, v = u - i, v - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    return ((1-u)*(1-v)*grid[j,i] + u*(1-v)*grid[j,(i+1)%nx]
            + (1-u)*v*grid[(j+1)%ny,i] + u*v*grid[(j+1)%ny,(i+1)%nx])


def blend(a, b, t):
    a, b = np.array(a), np.array(b)
    return a + (b-a) * np.clip(t, 0, 1)[..., None]


def save_map(name, pixels, quality=87):
    Image.fromarray(np.uint8(np.clip(pixels, 0, 255))).save(out / f'{name}.webp', quality=quality, method=6)


def save_normal(name, height, strength):
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.stack((-dx, dy, np.ones_like(dx)), axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    save_map(name+'-normal', 127.5 + n*127.5, 88)


def scan(name, asset, channels):
    for role, component, digest in channels:
        url = f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/{asset}/{asset}_{component}_1k.jpg'
        data = subprocess.check_output(['curl', '-fsSL', url])
        if md5(data).hexdigest() != digest:
            raise ValueError(f'Source texture changed: {url}')
        im = Image.open(BytesIO(data)).convert('RGB').resize((768,768), Image.Resampling.LANCZOS)
        pixels = np.array(im, dtype=float)
        if role == '' and name == 'walnut':
            # A warm finish while retaining the photographed pores and figure.
            grain = pixels.mean(axis=2) / np.median(pixels.mean(axis=2))
            pixels = np.array([128,81,49]) * grain[...,None]**1.10
        if role == '' and name == 'leather':
            pixels *= 1.12
        if role == '-rough':
            pixels = pixels[:,:,0]
        save_map(name+role, pixels, 88)


scan('walnut','natural_walnut_veneer',[
    ('','diff','b9dd8a10990c388322b2b2ca15824b8a'),
    ('-normal','nor_gl','985fe886f38aeb2fa3580a5c0294f81a'),
    ('-rough','rough','d88bc3c533ed61d6737ad75454c9b61f'),
])
scan('leather','brown_leather',[
    ('','albedo','080b3bf1372766ff2c7ff121ed07b5e8'),
    ('-normal','nor_gl','b63ae0121a415c23d74eed0b07fc6065'),
    ('-rough','rough','0f3a0148c8d2d25fbeca67e64e79bca0'),
])
fine = rng.normal(0, 1, (size, size))
alloy = .22*noise(5,6) + .31*noise(13,15) + .29*noise(32,29) + .16*noise(91,88) + .06*fine
patina = np.clip((alloy+.09)*1.80, 0, 1)
bronze = blend([151,116,73], [74,94,73], patina) + (alloy*19 + fine*3)[...,None]
save_map('bronze',bronze)
save_map('bronze-rough',144+patina*88+alloy*14)
save_normal('bronze',alloy+.08*fine,.76)

strata = np.sin(2*np.pi*(y*4 + x + .24*noise(5,4)))
stone = blend([137,100,70],[194,159,117], .55 + .19*strata + .22*noise(10,13))
save_map('quartzite', stone + (fine*6 + noise(85,85)*13)[..., None])
save_normal('quartzite', .3*strata + .45*noise(70,70) + .12*fine, 1.12)
save_normal('polymer', .09*noise(137,133) + .05*fine, .7)
