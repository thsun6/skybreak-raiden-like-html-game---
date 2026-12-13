# D-079-v3 / 云海突围. Call build(scene) on an empty Blender scene.
"""Fleet model kit. +Y forward, +Z dorsal. All coordinates are in metres."""

import math
import bpy


# sRGB paint chips. Keep the underside blue in ambient light.
INK, IRON, STEEL, RIM, SNOW = 0x101528, 0x29334C, 0x697998, 0xAECDDA, 0xFFF7DB
NAVY, BLUE, ICE, SEA, AQUA = 0x112C74, 0x1558EC, 0xA2FFFF, 0x006A87, 0x0BDFE4
RUST, RED, FIRE, SUN, GOLD = 0x912630, 0xF53523, 0xFF6828, 0xFFF6A8, 0xFFBB24
PLUM, VIOLET, IRIS, ROSE = 0x332050, 0x7039BC, 0xBC84FF, 0xFF276C


def linear(v):
    v /= 255.0
    return v / 12.92 if v < .04045 else ((v + .055) / 1.055) ** 2.4


def polar(x, y, r, a):
    return x + r * math.cos(a), y + r * math.sin(a)


class Hull:
    """Closed panels and longitudinal spars. Mirror through the fuselage centreline."""

    def __init__(self):
        self.verts = []
        self.faces = []
        self.paints = []
        self.pair = False

    def shell(self, circles, top, skirt, base=IRON, facets=None):
        # Rings are ordered from base to crown, counterclockwise viewed from above.
        n = len(circles[0])
        for side in ((1, -1) if self.pair else (1,)):
            off = len(self.verts)
            for ring in circles:
                self.verts.extend((x * side, y, z) for x, y, z in ring)

            def poly(ids, chip, power=1):
                self.faces.append(tuple(i + off for i in ids[::side]))
                self.paints.append((chip, power))

            poly(list(reversed(range(n))), base)
            for k, color in enumerate(skirt):
                for i in range(n):
                    j = (i + 1) % n
                    a, b = k * n + i, k * n + j
                    factor = facets[i] if facets else (0.72 if k == 0 else 0.94)
                    poly([a, b, b + n, a + n], color, factor)
            poly(list(range(n * (len(circles) - 1), n * len(circles))), top)

    def plate(self, z, color, xy, d=.13, bevel=.94, wall=IRON):
        # A small dark lip and a painted bevel separate adjacent armour panels.
        if sum(a * y - b * x for (a, b), (x, y) in zip(xy, xy[1:] + xy[:1])) < 0:
            xy = xy[::-1]
        cx, cy = (sum(v) / len(xy) for v in zip(*xy))
        rings = [[(x, y, z - d) for x, y in xy]]
        if bevel < 1:
            rings.append([(x, y, z - d * .46) for x, y in xy])
        rings.append([(cx + (x - cx) * bevel, cy + (y - cy) * bevel, z) for x, y in xy])
        self.shell(rings, color, [wall, color] if bevel < 1 else [wall])

    def pad(self, x, y, w, h, z, color, d=.13, cut=.18):
        a, b, e = w / 2, h / 2, cut * min(w, h)
        xy = [(x + s * u, y + t * v) for s, t in ((1, 1), (-1, 1), (-1, -1), (1, -1))
              for u, v in ([(a, b-e), (a-e, b)] if s*t > 0 else [(a-e, b), (a, b-e)])]
        self.plate(z, color, xy, d, .89)

    def spine(self, x, z, stations, paints, cap=STEEL):
        # Each station defines Y, half-width and crown height; X/Z cross-sections.
        section = ((-1, .12), (-.82, .58), (-.38, 1), (.38, 1), (.82, .58),
                   (1, .12), (.68, -.52), (-.68, -.52))
        rings = [[(x + a * w, y, z + b * h) for a, b in section] for y, w, h in stations]
        self.shell(rings, cap, paints, INK, [.53, .88, 1, .88, .53, .33, .28, .33])

    def roundel(self, x, y, z, r, color, n=12, d=.1):
        xy = [polar(x, y, r, math.tau * i / n) for i in range(n)]
        self.plate(z, color, xy, d, .84)

    def spin(self, x, y, z, r, count, color, gap=.25, inner=.74, sweep=0, phase=0):
        # Radial fan vanes or a cut ring, in the horizontal plane.
        for i in range(count):
            a = phase + math.tau * i / count
            b = a + math.tau / count * (1 - gap)
            self.plate(z, color, [polar(x, y, r * inner, a), polar(x, y, r, a+sweep),
                                  polar(x, y, r, b+sweep), polar(x, y, r * inner, b)], .05, 1)

    def mark(self, x, y, z, w, color):
        self.plate(z, color, [(x, y+w*.36), (x+w*.5, y-w*.16), (x+w*.5, y-w*.4),
                              (x, y+w*.04), (x-w*.5, y-w*.4), (x-w*.5, y-w*.16)], .04, 1)

    def jet(self, x, y, w, z, glow=AQUA):
        self.spine(x, z, [(y, w*.48, w*.32), (y+w*.28, w*.46, w*.37),
                           (y+w*.33, w*.49, w*.39), (y+w*.9, w*.5, w*.41)],
                   [INK, STEEL, IRON])
        self.pad(x, y+w*.09, w*.65, w*.15, z+w*.353, glow, w*.08)

    def glass(self, x, y, z, w, h, base=SEA, light=AQUA, flash=ICE):
        self.spine(x, z, [(y+h*offset, w*r, w*v) for offset, r, v in
                          ((-.5, .13, .03), (-.29, .47, .28), (.04, .5, .42),
                           (.17, .46, .4), (.36, .32, .29), (.5, .1, .02))],
                   [IRON, base, light, flash, light])

    def vents(self, x, y, z, w, h, count=3, paint=STEEL):
        self.pad(x, y, w, h, z, INK, .065)
        for j in range(count):
            yy = y + h * ((j + .5) / count - .5)
            self.plate(z+.02, paint, [(x-w*.37, yy), (x+w*.37, yy),
                                       (x+w*.37, yy+h*.32/count),
                                       (x-w*.37, yy+h*.32/count)], .03, 1)


def hero(m):
    # Split X planform. The warm tips bracket the central turquoise canopy.
    m.pair = True
    m.plate(.06, NAVY, [(.33, 2.26), (4.87, -1.44), (5, -2.28),
                        (2.8, -2.06), (.57, -1.23)], .35)
    m.plate(.16, SNOW, [(.62, 2.27), (4.78, -1.39), (4.93, -2.13),
                        (2.5, -1.42), (.7, -.53)], .23)
    m.plate(.2, RED, [(3.52, -.28), (4.78, -1.39), (4.93, -2.13), (3.76, -1.79)], .12)
    m.plate(.21, BLUE, [(1.2, .64), (3.16, -.92), (3.67, -1.64), (1.3, -.8)])
    m.plate(.23, RIM, [(2.45, 1.48), (2.72, -.04), (2.74, -1.78),
                       (2.36, -1.46), (2.31, .57)])
    m.pad(2.53, -.52, .27, 1.07, .31, NAVY)
    m.plate(.16, BLUE, [(.43, -.1), (3.63, -3.96), (3.54, -4.8), (.58, -2.5)], .23)
    m.plate(.23, SNOW, [(.64, -.33), (3.52, -3.88), (3.56, -4.34), (1.02, -2.03)])
    m.jet(1.18, -3.54, 1.05, .17, SUN)
    m.spine(1.18, .25, [(-2.93, .55, .41), (-2.59, .63, .46), (-1.52, .63, .55),
                        (.16, .52, .46), (1.41, .16, .1)], [STEEL, BLUE, SNOW, BLUE])
    m.vents(1.18, -1.02, .81, .49, .89, 3, RIM)
    m.spine(1.44, .6, [(-3.03, .1, .42), (-2.42, .14, .74), (-.73, .1, .04)], [RED, NAVY])
    m.pair = False
    m.spine(0, .24, [(-3.4, .18, .11), (-2.67, .47, .54), (-1.47, .78, .64),
                     (.49, .8, .54), (2.91, .39, .29), (3.47, .28, .22),
                     (4.8, .046, .05)], [RED, BLUE, NAVY, SNOW, BLUE, SNOW])
    m.glass(0, .18, .8, 1.19, 2.65)
    m.mark(0, -1.89, .934, .79, SNOW)


def dart(m):
    m.pair = True
    m.plate(.14, RUST, [(.43, 2.05), (4.16, .16), (5, -2.12), (1.1, -1.14)], .55)
    m.plate(.22, RED, [(.48, 2.28), (4.16, .16), (4.87, -1.68), (2.65, .07), (.6, .7)])
    m.plate(.28, SUN, [(2.58, 1), (3.15, .67), (4.18, -1.03), (3.13, -.32)])
    m.plate(.32, RED, [(.7, .5), (2.38, -1.7), (2.89, -4.2), (.46, -1.96)], .4)
    m.jet(1.06, -3.09, 1.42, .38, FIRE)
    m.pair = False
    m.spine(0, .23, [(-2.29, 1.41, .33), (-1.67, 1.5, .62), (.14, 1.18, .84),
                     (2.71, .5, .36), (4.2, .09, .16)], [IRON, RUST, RED, GOLD])
    m.glass(0, -.2, 1.03, 1.59, 2.56)


def manta(m):
    m.pair = True
    m.plate(.2, PLUM, [(.35, 1.16), (3.25, 1.66), (4.63, 3.3), (5, .11),
                       (3.24, -1.83), (.47, -2.51)], .48)
    m.plate(.31, ROSE, [(1.23, 1.01), (3.25, 1.66), (4.63, 3.3),
                         (4.87, .24), (3.89, -.43), (1.44, -.19)], .22)
    m.plate(.32, IRIS, [(1.52, -.47), (4.09, -.7), (3.23, -1.53), (1.44, -2.02)])
    m.plate(.34, SNOW, [(3.44, .64), (4.53, 2.75), (4.36, .75), (3.78, -.36)])
    m.jet(1.37, -3.3, 1.17, .24, ROSE)
    m.spine(1.34, .38, [(-2.49, .65, .29), (.01, .6, .49), (2.51, .24, .26)], [VIOLET, PLUM])
    m.pair = False
    m.spine(0, .48, [(-2.95, .21, .32), (-.41, 1.37, .75), (1.67, .88, .37),
                     (2.32, .17, .1)], [PLUM, ROSE, SNOW])
    m.glass(0, -.1, 1.19, 1.51, 1.99, RUST, GOLD, SUN)


def freighter(m, courier):
    # A shared airframe with either an open cargo bay or reinforced armoured wings.
    main, trim, flare = (GOLD, SNOW, AQUA) if courier else (RUST, FIRE, ROSE)
    m.pair = True
    m.plate(0, IRON, [(.42, 1.58), (4.05, 1.86), (5, .67), (4.5, -1.34), (.77, -1.96)], .53)
    m.plate(.2, main, [(1, .14), (5, .67), (4.5, -1.34), (1.1, -1.76)], .24)
    m.jet(2.76, -3.2, 1.61, .15, flare)
    m.spine(2.76, .25, [(-2.11, .85, .46), (-.88, .97, .71),
                       (1.55, .88, .69), (2.44, .58, .23)], [main, trim, main])
    m.vents(2.76, .15, .975, .91, 1.51, 4)
    m.pad(2.76, 1.44, .77, .29, .993, flare)
    if not courier:
        m.spine(4.13, .21, [(-1.82, .46, .23), (1.96, .47, .36),
                           (3.2, .26, .17)], [FIRE, INK])
        m.roundel(2.76, -1.43, .94, .62, IRON, 8)
        m.roundel(2.76, -1.43, 1, .39, ROSE, 8)
    m.pair = False
    m.spine(0, .3, [(-2.83, .87, .47), (-2.11, 1.63, .79),
                     (1.75, 1.64, .78), (3.2, .86, .21)], [IRON, main, trim])
    if courier:
        m.pad(0, -.04, 3.27, 3.52, 1.22, GOLD, .38)
        m.pad(0, -.04, 2.57, 2.84, 1.34, SEA)
        m.mark(0, .6, 1.44, 1.93, ICE)
        m.mark(0, -.42, 1.44, 1.93, ICE)
    else:
        m.glass(0, .03, 1.06, 2.19, 3.44, RUST, ROSE, SUN)


def albatross(m):
    """Broad rescue-orange hull, twin water skis and exposed lift fans."""
    m.pair = True
    m.plate(.07, IRON, [(.32, 1.31), (4.43, .84), (5, -.05), (4.84, -.87),
                        (2.7, -1.09), (.33, -.79)], .46)
    m.plate(.16, RUST, [(.41, .9), (4.6, .31), (4.63, -.74), (1, -1.03)], .22)
    m.plate(.23, FIRE, [(.46, 1.33), (4.43, .84), (4.89, -.02),
                        (4.55, -.18), (2.42, -.12), (.46, .22)])
    m.plate(.24, RED, [(3.51, -.18), (4.91, -.22), (4.8, -.81), (3.24, -.93)])
    m.plate(.26, SNOW, [(3.75, .86), (4.1, .82), (4.35, -.75), (3.94, -.74)])
    m.plate(.32, RED, [(.52, .55), (2.24, .57), (2.28, -.8), (.53, -.69)], .22)
    m.plate(.35, INK, [(.59, .38), (1.78, .41), (1.78, -.74), (.56, -.62)])
    m.vents(1.25, -.13, .414, .53, .89, 5, STEEL)
    m.jet(1.96, -2.06, .76, .18, AQUA)
    m.spine(1.96, .17, [(-1.63, .39, .26), (-.84, .45, .38), (-.66, .44, .39),
                        (.81, .45, .32), (1.42, .38, .3), (2.15, .26, .21),
                        (2.29, .14, .16)], [RUST, SNOW, RED, FIRE, IRON, GOLD])
    m.vents(1.96, .04, .572, .37, .72, 4, FIRE)
    m.pad(1.96, 1.74, .36, .32, .495, INK)
    m.pad(1.96, 1.86, .3, .14, .544, AQUA)
    m.spine(1.87, .4, [(-1.72, .07, .25), (-1.46, .08, .45),
                        (-.76, .07, .1)], [GOLD, RED])
    for radius, height, paint in ((.8, .26, RUST), (.712, .33, RIM), (.64, .39, INK)):
        m.roundel(3.01, .08, height, radius, paint, 20)
    m.spin(3.01, .08, .425, .57, 10, STEEL, .34, .31, -.31)
    m.roundel(3.01, .08, .47, .245, RED)
    m.roundel(3.01, .08, .53, .134, SUN)
    m.plate(.21, RED, [(.1, -1), (1.62, -2.07), (1.44, -2.44), (.19, -2.12)])
    m.jet(.41, -2.6, .74, .24, FIRE)
    m.pair = False
    m.spine(0, .26, [(-2.23, .73, .23), (-1.69, .87, .46), (-1.39, .94, .5),
                    (-.51, 1, .59), (.84, .85, .64), (1.45, .77, .54),
                    (1.91, .56, .36), (2.6, .19, .11)],
            [IRON, FIRE, RUST, RED, FIRE, SNOW, RED])
    m.glass(0, .67, .875, 1.17, 1.78)
    m.pad(0, -.89, 1.16, 1.47, .882, RUST, .24)
    m.vents(0, -.87, .94, .81, .93, 5, FIRE)
    m.mark(0, -1.7, .84, .68, SUN)


def twin_hulls(m):
    """A pair of long, forked silhouettes suspended from a luminous bridge."""
    m.pair = True
    m.plate(.01, PLUM, [(.03, .69), (2.08, .96), (4.97, -.94), (4.25, -1.36),
                         (2.2, -.93), (.05, -.64)], .33)
    m.plate(.09, SEA, [(0, .6), (2.43, .77), (2.43, -.5), (0, -.51)])
    for y in (-.29, .28):
        m.pad(1.22, y, 1.32, .15, .16, AQUA)
    m.pad(1.22, 0, .42, 1.21, .25, IRON, .25)
    m.pad(1.22, 0, .17, .73, .33, GOLD)
    m.plate(.16, VIOLET, [(2.27, .39), (3.4, .56), (4.54, 1.65), (5, -.92),
                           (3.31, -1.47), (2.27, -.9)], .34)
    m.plate(.23, PLUM, [(2.9, -.73), (4.68, .57), (4.89, -.89), (3.43, -1.34)])
    m.plate(.25, IRIS, [(3.03, .53), (4.48, 1.56), (4.53, .89), (3.27, -.29)])
    m.plate(.28, GOLD, [(4.03, .56), (4.36, 1.07), (4.44, .57), (3.7, -.34)])
    m.plate(.29, VIOLET, [(2.43, -.75), (3.63, -.89), (4.12, -2.21), (2.46, -1.52)])
    m.plate(.33, AQUA, [(3.37, -1.04), (3.65, -1.2), (3.93, -1.91), (3.55, -1.51)])
    m.plate(.19, IRIS, [(1.52, -.05), (2.4, -.43), (.93, -2.24), (.77, -1.78)], .38)
    m.jet(2.26, -2.9, 1.05, .19)
    m.spine(2.26, .25, [(-2.16, .58, .34), (-1.96, .64, .36), (-1.62, .74, .34),
                        (-.43, .8, .49), (.45, .9, .53), (1.61, .76, .44),
                        (2.41, .55, .3), (2.9, .24, .12)],
            [STEEL, GOLD, PLUM, VIOLET, PLUM, VIOLET, IRIS])
    m.spine(1.56, .38, [(-1.1, .19, .21), (.81, .25, .22), (2.46, .09, .11)], [IRIS, GOLD])
    m.spine(3, .39, [(-1.67, .18, .28), (.64, .26, .24), (2.26, .12, .09)], [VIOLET, IRIS])
    m.glass(2.26, 1.23, .72, .81, 1.68)
    m.vents(2.26, -1.4, .765, .69, .91, 5, VIOLET)
    m.roundel(2.26, -.23, .79, .65, INK, 16, .28)
    m.spin(2.26, -.23, .84, .59, 8, IRIS)
    m.roundel(2.26, -.23, .86, .37, AQUA, 8)
    m.roundel(2.26, -.23, .94, .19, ICE, 8)
    m.pair = False
    m.roundel(0, 0, .36, .95, PLUM, 12, .35)
    m.roundel(0, 0, .44, .76, INK)
    m.spin(0, 0, .514, .87, 6, GOLD, .19, .69)
    m.spin(0, 0, .54, .53, 8, AQUA, .25, .35, .28)
    m.roundel(0, 0, .58, .24, ICE, 8)


def corona(m):
    """Interleaved feathers and broken concentric bands orbit the reactor lens."""
    m.pair = True
    m.plate(.03, INK, [(.29, 1.06), (1.91, 1.88), (4.6, .45),
                        (4.36, -.46), (1.28, -1.52), (.33, -1.24)], .46)
    # Fingers bound in dark alloy under ceramic outer shells.
    for n, (x, y, tip_x, tip_y, w) in enumerate(((1.32, .93, 2.51, 2.8, .64),
                                               (1.93, .63, 4.16, 2.06, .67),
                                               (2.06, .07, 5, .56, .72),
                                               (2.18, -.48, 4.51, -1.24, .64),
                                               (1.48, -.93, 3.24, -2.56, .71))):
        dx, dy = tip_x-x, tip_y-y

        def at(t, s):
            return (x+t*dx - s*w*dy/2.6, y+t*dy + s*w*dx/2.6)

        z = .17 + n*.031
        m.plate(z, IRON, [at(0, .48), at(.68, .42), at(1, 0), at(.71, -.49), at(0, -.57)], .31)
        m.plate(z+.1, SNOW, [at(.17, .41), at(.6, .37), at(.91, .07),
                             at(.59, -.24), at(.36, -.44)], .13)
        m.plate(z+.13, GOLD, [at(.59, -.24), at(.91, .07), at(.99, 0), at(.705, -.45)])
        m.plate(z+.14, INK, [at(.24, .1), at(.68, .03), at(.37, -.18)])
        m.plate(z+.16, RED, [at(.34, .046), at(.56, .03), at(.39, -.08)], .04, 1)
    m.jet(1.25, -2.47, .94, .14, GOLD)
    m.spine(1.25, .25, [(-1.87, .46, .32), (-1.7, .51, .38),
                        (-.28, .82, .43), (.69, .79, .42), (1.57, .51, .32),
                        (2.36, .11, .19)], [GOLD, INK, IRON, SNOW, GOLD])
    m.spine(1.85, .38, [(-1.64, .11, .19), (.01, .42, .4), (.94, .19, .3)], [RIM, SNOW])
    m.vents(1.32, -1.14, .69, .43, .77, 4, GOLD)
    m.roundel(1.75, .22, .85, .49, GOLD, 8, .23)
    m.roundel(1.75, .22, .9, .4, INK, 8)
    m.roundel(1.75, .22, .94, .24, RED, 8)
    m.roundel(1.75, .22, 1.02, .14, SUN, 8)
    m.pair = False
    m.jet(0, -2.8, 1.18, .13, FIRE)
    m.spine(0, .25, [(-2.06, .64, .39), (-1.28, .99, .46), (.5, 1.41, .48),
                     (1.83, .73, .58), (2.37, .34, .35), (2.8, .05, .09)],
            [IRON, GOLD, INK, SNOW, GOLD])
    m.mark(0, 1.89, .854, .91, RUST)
    m.roundel(0, 0, .81, 1.51, INK, 24, .38)
    m.spin(0, 0, .88, 1.51, 12, GOLD, .13, .84, .13)
    m.spin(0, 0, .91, 1.19, 16, SNOW, .37, .85)
    m.roundel(0, 0, .94, .95, RUST, 20)
    m.spin(0, 0, 1.02, .85, 10, RED, .1, .65, .23)
    m.roundel(0, 0, 1.11, .64, FIRE, 16, .18)
    m.roundel(0, 0, 1.19, .45, GOLD, 16, .14)
    m.roundel(0, 0, 1.25, .32, SUN, 12)


FLEET = (
    ("Hero", hero), ("Dart", dart), ("Manta", manta),
    ("Bulwark", lambda m: freighter(m, False)), ("Supply", lambda m: freighter(m, True)),
    ("Boss1", albatross), ("Boss2", twin_hulls), ("Boss3", corona)
)


def build(scene):
    """Return eight unparented objects. One shared material, one draw per instance."""
    mat = bpy.data.materials.new("CloudRun • enamel")
    mat.use_nodes = True
    graph = mat.node_tree
    shader = next(n for n in graph.nodes if n.type == 'BSDF_PRINCIPLED')
    shader.inputs['Metallic'].default_value = .13
    shader.inputs['Roughness'].default_value = .38
    vertex = graph.nodes.new("ShaderNodeVertexColor")
    vertex.layer_name = "COLOR_0"
    vertex.location = shader.location.x-280, shader.location.y
    graph.links.new(vertex.outputs["Color"], shader.inputs["Base Color"])
    pieces = []
    for i, (name, draw) in enumerate(FLEET):
        model = Hull()
        draw(model)
        mesh = bpy.data.meshes.new("Airframe • " + name)
        mesh.from_pydata(model.verts, [], model.faces)
        mesh.update()
        mesh.materials.append(mat)
        colors = mesh.color_attributes.new(name="COLOR_0", type='BYTE_COLOR', domain='CORNER')
        table = {}
        rgba = []
        for ids, paint in zip(model.faces, model.paints):
            if paint not in table:
                c, ratio = paint
                table[paint] = [linear(c >> k & 255) * ratio for k in (16, 8, 0)] + [1]
            rgba.extend(table[paint] * len(ids))
        colors.data.foreach_set("color", rgba)
        mesh.color_attributes.active_color = colors
        obj = bpy.data.objects.new(name, mesh)
        obj.location = ((i % 4 - 1.5) * 12, (i // 4 - .5) * 12, 0)
        scene.collection.objects.link(obj)
        pieces.append(obj)
    return pieces
