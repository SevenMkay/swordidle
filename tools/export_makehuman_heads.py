"""Bake official MakeHuman CC0 assets for the WebGL sword cultivator."""
from pathlib import Path
import argparse
import base64
import io
import json

import numpy as np
from PIL import Image

PRESETS = {
    "bamboo": (.13, {
        "chin/chin-width-incr": .10, "nose/nose-scale-depth-incr": .29,
        "head/head-scale-horiz-decr": .31, "nose/nose-scale-horiz-decr": .22,
        "eyes/l-eye-eyefold-angle-up": .16, "eyes/r-eye-eyefold-angle-up": .16,
    }),
    "mist": (.37, {
        "head/head-scale-horiz-decr": .41, "chin/chin-width-decr": .31,
        "nose/nose-scale-horiz-decr": .18,
    }),
    "lotus": (1., {
        "chin/chin-width-decr": .22, "nose/nose-scale-depth-decr": .15,
        "eyes/l-eye-eyefold-angle-up": .28, "eyes/r-eye-eyefold-angle-up": .28,
    }),
    "sun": (.0, {
        "head/head-scale-horiz-incr": .23, "chin/chin-width-incr": .32,
        "nose/nose-scale-depth-incr": .18,
    }),
    "ember": (.04, {
        "chin/chin-width-decr": .24, "nose/nose-scale-depth-incr": .31,
        "head/head-scale-horiz-decr": .19,
        "eyes/l-eye-eyefold-angle-up": .38, "eyes/r-eye-eyefold-angle-up": .38,
    }),
}
SCALP_ORIGIN = np.array([0, .226, -.008])
SCALP_COLUMNS = 80
SCALP_ROWS = 30
SCALP_POLAR = 2.27


def read_obj(path, group=None):
    points = []
    uvs = []
    faces = []
    active = None
    for line in path.read_text(encoding="utf-8").splitlines():
        fields = line.split()
        if not fields:
            continue
        kind, *values = fields
        if kind == "v":
            points.append([float(v) for v in values[:3]])
        elif kind == "vt":
            uvs.append([float(v) for v in values[:2]])
        elif kind == "g":
            active = values[0]
        elif kind == "f" and (group is None or group == active):
            faces.append(tuple(tuple(int(v) - 1 for v in f.split("/")[:2]) for f in values))
    return np.array(points), np.array(uvs), faces


def morph(data, base, femininity, details):
    vertices = base.copy()
    sliders = {
        "eyes/l-eye-scale-incr": .46 + .12 * femininity,
        "eyes/r-eye-scale-incr": .46 + .12 * femininity,
        "eyes/l-eye-height2-incr": .29 + .28 * femininity,
        "eyes/r-eye-height2-incr": .29 + .28 * femininity,
        "mouth/mouth-upperlip-volume-decr": .26 * (1 - femininity),
        "mouth/mouth-lowerlip-volume-decr": .30 * (1 - femininity),
        "macrodetails/asian-male-young": 1 - femininity,
        "macrodetails/asian-female-young": femininity,
        **details,
    }
    for target, weight in sliders.items():
        if weight == 0:
            continue
        for line in (data / "targets" / (target + ".target")).read_text(encoding="utf-8").splitlines():
            if not line.strip() or line.startswith("#"):
                continue
            index, *delta = line.split()
            vertices[int(index)] += np.array(delta, dtype=float) * weight
    return vertices


def fit_proxy(path, vertices):
    """Apply the mhclo data format's weighted reference points and scaled offsets."""
    scale = np.ones(3)
    coords = []
    reading = False
    for line in path.read_text(encoding="utf-8").splitlines():
        fields = line.split()
        if not fields or fields[0].startswith("#"):
            continue
        key = fields[0]
        if key in ("x_scale", "y_scale", "z_scale"):
            axis = "xyz".index(key[0])
            a, b, den = fields[1:4]
            scale[axis] = abs(vertices[int(a), axis] - vertices[int(b), axis]) / float(den)
        elif key == "verts":
            reading = True
        elif reading and not key.lstrip("-").isdigit():
            break
        elif reading and len(fields) == 1:
            coords.append(vertices[int(key)])
        elif reading:
            ids = np.array(fields[:3], dtype=int)
            weights = np.array(fields[3:6], dtype=float)
            offset = np.array(fields[6:9], dtype=float)
            coords.append(weights @ vertices[ids] + offset * scale)
    return np.array(coords)


def fit_game(points, crown_y):
    # Keep the existing head pivot, hair shell and hat clearance.
    return (points - [0, crown_y - 2.59, .59]) * [.146, .139, .147] + [0, .003, 0]


def topology(faces):
    keys = {}
    indices = []
    for face in faces:
        ids = [keys.setdefault(ref, len(keys)) for ref in face]
        indices.extend(x for i in range(1, len(ids)-1) for x in (ids[0], ids[i], ids[i+1]))
    assert len(keys) < 65536
    return np.array(list(keys)), np.array(indices).reshape(-1, 3)


def b64(values, dtype):
    return base64.b64encode(np.asarray(values, dtype=dtype).tobytes()).decode("ascii")


def bake_piece(points, refs, triangles):
    # Smooth across UV seams by accumulating normals on the source vertex ids.
    src = refs[:, 0]
    tris = src[triangles]
    v0, v1, v2 = (points[tris[:, i]] for i in range(3))
    cross = np.cross(v1-v0, v2-v0)
    normal = np.zeros_like(points)
    for corner in range(3):
        np.add.at(normal, tris[:, corner], cross)
    norm = np.linalg.norm(normal, axis=1)
    normal /= np.maximum(1e-12, norm)[:, None]
    return {
        "p": b64(np.round(points[src]*50000), "<i2"),
        "n": b64(np.round(normal[src]*127), "i1"),
    }


def scalp_distances(points, refs, triangles):
    """Sample the fitted head surface for the animated hair roots."""
    corners = points[refs[:, 0][triangles]]
    scalp = corners[np.max(corners[:, :, 1], axis=1) >= .11]
    a, b, c = (scalp[:, k] for k in range(3))
    ab, ac = b-a, c-a
    offset = SCALP_ORIGIN-a
    q = np.cross(offset, ab)
    depth_numerator = np.sum(ac*q, axis=1)
    distances = []
    for row in range(SCALP_ROWS+1):
        polar = (row / SCALP_ROWS)*SCALP_POLAR
        for col in range(SCALP_COLUMNS):
            angle = (col / SCALP_COLUMNS)*2*np.pi
            direction = np.array([np.sin(angle)*np.sin(polar), np.cos(polar), np.cos(angle)*np.sin(polar)])
            h = np.cross(direction, ac)
            det = np.sum(ab*h, axis=1)
            inv = np.divide(1, det, out=np.zeros_like(det), where=np.abs(det)>1e-11)
            u = np.sum(offset*h, axis=1)*inv
            v = (q@direction)*inv
            dist = depth_numerator*inv
            valid = (u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(dist>.025)
            if not valid.any():
                raise ValueError(f"Missing scalp surface at polar={polar:.3f}, azimuth={angle:.3f}")
            distances.append(dist[valid].min())
    return b64(np.round(np.array(distances)*50000), "<u2")


def webp(path, uv_bounds=None, alpha=False):
    image = Image.open(path).convert("RGBA" if alpha else "RGB")
    if uv_bounds is not None:
        width, height = image.size
        u0, v0, u1, v1 = uv_bounds
        rect = (int(u0*width), int((1-v1)*height), int(np.ceil(u1*width)), int(np.ceil((1-v0)*height)))
        image = image.crop(rect)
    image.thumbnail((1024, 1024) if not alpha else (512, 512), Image.Resampling.LANCZOS)
    file = io.BytesIO()
    image.save(file, format="WEBP", quality=88, method=6)
    return "data:image/webp;base64," + base64.b64encode(file.getvalue()).decode("ascii")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Pinned MakeHuman source checkout")
    parser.add_argument("system_assets", type=Path, help="Extracted MakeHuman system asset folders")
    parser.add_argument("output", type=Path, help="Generated JavaScript data file")
    args = parser.parse_args()
    data = args.source / "makehuman/data"
    base, uvs, faces = read_obj(data / "3dobjs/base.obj", "body")
    head_faces = [face for face in faces if all(base[idx, 1] >= 5.66 for idx, _ in face)]
    # Neither body geometry nor MakeHuman's joint/proxy helper groups ship in the game.
    assert 3000 < len(head_faces) < 5800
    pieces = {"head": (uvs, head_faces, None)}
    proxies = {
        "eyes": data / "eyes/high-poly/high-poly",
        "brows": args.system_assets / "eyebrows/eyebrow001/eyebrow001",
        "lashes": args.system_assets / "eyelashes/eyelashes01/eyelashes01",
    }
    for name, path in proxies.items():
        _, uv, faces = read_obj(path.with_suffix(".obj"))
        pieces[name] = uv, faces, path.with_suffix(".mhclo")

    layouts = {}
    data_pack = {"topology": {}, "meshes": {}, "textures": {},
                 "scalp": {"cols": SCALP_COLUMNS, "rows": SCALP_ROWS, "polar": SCALP_POLAR,
                           "origin": SCALP_ORIGIN.tolist(), "sizes": {}}}
    # PNG is 2048 square for both stock skin materials. Crop and map the head atlas.
    uv, head_faces, _ = pieces["head"]
    refs, _ = topology(head_faces)
    lower = np.floor(np.maximum(0, uv[refs[:,1]].min(axis=0)-.006)*2048)/2048
    upper = np.ceil(np.minimum(1, uv[refs[:,1]].max(axis=0)+.006)*2048)/2048
    bounds = (*lower, *upper)
    for name, (uv, faces, _) in pieces.items():
        refs, triangles = topology(faces)
        layouts[name] = refs, triangles
        atlas = uv[refs[:, 1]]
        if name == "head":
            atlas = (atlas-lower)/(upper-lower)
        data_pack["topology"][name] = {
            "i": b64(triangles, "<u2"), "uv": b64(np.round(np.clip(atlas,0,1)*65535), "<u2")
        }
    for skin_id, (femininity, details) in PRESETS.items():
        body = morph(data, base, femininity, details)
        crown_y = body[layouts["head"][0][:,0],1].max()
        data_pack["meshes"][skin_id] = {}
        for name, (_, _, fit) in pieces.items():
            points = body if fit is None else fit_proxy(fit,body)
            if fit is not None:
                assert len(points) == len(read_obj(fit.with_suffix(".obj"))[0]), name
            game_points = fit_game(points,crown_y)
            if name == "head":
                # Slide the lower neck into the old garment's oval collar.
                y_weight = np.clip((.103-game_points[:,1])/.071,0,1)
                jaw_mask = np.clip((.111-game_points[:,2])/.043,0,1)
                fit_weight = y_weight*y_weight*(3-2*y_weight) * jaw_mask
                xy = game_points[:,[0,2]].copy()
                target = xy + [0,.039]
                ratio = np.sqrt((target[:,0]/.075)**2 + (target[:,1]/.058)**2)
                target /= np.maximum(1,ratio)[:,None]
                game_points[:,[0,2]] = xy + (target-xy)*fit_weight[:,None]
                game_points[:,1] -= .022*fit_weight
            data_pack["meshes"][skin_id][name] = bake_piece(game_points,*layouts[name])
            if name == "head":
                data_pack["scalp"]["sizes"][skin_id] = scalp_distances(game_points,*layouts[name])

    for sex in ("male", "female"):
        path = args.system_assets / f"skins/young_asian_{sex}/young_lightskinned_{sex}_diffuse3.png"
        assert Image.open(path).size == (2048,2048)
        data_pack["textures"][sex] = webp(path, bounds)
    data_pack["textures"]["eyes"] = webp(data / "eyes/materials/brown_eye.png", alpha=True)
    for name in ("brows", "lashes"):
        data_pack["textures"][name] = webp(proxies[name].with_suffix(".png"), alpha=True)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        "// Generated from MakeHuman hm08 and MakeHuman System Assets (CC0 1.0). See SOURCE.md.\n"
        + "globalThis.SwordIdleHeadData = " + json.dumps(data_pack, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )
    print(args.output, args.output.stat().st_size, "bytes")


if __name__ == "__main__":
    main()

