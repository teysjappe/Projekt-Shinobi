import numpy as np, sys
from scipy.spatial.transform import Rotation as R


def read(file):
    h, d = open(file).read().split("Frame Time:")
    a = np.loadtxt(d.splitlines()[2:])
    stack = []
    p = {}
    r = {}
    i = 3
    for line in h.splitlines():
        w = line.split()
        if not w:
            continue
        if w[0] in ("ROOT", "JOINT", "End"):
            name = w[1]
        if w[0] == "{":
            stack.append(name)
        if w[0] == "}":
            stack.pop()
        if w[0] == "OFFSET":
            offset = list(map(float, w[1:]))
        if w[0] == "CHANNELS":
            rot = R.from_euler("ZYX", a[:, i : i + 3], degrees=True)
            i += 3
            if len(stack) == 1:
                p[name] = a[:, :3]
                r[name] = rot
            else:
                par = stack[-2]
                p[name] = p[par] + r[par].apply(offset)
                r[name] = r[par] * rot
    return p


def angles(p):
    def vec(a, b):
        return (p[b] - p[a]).T

    def yaw(d):
        return np.arctan2(-d[2], d[0])

    def pitch(d):
        return np.arctan2(-d[2], -d[1])

    def bend(a, b):
        return np.arccos(
            np.clip(
                (a * b).sum(0) / np.linalg.norm(a, axis=0) / np.linalg.norm(b, axis=0),
                -1,
                1,
            )
        )

    hips = vec("RightUpLeg", "LeftUpLeg")
    shoulders = vec("RightArm", "LeftArm")
    spine = vec("Hips", "Neck")
    out = [
        yaw(hips),
        np.arctan2(hips[1], hips[0]),
        yaw(shoulders),
        pitch(-spine),
        np.arctan2(-spine[0], spine[1]),
    ]
    for s in ["Left", "Right"]:
        thigh = vec(s + "UpLeg", s + "Leg")
        shin = vec(s + "Leg", s + "Foot")
        shoe = vec(s + "Foot", s + "ToeBase")
        arm = vec(s + "Arm", s + "ForeArm")
        fore = vec(s + "ForeArm", s + "Hand")
        hand = vec(s + "Hand", s + "HandIndex1")
        out.extend(
            [
                pitch(thigh),
                pitch(shin) - pitch(thigh),
                np.arctan2(-shoe[1], shoe[2]),
                pitch(arm),
                bend(arm, fore),
                bend(fore, hand),
            ]
        )
    return np.array(out).T


# Zero-based frames after the reference pose. Angles in radians, no translation.
if __name__ == "__main__":
    import json
    from scipy.ndimage import gaussian_filter1d

    clips = {}
    for key, take, start, end in [
        ("walk", "02_01", 130, 264),
        ("jog", "02_03", 48, 138),
        ("run", "09_01", 0, 89),
        ("jump", "02_04", 102, 180),
        ("land", "02_04", 180, 260),
        ("idle", "02_04", 293, 480),
        ("turn", "16_41", 30, 108),
    ]:
        a = angles(read(sys.argv[1] + "/" + take + ".bvh"))[start : end + 1]
        assert np.isfinite(a).all()
        if key == "turn":
            # Retain only the bank and relative shoulder lead through the pivot.
            a = np.column_stack([a[:, 4], a[:, 2] - a[:, 0]])
        else:
            a[:, [0, 2]] -= a[:, [0, 2]].mean(axis=0)
            for j in [5, 11]:
                a[:, j + 2] -= 0.29  # toe drop in the source skeleton
                a[:, j + 5] -= a[:, j + 5].mean()
        a = gaussian_filter1d(a, 2, axis=0)
        if key in ["walk", "jog", "run", "idle"]:
            a -= np.linspace(-0.5, 0.5, len(a))[:, None] * (a[-1] - a[0])
        clips[key] = (
            a[np.linspace(0, len(a) - 1, 33).round().astype(int)].round(4).tolist()
        )
    with open("capture.js", "w") as f:
        f.write(
            "// CMU Graphics Lab. See README and tests/capture.py.\nexport const clips = {\n"
        )
        for key, rows in clips.items():
            f.write(key + ": [\n" + ",\n".join(map(json.dumps, rows)) + "\n],\n")
        f.write("};\n")
