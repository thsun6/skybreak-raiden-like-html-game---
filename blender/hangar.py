# D-079-v3 • Blender 5.x. Run via exec with __file__ set, or blender --background --python hangar.py
# Write only new paths. Do not change the user's open scene, selections or preferences.
import bpy
import json
import struct
from pathlib import Path

folder = Path(__file__).resolve().parent
source = folder / "云海突围.blend"
model = folder / "scene.glb"


def pack_glb(objects, target):
    """Blender Z up to glTF Y up. One static primitive per root, preserved flat facets."""
    doc = {"asset": {"version": "2.0", "extras": {"author": "Robert"}},
           "scene": 0, "scenes": [{"nodes": list(range(len(objects)))}],
           "nodes": [], "meshes": [], "bufferViews": [], "accessors": [],
           "materials": [{"pbrMetallicRoughness": {"metallicFactor": .13, "roughnessFactor": .38}}]}
    binary = bytearray()

    def stream(rows, fmt, shape, component, position=False):
        n = len(doc["accessors"])
        start = len(binary)
        fmt = struct.Struct("<"+fmt)
        for row in rows:
            binary.extend(fmt.pack(*row))
        doc["bufferViews"].append(dict(buffer=0, byteOffset=start, byteLength=len(binary)-start))
        while len(binary) % 4:
            binary.append(0)
        view = dict(bufferView=n, count=len(rows), type=shape, componentType=component)
        if position:
            view.update(min=list(map(min, zip(*rows))), max=list(map(max, zip(*rows))))
        if component == 5121:
            view["normalized"] = True
        doc["accessors"].append(view)
        return n

    for i, obj in enumerate(objects):
        m = obj.data
        m.calc_loop_triangles()
        coords, normals, colors, indices = [], [], [], []
        attr = m.color_attributes["COLOR_0"].data
        for poly in m.polygons:
            a, b, c = poly.normal
            for li in poly.loop_indices:
                x, y, z = m.vertices[m.loops[li].vertex_index].co
                coords.append((x, z, -y))
                normals.append((a, c, -b))
                colors.append(tuple(round(v*255) for v in attr[li].color))
        for tri in m.loop_triangles:
            indices.extend((idx,) for idx in tri.loops)
        attributes = {"POSITION": stream(coords, "3f", "VEC3", 5126, True),
                      "NORMAL": stream(normals, "3f", "VEC3", 5126),
                      "COLOR_0": stream(colors, "4B", "VEC4", 5121)}
        doc["meshes"].append({"primitives": [{"attributes": attributes, "material": 0,
                                            "indices": stream(indices, "H", "SCALAR", 5123)}]})
        doc["nodes"].append({"name": obj.name.split('.')[0], "mesh": i})
    doc["buffers"] = [{"byteLength": len(binary)}]
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' '*(-len(header) % 4)
    with target.open('xb') as out:
        out.write(struct.pack('<4sIII4s', b'glTF', 2, 28+len(header)+len(binary), len(header), b'JSON'))
        out.write(header)
        out.write(struct.pack('<I4s', len(binary), b'BIN\0'))
        out.write(binary)


def studio():
    if source.exists() or model.exists():
        raise FileExistsError('Choose new output names or an empty output folder')
    namespace = {}
    exec((folder / "fleet.py").read_text(encoding="utf-8"), namespace)
    scene = bpy.data.scenes.new("Cloud Run | Formation")
    scene["author"] = "Robert"
    objects = namespace["build"](scene)
    scene.world = bpy.data.worlds.new("Hangar")
    scene.world.color = (.035, .078, .13)
    scene.unit_settings.system = 'METRIC'
    camera = bpy.data.cameras.new("Overhead")
    camera.type = "ORTHO"
    camera.ortho_scale = 52
    scene.camera = bpy.data.objects.new("Formation preview", camera)
    scene.collection.objects.link(scene.camera)
    scene.camera.location.z = 45
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    for name, angle, power in [('Key', (.55, -.45, 0), 3.1), ('Edge', (-1, .95, .4), 1.45)]:
        lamp = bpy.data.lights.new(name, 'SUN')
        lamp.energy = power
        sun = bpy.data.objects.new(name, lamp)
        sun.location.z = 22
        sun.rotation_euler = angle
        scene.collection.objects.link(sun)
    scene.view_layers[0].update()
    pack_glb(objects, model)
    bpy.data.libraries.write(str(source), {scene}, fake_user=True, compress=True)
    return dict(author=scene["author"], objects={o.name:len(o.data.loop_triangles) for o in objects},
                model=model.stat().st_size, project=source.stat().st_size)


result = studio()
