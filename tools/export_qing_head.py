"""Fit Mint's CC0 East Asian head GLBs to the existing sword cultivator head pivot."""

import argparse
import base64
import io
import json
import struct
from pathlib import Path

import numpy as np
from PIL import Image

from export_makehuman_heads import b64, scalp_distances


def trim_bust(vertices, triangles):
    """Cut the old collar on a plane and interpolate attributes at its edge."""
    distance = vertices[:, 1] + .71 + .45 * vertices[:, 2]
    inside = distance >= 0
    masks = inside[triangles]
    result = triangles[masks.all(axis=1)].tolist()
    points = vertices.tolist()
    intersections = {}

    for face in triangles[masks.any(axis=1) & ~masks.all(axis=1)]:
        polygon = []
        for a, b in zip(face, np.roll(face, -1)):
            if inside[a]:
                polygon.append(a)
            if inside[a] != inside[b]:
                edge = tuple(sorted((a, b)))
                if edge not in intersections:
                    ratio = distance[a] / (distance[a] - distance[b])
                    intersections[edge] = len(points)
                    points.append((vertices[a] + ratio * (vertices[b] - vertices[a])).tolist())
                polygon.append(intersections[edge])
        result.extend([polygon[0], polygon[i], polygon[i + 1]] for i in range(1, len(polygon) - 1))

    used, index = np.unique(np.asarray(result), return_inverse=True)
    return np.asarray(points)[used], index.reshape(-1, 3)


def export_head(source, output, model):
    blob = source.read_bytes()
    magic, version, length, json_size, json_tag = struct.unpack_from("<4s4I", blob)
    if (magic, version, length, json_tag) != (b"glTF", 2, len(blob), 0x4E4F534A):
        raise ValueError("Expected the source GLB 2.0 file")
    doc = json.loads(blob[20:20 + json_size])
    data = memoryview(blob)[28 + json_size:]
    primitive, = doc["meshes"][0]["primitives"]

    def view(index):
        span = doc["bufferViews"][index]
        start = span.get("byteOffset", 0)
        return data[start:start + span["byteLength"]]

    def read(index, dimensions):
        accessor = doc["accessors"][index]
        dtype = {5125: "<u4", 5126: "<f4"}[accessor["componentType"]]
        return np.frombuffer(view(accessor["bufferView"]), dtype,
                             accessor["count"] * dimensions, accessor.get("byteOffset", 0))

    attributes = primitive["attributes"]
    points = read(attributes["POSITION"], 3).reshape(-1, 3)
    normals = read(attributes["NORMAL"], 3).reshape(-1, 3)
    uv = read(attributes["TEXCOORD_0"], 2).reshape(-1, 2)
    faces = read(primitive["indices"], 1).reshape(-1, 3)
    # Remove the source bust's shirt edge. The game already supplies the robe collar.
    packed_vertices, triangles = trim_bust(np.column_stack((points, normals, uv)), faces)
    points, normals, uv = np.split(packed_vertices, [3, 6], axis=1)
    scale = np.array([.203, .211, .214] if model == "lotus" else [.224, .211, .216])
    fitted = points * scale + [0, .156, -.009]
    # Tuck the last ring into the fabric collar, covering the cut edge in side views.
    collar_weight = np.clip((.055 - fitted[:, 1]) / .065, 0, 1)
    fitted[:, 0] *= 1 - .18 * collar_weight
    fitted[:, 1] -= .026 * collar_weight
    fitted[:, 2] *= 1 - .24 * collar_weight
    rear_neck = (np.clip((.092 - fitted[:, 1]) / .068, 0, 1)
                 * np.clip((-.025 - fitted[:, 2]) / .06, 0, 1))
    fitted[:, 1] -= .014 * rear_neck
    fitted[:, 2] += .028 * rear_neck
    edge = np.clip((.11 - (points[:, 1] + .71 + .45 * points[:, 2])) / .11, 0, 1)
    fitted[:, 1] -= .030 * edge
    fitted[:, 0] *= 1 - .13 * edge
    fitted[:, 2] *= 1 - .14 * edge
    normals = normals / scale
    normals /= np.linalg.norm(normals, axis=1, keepdims=True)
    uv[:, 1] = 1 - uv[:, 1]

    material = doc["materials"][primitive["material"]]
    image_index = doc["textures"][material["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]
    image = Image.open(io.BytesIO(view(doc["images"][image_index]["bufferView"]))).convert("RGB")
    image.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
    texture = io.BytesIO()
    image.save(texture, "WEBP", quality=90, method=6)

    payload = {
        "topology": {"i": b64(triangles, "<u2"), "uv": b64(np.round(uv * 65535), "<u2")},
        "mesh": {"p": b64(np.round(fitted * 50000), "<i2"), "n": b64(np.round(normals * 127), "i1")},
        "scalp": scalp_distances(fitted, np.arange(len(fitted)).reshape(-1, 1), triangles),
        "texture": "data:image/webp;base64," + base64.b64encode(texture.getvalue()).decode("ascii"),
    }
    packed = json.dumps(payload, separators=(",", ":"))
    name, data_key = ("Woman", "Lotus") if model == "lotus" else ("Man", "Qing")
    output.write_text(
        f"/* Mint East Asian {name} Head, CC0 1.0. See SOURCE.md. */\n"
        f"(function(root){{root.SwordIdle{data_key}HeadData={packed};}})(window);\n",
        encoding="utf-8",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--model", choices=("qing", "lotus"), default="qing")
    args = parser.parse_args()
    export_head(args.source, args.output, args.model)
