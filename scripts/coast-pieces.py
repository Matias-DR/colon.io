"""Rebuild with blender -b --factory-startup --python-exit-code 1 -P scripts/coast-pieces.py."""
from math import atan2, cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

ops = bpy.ops
ops.wm.read_factory_settings(use_empty=True)


def finish(name, rgb):
    material = bpy.data.materials.new(name)
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*rgb, 1)
    shader.inputs['Roughness'].default_value = .66
    material.use_backface_culling = True
    return material


paint = finish('Paint', (.018, .245, .34))
oak = finish('Walnut', (.115, .038, .016))
stone = finish('Limestone', (1, .77, .46))
brass = finish('Brass', (1, .48, .06))
ink = finish('Ink', (.009, .005, .014))
parts = []


def part(material, bevel=0):
    obj = bpy.context.object
    obj.data.materials.append(material)
    if bevel:
        edge = obj.modifiers.new('Carved edges', 'BEVEL')
        edge.width = bevel
        edge.segments = 1
        ops.object.modifier_apply(modifier=edge.name)
    parts.append(obj)


def box(material, center, size, bevel=.035, pitch=0):
    ops.mesh.primitive_cube_add(size=1, location=center, rotation=(0, pitch, 0))
    bpy.context.object.dimensions = size
    ops.object.transform_apply(location=False, rotation=False, scale=True)
    part(material, bevel)


def lathe(material, z, bottom, top, height, sides=16):
    ops.mesh.primitive_cone_add(vertices=sides, radius1=bottom, radius2=top,
                               depth=height, location=(0, 0, z + height / 2))
    part(material, .025)


def complete(name):
    ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    ops.object.join()
    ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.object.name = name
    parts.clear()


def bead(material, center, scale, tilt=0):
    ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=center)
    obj = bpy.context.object
    obj.scale = scale
    obj.rotation_euler[1] = tilt
    ops.object.transform_apply(location=False, rotation=False, scale=True)
    part(material)


def taper(material, points, radii, sides=8):
    # Rings follow a curved centerline; the tip remains a small closed face.
    vertices, faces = [], []
    for i, (point, radius) in enumerate(zip(points, radii)):
        tangent = Vector(points[min(i + 1, len(points) - 1)]) - Vector(points[max(0, i - 1)])
        rotation = Vector((0, 0, 1)).rotation_difference(tangent.normalized())
        for j in range(sides):
            angle = tau * j / sides
            vertices.append(Vector(point) + rotation @ Vector((radius*cos(angle), radius*sin(angle), 0)))
    faces.append(tuple(reversed(range(sides))))
    for i in range(len(points) - 1):
        for j in range(sides):
            a, b = i*sides + j, i*sides + (j+1) % sides
            faces.append((a, b, b+sides, a+sides))
    faces.append(tuple((len(points)-1)*sides+j for j in range(sides)))
    mesh = bpy.data.meshes.new('Forged carving')
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new('Carving', mesh)
    bpy.context.collection.objects.link(obj)
    ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    part(material)


# The plinth, brass hardware and warm timber tie the five carvings together.
cream = finish('Canvas', (.99, .89, .68))
iron = finish('Gunmetal', (.22, .29, .34))
skin = finish('Sunburn', (.78, .32, .14))
red = finish('Vermilion', (.73, .035, .018))
navy = finish('Indigo', (.012, .036, .085))
posts = finish('Pilings', (.21, .077, .026))
boards = finish('Planking', (.58, .26, .082))
plaster = finish('Plaster', (.96, .68, .34))
light = finish('Beacon', (1, .68, .025))
hat = finish('Tricorn', (.021, .014, .023))
cap = finish('Shako', (.027, .05, .079))
silver = finish('Cutlass', (.67, .83, .9))


def beam(material, a, b, radius, sides=8):
    taper(material, [a, b], [radius, radius], sides)


def relief(material, outline, y, depth, bevel=.012):
    # Extrude a counterclockwise silhouette in the front (XZ) plane.
    n = len(outline)
    verts = [(x, v, z) for v in (y-depth/2, y+depth/2) for x, z in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, n*2)))]
    for i in range(n):
        j = (i+1) % n
        faces.append((i, i+n, j+n, j))
    mesh = bpy.data.meshes.new('Relief')
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new('Relief', mesh)
    bpy.context.collection.objects.link(obj)
    ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    part(material, bevel)


def plinth(material, radius):
    lathe(ink, 0, radius, radius, .105)
    lathe(brass, .095, radius, radius-.02, .055)
    lathe(material, .14, radius-.02, radius-.09, .11)


def quay(width, depth, count, decking):
    for y in (-depth*.4, depth*.4):
        box(oak, (0, y, .13), (width, .115, .17), .018)
    step = width/count
    for i in range(count):
        x = -width/2 + step*(i+.5)
        box(decking, (x, 0, .235), (step-.024, depth, .105), .023)
    for x in (-width*.435, width*.435):
        for y in (-depth*.47, depth*.47):
            beam(posts, (x, y, 0), (x, y, .42), .098)
            beam(brass, (x, y, .33), (x, y, .375), .103)


# Broad painted planks keep ownership legible even at the narrowest zoom.
quay(3.6, .84, 11, paint)
for y in (-.425, .425):
    box(boards, (0, y, .195), (3.59, .076, .165), .012)
for x in (-1.18, 1.18):
    box(brass, (x, 0, .294), (.085, .83, .045), .01)
complete('road')


# Fisherman's cottage. The projecting gable frames a round brass attic window.
quay(1.72, 1.42, 8, boards)
relief(plaster, [(-.61, .28), (.61, .28), (.61, 1.07), (0, 1.59), (-.61, 1.07)], 0, 1.06)
for s in (-1, 1):
    box(oak, (s*.56, -.53, .67), (.095, .08, .8), .01)
    box(oak, (s*.61, 0, .71), (.06, .48, .47), .01)
    box(brass, (s*.645, 0, .71), (.03, .35, .32), .01)
    box(oak, (s*.665, 0, .71), (.025, .045, .34), .005)
    pitch = s*atan2(.62, .78)
    box(oak, (s*.39, 0, 1.30), (1.05, 1.36, .12), .024, pitch)
    box(paint, (s*.39, 0, 1.38), (1.08, 1.4, .14), .025, pitch)
    for i in (1, 2):
        box(paint, (s*.26*i, 0, 1.78-.207*i), (.065, 1.39, .07), .014, pitch)
box(paint, (0, 0, 1.72), (.17, 1.44, .15))
box(oak, (0, -.55, .66), (.48, .08, .75))
box(paint, (0, -.60, .63), (.33, .04, .66), .012)
bead(brass, (.095, -.64, .61), (.045, .04, .045))
beam(brass, (0, -.53, 1.22), (0, -.59, 1.22), .148, 12)
beam(navy, (0, -.59, 1.22), (0, -.60, 1.22), .099, 12)
complete('settlement')


# The upgrade trades the wide gable for a crenellated battery and a lantern.
plinth(paint, 1.05)
box(stone, (0, -.03, .55), (1.57, 1.27, .65), .08)
box(oak, (0, -.04, .84), (1.67, 1.37, .085))
box(paint, (0, -.04, .925), (1.74, 1.41, .15))
for s in (-1, 1):
    for k in (-1, 0, 1):
        box(stone, (k*.67, s*.58-.04, 1.07), (.32, .22, .23))
    box(stone, (s*.71, -.04, 1.07), (.23, .27, .23))
    for k in (-1, 1):
        box(navy, (s*.78, k*.31, .58), (.06, .17, .26))
    box(navy, (s*.55, -.67, .6), (.14, .05, .23))
box(oak, (0, -.68, .43), (.45, .09, .42))
beam(oak, (0, -.66, .63), (0, -.725, .63), .225, 12)
lathe(cream, .97, .52, .34, .83, 12)
lathe(paint, 1.20, .49, .44, .24, 12)
lathe(navy, 1.72, .42, .5, .13, 12)
lathe(brass, 1.84, .48, .48, .085, 12)
lathe(light, 1.915, .38, .38, .41, 8)
for i in range(6):
    x, y = .39*cos(tau*i/6), .39*sin(tau*i/6)
    beam(navy, (x, y, 1.9), (x, y, 2.35), .042)
lathe(navy, 2.30, .57, .57, .075, 12)
lathe(paint, 2.36, .56, .09, .28, 12)
beam(oak, (0, 0, 2.47), (0, 0, 2.98), .04)
relief(paint, [(0, 2.66), (.36, 2.71), (.68, 2.65), (.58, 2.8),
               (.69, 2.9), (.36, 2.98), (0, 2.95)], 0, .06)
complete('city')


def sailor(coat, trousers):
    plinth(coat, .72)
    for s in (-1, 1):
        x = s*.225
        box(ink, (x, -.075, .35), (.38, .53, .23), .075)
        beam(trousers, (x, 0, .39), (x, 0, .83), .178)
        beam(ink, (x, 0, .35), (x, 0, .54), .19)
        bead(coat, (s*.42, 0, 1.19), (.22, .29, .33), s*.22)
        bead(brass, (s*.45, 0, 1.39), (.20, .26, .086), s*.21)
    lathe(coat, .65, .49, .365, .32, 12)
    lathe(coat, .94, .36, .485, .49, 12)
    lathe(oak, .88, .436, .41, .125, 12)
    box(brass, (0, -.43, .94), (.19, .07, .14), .015)
    lathe(cream, 1.39, .365, .34, .13, 12)
    bead(oak, (0, .045, 1.79), (.485, .415, .47))
    bead(skin, (0, -.085, 1.81), (.445, .40, .435))
    bead(skin, (0, -.47, 1.75), (.098, .09, .103))
    for s in (-1, 1):
        bead(skin, (s*.428, -.07, 1.76), (.092, .09, .135))
        bead(ink, (s*.185, -.449, 1.835), (.048, .038, .066))
        bead(oak, (s*.19, -.446, 1.94), (.132, .034, .036), -s*.19)


# An upright flintlock, crossed canvas belts and a tall shako distinguish the militia.
sailor(paint, cream)
for s in (-1, 1):
    box(cream, (0, -.438+s*.012, 1.23), (.105, .067, .755), .016, s*.99)
bead(brass, (0, -.505, 1.23), (.094, .05, .094))
lathe(cap, 2.025, .45, .53, .565, 12)
lathe(paint, 2.39, .52, .535, .165, 12)
lathe(brass, 2.54, .544, .548, .061, 12)
bead(ink, (0, -.26, 2.057), (.505, .435, .067))
bead(brass, (0, -.501, 2.30), (.134, .075, .159))
bead(red, (-.395, -.08, 2.61), (.108, .115, .216), -.17)
beam(oak, (.49, -.16, .35), (.79, -.16, 2.19), .079)
box(oak, (.51, -.16, .56), (.20, .17, .59), .035, .16)
beam(iron, (.67, -.17, 1.36), (.897, -.17, 2.79), .063)
for x, z in ((.695, 1.54), (.792, 2.14)):
    beam(brass, (x, -.165, z), (x+.012, -.165, z+.078), .093)
beam(paint, (.48, 0, 1.02), (.58, -.215, 1.23), .161)
bead(skin, (.626, -.254, 1.28), (.15, .13, .146))
beam(paint, (-.51, 0, 1.12), (-.5, -.13, .91), .15)
bead(skin, (-.48, -.155, .85), (.126, .126, .14))
complete('troop')


# Pirate captain: one swept blade, red sash, patch and a gold-edged skull tricorn.
sailor(navy, red)
lathe(red, .79, .48, .46, .135, 12)
box(red, (-.31, -.37, .705), (.185, .092, .43), .02, .35)
box(red, (0, -.425, 1.22), (.17, .10, .50), .022)
for s in (-1, 1):
    box(brass, (s*.22, -.395, 1.24), (.058, .076, .47), .016, s*.31)
    bead(brass, (s*.48, -.138, 1.69), (.069, .05, .101))
bead(oak, (0, -.235, 1.59), (.432, .334, .325))
for s in (-1, 1):
    bead(ink, (s*.151, -.51, 1.67), (.199, .079, .083), s*.23)
bead(ink, (-.187, -.469, 1.837), (.142, .055, .115))
beam(ink, (-.42, -.25, 1.94), (.22, -.432, 1.759), .029)
lathe(red, 1.967, .485, .495, .17)
bead(red, (-.482, -.027, 1.992), (.145, .153, .139))
relief(red, [(-.84, 1.54), (-.54, 2.04), (-.45, 1.95), (-.64, 1.51),
             (-.70, 1.66)], 0, .09)
lathe(hat, 2.085, .61, .49, .41)
bead(hat, (0, 0, 2.114), (.959, .68, .108))
brim = [(-.96, 2.29), (-.57, 2.04), (0, 2.095), (.57, 2.04), (.96, 2.29),
        (.94, 2.45), (.57, 2.375), (.26, 2.665), (0, 2.73), (-.26, 2.665),
        (-.57, 2.375), (-.94, 2.45)]
relief(hat, brim, -.44, .22, .03)
taper(brass, [(x, -.551, z) for x, z in brim[5:]], [.034]*7)
bead(cream, (0, -.554, 2.44), (.171, .065, .139))
box(cream, (0, -.56, 2.31), (.165, .075, .102), .015)
for s in (-1, 1):
    bead(ink, (s*.071, -.618, 2.43), (.042, .018, .048))
    beam(cream, (-.195, -.57, 2.21-s*.059), (.195, -.57, 2.21+s*.059), .023)
beam(navy, (-.49, -.04, 1.08), (-.55, -.27, 1.01), .183)
bead(skin, (-.53, -.32, 1.04), (.155, .155, .15))
beam(navy, (.48, 0, 1.056), (.734, -.247, 1.22), .17)
bead(skin, (.762, -.305, 1.247), (.159, .152, .147))
beam(brass, (.62, -.3, 1.08), (.931, -.3, 1.47), .062)
beam(brass, (.729, -.31, 1.56), (1.07, -.31, 1.305), .054)
relief(silver, [(.817, 1.47), (1, 1.369), (1.24, 1.86), (1.28, 2.22),
                (1.16, 2.54), (1.088, 2.06), (1, 1.78)], -.303, .12, .024)
complete('robber')


def render_icons(folder):
    scene = bpy.context.scene

    def aim(obj, target):
        obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()

    ops.object.camera_add(location=(.68, -3.41, 3.12))
    camera = bpy.context.object
    camera.data.type = 'ORTHO'
    scene.camera = camera
    for pos, power, color, size in (
        ((-3, -4, 6), 420, (1, .86, .65), 4),
        ((3, -2, 4), 190, (.63, .80, 1), 3),
        ((1, 3, 5), 390, (1, .34, .12), 3),
    ):
        ops.object.light_add(type='AREA', location=pos)
        light = bpy.context.object
        light.data.energy = power
        light.data.color = color
        light.data.shape = 'DISK'
        light.data.size = size
        aim(light, (0, 0, 1.1))
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'WEBP'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.quality = 100
    # Fit each projected mesh, not its origin. The road turns diagonally for the cards.
    for name, yaw, pitch in (
        ('robber', .20, .34), ('troop', .25, .29), ('settlement', .55, .52),
        ('city', .43, .52), ('road', .85, .66),
    ):
        model = bpy.data.objects[name]
        for obj in scene.objects:
            if obj.type == 'MESH':
                obj.hide_render = obj != model
        direction = Vector((sin(yaw)*cos(pitch), -cos(yaw)*cos(pitch), sin(pitch)))
        rotation = direction.to_track_quat('Z', 'Y')
        projected = [rotation.inverted() @ v.co for v in model.data.vertices]
        low = Vector([min(axis) for axis in zip(*projected)])
        high = Vector([max(axis) for axis in zip(*projected)])
        camera.rotation_euler = rotation.to_euler()
        camera.location = rotation @ ((low+high)/2) + 6*direction
        camera.data.ortho_scale = max((high-low)[:2])*1.07
        label = 'pirate' if name == 'robber' else name
        scene.render.filepath = str(folder / f'coast-{label}.webp')
        ops.render.render(write_still=True)


output = Path(__file__).resolve().parents[1] / 'prototype' / 'coast-pieces.glb'
ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_animations=False,
                      export_texcoords=False, export_cameras=False, export_lights=False, export_yup=True)

render_icons(output.parent)
