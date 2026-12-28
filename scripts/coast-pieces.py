"""Rebuild with blender -b --factory-startup --python-exit-code 1 -P scripts/coast-pieces.py."""
from math import atan2, cos, hypot, pi, sin, tau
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


paint = finish('Paint', (.05, .44, .58))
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


def cottage(x, y, size):
    def block(material, pos, dims, pitch=0):
        u, v, z = pos
        box(material, (x + size*u, y + size*v, .13 + size*z),
            tuple(size*d for d in dims), .025*size, pitch)

    block(stone, (0, 0, .34), (1, .96, .68))
    block(oak, (0, -.49, .25), (.31, .06, .5))
    block(oak, (.5, 0, .36), (.055, .34, .3))
    block(brass, (.53, 0, .36), (.045, .22, .19))
    # Solid triangular gable with a deep overhanging painted roof.
    for side in [-1, 1]:
        block(oak, (side*.29, 0, .79), (hypot(.68, .55), 1.22, .09),
              side*atan2(.55, .68))
        block(paint, (side*.29, 0, .88), (hypot(.68, .55), 1.24, .17),
              side*atan2(.55, .68))
    block(paint, (0, 0, .69), (.69, .99, .69), pi/4)
    block(oak, (.33, .27, 1.04), (.18, .2, .52))
    block(stone, (.33, .27, 1.31), (.23, .24, .1))


box(oak, (0, 0, .05), (1.27, 1.23, .1), .045)
box(paint, (0, 0, .14), (1.28, 1.24, .13), .05)
cottage(0, 0, 1)
complete('settlement')

# Fortified harbor with a high square beacon and a lower gatehouse.
box(oak, (0, 0, .06), (1.76, 1.36, .12), .055)
box(paint, (0, 0, .16), (1.78, 1.38, .16), .055)
cottage(-.32, -.16, .86)
box(stone, (.4, .2, .77), (.7, .72, 1.26))
for z in (.42, 1.05):
    box(oak, (.4, -.17, z), (.17, .055, .3))
    box(oak, (.76, .2, z), (.055, .17, .3))
box(paint, (.4, .2, 1.37), (.88, .9, .22))
for x in (.08, .72):
    for y in (-.13, .53):
        box(paint, (x, y, 1.56), (.23, .24, .26))
box(brass, (.4, .2, 1.73), (.065, .065, .7))
box(paint, (.16, .2, 1.96), (.48, .08, .26))
complete('city')

# The long axis is local X. Leave the corner pegs on the board visible.
box(oak, (0, 0, .07), (6, .84, .14), .065)
box(paint, (0, 0, .27), (6, .86, .42), .105)
for x in (-2.52, 2.52):
    box(brass, (x, 0, .49), (.18, .68, .055), .024)
complete('road')

# The orc uses the same mesh assembly and export path as the other carvings.
skin = finish('Orc skin', (.16, .49, .045))
shadow = finish('Deep moss', (.055, .18, .022))
ivory = finish('Tusk ivory', (.94, .77, .43))
iron = finish('Battered iron', (.105, .15, .17))
edge = finish('Forged edges', (.32, .39, .38))
crest = finish('War crest', (.58, .026, .018))
ember = finish('Crest highlights', (.95, .12, .025))
eye = finish('Ember eyes', (1, .52, .025))
for metal in (iron, edge):
    metal.node_tree.nodes.get('Principled BSDF').inputs['Metallic'].default_value = .65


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


# Dark stepped plinth, chased brass lip and heavy breastplate.
lathe(ink, 0, .77, .77, .15, 16)
lathe(brass, .14, .75, .73, .075, 16)
lathe(iron, .21, .71, .58, .16, 16)
lathe(iron, .34, .54, .71, .65, 10)
bead(iron, (0, 0, .91), (.88, .49, .42))
for side in (-1, 1):
    box(edge, (side*.30, -.53, .78), (.52, .11, .085), .025, side*-.27)
    bead(brass, (side*.51, -.57, .78), (.055, .04, .055))
box(brass, (0, -.61, .67), (.23, .10, .24), .045)
box(crest, (0, -.68, .67), (.11, .06, .13), .025, pi/4)

# Overlapping shoulder plates, brass rivets and outward-facing spikes.
for side in (-1, 1):
    bead(brass, (side*.73, 0, 1.00), (.44, .49, .34), side*.25)
    bead(iron, (side*.75, -.015, 1.07), (.43, .47, .33), side*.25)
    box(edge, (side*.78, -.39, 1.02), (.51, .14, .13), .035, side*.18)
    for x in (.59, .93):
        bead(brass, (side*x, -.475, 1.04), (.07, .045, .07))
    for x, z, length in ((.65, 1.29, .36), (.92, 1.23, .43)):
        taper(edge, [(side*x, .03, z), (side*(x+.08), .03, z+.19),
                     (side*(x+.18), .03, z+length)], [.13, .085, .008])

# Green skull, ears, cheekbones, protruding jaw and deep-set eyes.
bead(shadow, (0, 0, 1.48), (.48, .41, .53))
bead(skin, (0, -.08, 1.54), (.45, .37, .46))
for side in (-1, 1):
    taper(skin, [(side*.33, -.02, 1.51), (side*.53, -.01, 1.57),
                 (side*.70, .02, 1.72)], [.15, .12, .008])
    bead(skin, (side*.32, -.33, 1.42), (.18, .15, .18), side*.3)
bead(skin, (0, -.29, 1.24), (.46, .33, .23))
box(skin, (0, -.43, 1.17), (.62, .31, .19), .08)
box(shadow, (0, -.55, 1.35), (.54, .10, .13), .045)
bead(skin, (0, -.43, 1.49), (.17, .17, .16))
for side in (-1, 1):
    bead(ink, (side*.205, -.385, 1.64), (.19, .10, .13), side*.22)
    bead(eye, (side*.205, -.464, 1.64), (.115, .055, .064), side*.22)
    bead(ink, (side*.20, -.507, 1.64), (.029, .02, .055))
    box(skin, (side*.20, -.42, 1.75), (.39, .18, .14), .06, side*-.27)
    taper(ivory, [(side*.29, -.55, 1.27), (side*.36, -.61, 1.43),
                  (side*.39, -.59, 1.59)], [.11, .075, .008])
    bead(ivory, (side*.095, -.604, 1.36), (.052, .045, .065))

# A flared scarlet crest, ridged in warm red and strapped in brass.
bead(iron, (0, .015, 1.87), (.41, .34, .23))
box(brass, (0, .01, 1.99), (.27, .58, .12), .045)
bead(crest, (0, .055, 2.12), (.16, .37, .24))
for x in (-.10, .10):
    taper(crest, [(x, -.10, 2.06), (x, .04, 2.30), (x, .29, 2.43)],
          [.10, .085, .008], 6)
for y, z in ((-.20, 2.12), (0, 2.29), (.21, 2.24)):
    taper(ember, [(0, y, z-.10), (0, y+.03, z+.07), (0, y+.09, z+.15)],
          [.12, .075, .008], 6)
complete('robber')


# Orbital infantry. Keep broad paint surfaces legible at tabletop scale.
power = finish('Power cells', (.08, .92, 1))
lenses = finish('Crimson lenses', (.94, .008, .004))
lens_shader = lenses.node_tree.nodes.get('Principled BSDF')
lens_shader.inputs['Emission Color'].default_value = (1, .018, .006, 1)
lens_shader.inputs['Emission Strength'].default_value = .85
lathe(ink, 0, .99, .97, .125, 16)
lathe(paint, .12, .97, .91, .09, 16)
lathe(iron, .20, .91, .88, .05, 16)
box(ink, (0, .06, 1.12), (.91, .69, .62), .13)
box(paint, (0, .04, 1.57), (1.16, .87, .83), .19)
box(iron, (0, .53, 1.74), (1.08, .42, .94), .11)
box(paint, (0, .68, 1.82), (.65, .29, .66), .07)
for side in (-1, 1):
    # Staggered magnetic boots, flared greaves and segmented hip armour.
    x, y = side * .405, side * .135
    box(ink, (x, y-.12, .365), (.56, .79, .25), .06)
    box(paint, (x, y-.16, .485), (.55, .74, .29), .08)
    box(paint, (x, y, .717), (.52, .59, .53), .085, side*.11)
    box(iron, (x, y-.30, .81), (.36, .135, .30), .06)
    box(paint, (side*.39, y, 1.076), (.45, .64, .33), .055, side*.15)
    # Power pack vents, twin shoulder shells and gauntlets.
    box(iron, (side*.46, .48, 2.09), (.28, .36, .47), .055)
    box(power, (side*.46, .48, 2.327), (.13, .19, .035), .01)
    box(ink, (side*.736, -.02, 1.49), (.46, .60, .72), .11)
    box(iron, (side*.793, -.02, 1.78), (.68, .91, .53), .12, side*.19)
    box(paint, (side*.775, -.02, 1.88), (.72, .96, .57), .14, side*.19)
    box(paint, (side*.758, -.34, 1.33), (.495, .67, .53), .095, -side*.21)
    box(ink, (side*.54, -.66, 1.27+side*.095), (.36, .34, .36), .075)
    box(brass, (side*.183, -.405, 1.79), (.41, .065, .095), .02, -side*.42)

# Recessed lenses slope down toward the armored nose bridge.
lathe(ink, 1.91, .51, .49, .143, 12)
box(paint, (0, -.097, 2.29), (.826, .832, .76), .191)
box(ink, (0, -.445, 2.30), (.748, .235, .415), .104)
for side in (-1, 1):
    box(paint, (side*.182, -.507, 2.463), (.374, .162, .118), .038, -side*.30)
    taper(lenses, [(side*.067, -.575, 2.286), (side*.173, -.582, 2.314),
                   (side*.293, -.567, 2.364), (side*.333, -.548, 2.394)],
          [.032, .065, .055, .018])
box(paint, (0, -.542, 2.296), (.092, .155, .282), .024)
box(paint, (0, -.49, 2.115), (.408, .204, .19), .055)
box(stone, (0, -.119, 2.674), (.119, .41, .028), .01)

# Compact rail carbine cradled across the chest.
box(iron, (0, -.76, 1.398), (1.685, .318, .299), .052, -.178)
box(ink, (.901, -.76, 1.564), (.36, .36, .34), .04, -.178)
box(power, (.87, -.948, 1.56), (.137, .025, .23), .01, -.178)
box(ink, (-.078, -.749, 1.175), (.328, .249, .426), .039, -.178)
box(brass, (-.12, -.928, 1.369), (.482, .042, .105), .013, -.178)
complete('troop')


def render_orc_icon(path):
    # Camera approximates the board's oblique, front-facing miniature view.
    for obj in bpy.context.scene.objects:
        obj.hide_render = obj.name != 'robber'
    scene = bpy.context.scene

    def aim(obj, target):
        obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()

    ops.object.camera_add(location=(.68, -3.41, 3.12))
    camera = bpy.context.object
    aim(camera, (0, 0, 1.13))
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 2.85
    scene.camera = camera
    for pos, power, color, size in (
        ((-3, -4, 6), 550, (1, .86, .65), 4),
        ((3, -2, 4), 320, (.63, .80, 1), 3),
        ((1, 3, 5), 650, (1, .34, .12), 3),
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
    scene.render.filepath = str(path)
    ops.render.render(write_still=True)


output = Path(__file__).resolve().parents[1] / 'prototype' / 'coast-pieces.glb'
ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_animations=False,
                      export_cameras=False, export_lights=False, export_yup=True)

render_orc_icon(output.parent / 'coast-orc.webp')
