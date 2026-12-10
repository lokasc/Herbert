"""
Renders Herbert's body (everything but head and face) with Unity itself and
writes public/assets/herbert/body.webp, so the web pose is Unity's pose.

Unity deforms these sprites with bones and poses them with an idle animation,
which cannot be reproduced from the prefab by hand. The project is copied to a
temporary folder first; the real one is never opened or changed.

    python3 -I herbert-web/scripts/herbert-rig/render_unity.py [--keep]

Needs the Unity editor named in ProjectSettings/ProjectVersion.txt (closed or
open), Pillow and numpy, on macOS. Re-run after the prefab, art or idle
animation change, after export.py (which owns the canvas bounds).
"""
import json, os, re, shutil, subprocess, sys, tempfile
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
WEB = os.path.join(REPO, "herbert-web")

rig = json.loads(re.search(r"RIG = (\{.*\}) as const",
                           open(os.path.join(WEB, "lib/game/rig.generated.ts")).read(), re.S).group(1))
version = re.search(r"m_EditorVersion: (\S+)",
                    open(os.path.join(REPO, "ProjectSettings/ProjectVersion.txt")).read()).group(1)
unity = os.environ.get("UNITY", f"/Applications/Unity/Hub/Editor/{version}/Unity.app/Contents/MacOS/Unity")

work = tempfile.mkdtemp(prefix="herbert-pose-")
project, out = os.path.join(work, "project"), os.path.join(work, "out")
os.makedirs(project)
os.makedirs(out)
for d in ("Assets", "Packages", "ProjectSettings", "Library"):
    src = os.path.join(REPO, d)
    if os.path.isdir(src):
        # APFS clone: instant and takes no extra space
        subprocess.run(["cp", "-Rc", src, os.path.join(project, d)], check=True)
os.makedirs(os.path.join(project, "Assets/Editor"), exist_ok=True)
shutil.copy(os.path.join(HERE, "PoseShot.cs"), os.path.join(project, "Assets/Editor/PoseShot.cs"))

b = rig["bounds"]
env = dict(os.environ, OUT=out, W=str(rig["aspect"][0]), H=str(rig["aspect"][1]),
           X0=str(b["x0"]), X1=str(b["x1"]), Y0=str(b["y0"]), Y1=str(b["y1"]))
log = os.path.join(work, "unity.log")
r = subprocess.run([unity, "-batchmode", "-projectPath", project,
                    "-executeMethod", "PoseShot.Run", "-logFile", log], env=env, timeout=900)
if r.returncode or not os.path.exists(os.path.join(out, "head_white.png")):
    sys.exit(f"Unity failed (exit {r.returncode}); see {log}")


def linear(path):
    s = np.asarray(Image.open(path).convert("RGB"), dtype=np.float64) / 255
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)


def layer(name):
    """Transparency and colour from the same picture drawn on black and on white."""
    k, w = linear(os.path.join(out, f"{name}_black.png")), linear(os.path.join(out, f"{name}_white.png"))
    a = np.clip(1 - (w - k).mean(axis=2), 0, 1)
    a[a < 0.004] = 0
    c = np.clip(k / np.maximum(a, 1e-6)[..., None], 0, 1)
    c[a == 0] = 0
    s = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
    return Image.fromarray((np.dstack([s, a]) * 255).round().astype(np.uint8), "RGBA")


layer("body").save(os.path.join(WEB, "public/assets/herbert/body.webp"), quality=84, method=6)
layer("head").save(os.path.join(out, "head.png"))  # only for checking the head's placement
print("wrote public/assets/herbert/body.webp")
if "--keep" in sys.argv:
    print("kept", work)
else:
    shutil.rmtree(work)
