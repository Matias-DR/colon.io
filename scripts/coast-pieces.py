"""Rebuild with blender -b --factory-startup --python-exit-code 1 -P scripts/coast-pieces.py."""
from math import atan2, hypot, pi
from pathlib import Path

import bpy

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
cloak = finish('Midnight', (.062, .048, .104))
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

# Turned pawn with a flared hem, hood and a pair of amber eyes.
lathe(ink, 0, .67, .67, .15)
lathe(brass, .14, .64, .62, .08)
lathe(cloak, .21, .61, .28, .92, 10)
lathe(ink, .85, .44, .4, .14)
lathe(brass, .97, .41, .38, .09)
lathe(cloak, 1.04, .59, .47, .61, 10)
lathe(cloak, 1.64, .475, .09, .36, 10)
box(ink, (0, -.45, 1.38), (.69, .24, .39), .115)
for x in (-.14, .14):
    box(brass, (x, -.58, 1.43), (.085, .055, .145))
complete('robber')

output = Path(__file__).resolve().parents[1] / 'prototype' / 'coast-pieces.glb'
ops.export_scene.gltf(filepath=str(output), export_format='GLB', export_animations=False,
                      export_cameras=False, export_lights=False, export_yup=True)
