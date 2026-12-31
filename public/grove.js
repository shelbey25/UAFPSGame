import * as T from './three.module.js'
import { rng } from './random.js'
import { texture } from './materials.js'

// Small twigs and leaves are alpha-tested. Branch and trunk forks are solid mesh.
function branchTexture() {
  const rnd = rng(227)
  const map = texture(512, 512, (g) => {
    function sprig(x, y, a, size, depth) {
      const u = x + Math.cos(a) * size,
        v = y + Math.sin(a) * size
      g.strokeStyle = '#534536'
      g.lineWidth = depth * 1.16 + 1.4
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(u, v)
      g.stroke()
      if (depth) {
        for (let k = 0; k < 5; k++) {
          const t = 0.25 + k * 0.18
          sprig(
            x + (u - x) * t,
            y + (v - y) * t,
            a + (k === 4 ? 0 : (k % 2 ? 1 : -1) * (0.48 + rnd() * 0.67)),
            size * (0.43 + rnd() * 0.25),
            depth - 1,
          )
        }
      } else
        for (let k = 0; k < 10; k++) {
          const t = rnd(),
            b = a + (k % 2 ? 1 : -1) * (0.3 + 1.3 * rnd())
          g.save()
          g.translate(x + (u - x) * t, y + (v - y) * t)
          g.rotate(b)
          const l = 9 + rnd() * 18,
            w = l * (0.29 + 0.26 * rnd()),
            light = 40 + rnd() * 58
          g.fillStyle = 'hsl(' + (51 + rnd() * 32) + ',24%,' + light + '%)'
          g.beginPath()
          g.moveTo(0, 0)
          g.quadraticCurveTo(l * 0.55, -w, l, 0)
          g.quadraticCurveTo(l * 0.5, w, 0, 0)
          g.fill()
          g.fillStyle = '#35270a33'
          g.beginPath()
          g.moveTo(0, 0)
          g.quadraticCurveTo(l * 0.55, -w, l, 0)
          g.fill()
          g.restore()
        }
    }
    for (let i = 0; i < 10; i++) sprig(256, 251, i * 0.6283, 87 + rnd() * 28, 2)
  })
  map.anisotropy = 2
  return map
}
const limb = new T.CylinderGeometry(0.31, 0.51, 1, 7, 1, true)
const trunk = new T.CylinderGeometry(0.34, 0.54, 1, 15, 3, true)
const plane = new T.PlaneGeometry(1, 1)
export function vegetation(scene, quad) {
  const rand = rng(83)
  const crowns = [],
    clipped = [],
    blades = [],
    litter = [],
    update = []
  const oak = quad
    ? [0x829437, 0x809434, 0x6b8b32, 0x61792c, 0x538031, 0x72853a, 0x899338, 0x9b9934]
    : [0x94a645, 0xab9c37, 0xc89735, 0x9b9136, 0xcc6e25, 0x95a748, 0x748c33, 0xafbc51]
  const temp = new T.Object3D()
  function segment(b, start, end, diameter, main = false) {
    const dir = end.clone().sub(start),
      len = dir.length(),
      mid = start.clone().lerp(end, 0.5)
    const euler = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()),
      'YXZ',
    )
    b.add(
      main ? trunk : limb,
      mid.x,
      mid.y,
      mid.z,
      diameter,
      len * 1.09,
      diameter,
      0xccc3b3,
      'bark',
      euler.y,
      euler.x,
      euler.z,
    )
  }
  function sprout(point, sz, c, a, r) {
    const color = new T.Color(c)
    const exposure = 0.65 + 0.54 * (point.y / 12) + 0.18 * Math.sin(a)
    for (let k = 0; k < r; k++) {
      const rot = a + rand() * 6.28,
        rad = sz * rand() * 0.35
      const x = point.x + rad * Math.cos(rot),
        y = point.y + sz * (rand() - 0.53) * 0.86,
        z = point.z + rad * Math.sin(rot)
      const scale = sz * (0.79 + 0.45 * rand())
      const l = color.clone().multiplyScalar(exposure * (0.58 + rand() * 0.76))
      crowns.push([x, y, z, scale, scale * 0.97, l, rand() * 6.28, (rand() - 0.5) * 1.98, rand() * 6.28])
    }
  }
  function tree(b, x, z, age = 1) {
    const far = Math.abs(x) > 195 || z < -245 || z > 60
    const height = (6.9 + rand() * 3.85) * age,
      rad = (3.1 + rand() * 1.94) * age,
      tone = oak[Math.floor(rand() * oak.length)]
    const base = new T.Vector3(x, -0.06, z)
    const fork = base.clone().add(new T.Vector3(rand() * 0.51 - 0.26, height * 0.37, rand() * 0.54 - 0.27))
    segment(b, base, fork, 0.82, true)
    const tip = fork.clone().add(new T.Vector3(rand() - 0.5, height * 0.42, rand() - 0.5))
    segment(b, fork, tip, 0.52, true)
    for (let i = 0; i < (far ? 6 : 10); i++) {
      const a = i * 2.39 + x,
        len = rad * (0.52 + rand() * 0.48),
        dx = Math.cos(a),
        dz = Math.sin(a)
      const p = fork.clone().lerp(tip, i / 11)
      const y = height * (0.67 + i * 0.035 + rand() * 0.11)
      const t = new T.Vector3(x + dx * len, y, z + dz * len),
        v = p.clone().lerp(t, 0.6)
      v.y -= 0.48
      segment(b, p, v, 0.32 - i * 0.013)
      segment(b, v, t, 0.187 - i * 0.006)
      sprout(t, (far ? 4 : 3.5) * age, tone, a, far ? 5 : 7)
      if (!far) {
        const u = t.clone().add(new T.Vector3(-dz * 1.32, 0.36 + rand() * 0.94, dx * 1.32))
        segment(b, v, u, 0.115)
        sprout(u, 2.76 * age, tone, a, 5)
        sprout(v, 2.36 * age, tone, a, 4)
      }
    }
    sprout(tip, 4.4 * age, tone, 1, far ? 4 : 7)
    if (far) return
    for (let j = 0; j < 6; j++) {
      const a = j * 1.047
      segment(
        b,
        new T.Vector3(x, 0.6, z),
        new T.Vector3(x + Math.sin(a) * 0.79, -0.12, z + Math.cos(a) * 0.79),
        0.26,
      )
    }
    for (let i = 0; i < 89; i++) {
      const a = rand() * 6.28,
        r = rand() * 5.95,
        l = 0.065 + rand() * 0.12
      litter.push([
        x + Math.sin(a) * r,
        0.038 + rand() * 0.006,
        z + Math.cos(a) * r,
        l,
        l * 0.57,
        new T.Color([0x622c18, 0x804621, 0x92632f, 0x5d3a1e][i % 4]),
        a,
        -1.57,
        0,
      ])
    }
  }
  function hedge(x, y, z, w, d) {
    const n = Math.ceil(Math.max(w, d) * 6)
    for (let i = 0; i < n; i++) {
      const p = new T.Vector3(x + (rand() - 0.5) * w, y - 0.12 - rand() * 0.69, z + (rand() - 0.5) * d)
      sprout(p, 1.04, 0x758c38, rand() * 6.28, 2)
    }
  }
  // Clipped bushes: a mound on the ground, a ball higher up, or a cone if it is much taller than wide. Their twigs lie
  // flat against the surface. They have luck of their own, so nothing else on campus changes with them.
  const pruner = rng(417)
  function bush(x, z, r, h, y = 0) {
    const cone = h > 3 * r,
      size = cone ? 0.36 : 0.13 + 0.32 * r,
      n = Math.round((cone ? 26 : 34) * ((r * h) / size ** 2) * 0.42)
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + pruner() * 0.4,
        f = (i + 0.5) / n
      // How far up its height this twig is, how far out, and how far the surface leans back there
      const s = y ? 2 * f - 1 : 1.45 * f - 0.45,
        up = cone ? 1 - Math.sqrt(1 - f) : y ? (1 + s) / 2 : 0.38 + 0.62 * s,
        wide = cone ? 1 - up : Math.sqrt(1 - s * s),
        lean = cone ? 0.24 : Math.asin(s)
      const light = (0.62 + 0.4 * up) * (0.7 + 0.6 * pruner()),
        scale = size * (0.8 + 0.4 * pruner()),
        out = r * wide * 0.96
      clipped.push([
        x + Math.cos(a) * out,
        y + Math.max(0.05, h * up * 0.97),
        z + Math.sin(a) * out,
        scale,
        scale,
        new T.Color(cone ? 0x66823a : 0x7f9c45).multiplyScalar(light),
        Math.PI / 2 - a + (pruner() - 0.5) * 0.7,
        -lean + (pruner() - 0.5) * 0.7,
        pruner() * 6.28,
      ])
    }
  }
  function instances(data, geo, material, cast) {
    if (!data.length) return
    const mesh = new T.InstancedMesh(geo, material, data.length)
    data.forEach(([x, y, z, w, h, c, ry, rx, rz], i) => {
      temp.position.set(x, y, z)
      temp.rotation.set(rx, ry, rz, 'YXZ')
      temp.scale.set(w, h, w)
      temp.updateMatrix()
      mesh.setMatrixAt(i, temp.matrix)
      mesh.setColorAt(i, c)
    })
    mesh.castShadow = cast
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    scene.add(mesh)
    return mesh
  }
  function build() {
    const map = branchTexture()
    const breeze = { value: 0 }
    const leaves = new T.MeshBasicMaterial({ map, side: T.DoubleSide, alphaTest: 0.42 })
    leaves.onBeforeCompile = (shader) => {
      shader.uniforms.clock = breeze
      shader.vertexShader =
        'uniform float clock; varying float lightness;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec3 root=instanceMatrix[3].xyz;
          float wind=sin(clock*1.34+root.x*.64+root.z*.32)*.033;
          transformed.x+=wind*length(position.xy);
          lightness=clamp(.37+min(14.,root.y)*.048+position.y*.31+dot(normalize(instanceMatrix[2].xyz),vec3(-.82,.25,.27))*.33,.24,1.36);
        `,
        )
      shader.fragmentShader =
        'varying float lightness;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        outgoingLight*=mix(vec3(.16,.24,.37),vec3(1.38,1.21,.73),lightness*lightness*.65);
        #include <opaque_fragment>
      `,
        )
    }
    // The camera only needs nearby grass. Thin out branch cards for distant trees.
    function partition(data, geo, material, cast, range, luck = rand) {
      const groups = new Map()
      for (const d of data) {
        const key = Math.floor(d[0] / 38) + 32 * Math.floor(d[2] / 38)
        if (!groups.has(key)) groups.set(key, [])
        groups.get(key).push(d)
      }
      for (const batch of groups.values()) {
        if (cast)
          for (let j = 1; j < batch.length; j++) {
            const i = Math.floor(luck() * (j + 1))
            ;[batch[j], batch[i]] = [batch[i], batch[j]]
          }
        const o = instances(batch, geo, material, cast)
        o.computeBoundingBox()
        o.boundingBox.expandByScalar(0.55) // Allow the tips to move in the wind.
        update.push({ o, center: o.boundingSphere.center, count: o.count, range })
      }
    }
    const spray = new T.PlaneGeometry(1, 1, 2, 2)
    const attr = spray.attributes.position
    for (let i = 0; i < attr.count; i++) attr.setZ(i, 0.23 - 0.62 * (attr.getX(i) ** 2 + attr.getY(i) ** 2))
    partition(crowns, spray, leaves, true, 230)
    partition(clipped, spray, leaves, true, 120, pruner)
    const petal = new T.CircleGeometry(0.48, 6)
    partition(litter, petal, new T.MeshBasicMaterial({ side: T.DoubleSide }), false, 48)
    for (let i = 0; i < 51000; i++) {
      const x = (rand() * 2 - 1) * 195,
        z = (rand() * 2 - 1) * 139 - 95
      if (quad(x, z, 0.12) || x * x + z * z < 96) continue
      const h = 0.053 + rand() * 0.067
      blades.push([
        x,
        h * 0.4,
        z,
        0.34,
        h,
        new T.Color((quad ? [0x566222, 0x626c2a, 0x444e1e] : [0x686c2b, 0x7d7437, 0x606324])[i % 3]),
        rand() * 6.28,
        rand() * 0.32,
        0,
      ])
    }
    const grass = texture(128, 64, (g) => {
      for (let i = 0; i < 65; i++) {
        g.fillStyle = 'hsl(55,21%,' + (45 + rand() * 53) + '%)'
        const x = rand() * 128
        g.beginPath()
        g.moveTo(x, 64)
        g.lineTo(x + rand() * 22 - 11, rand() * 51)
        g.lineTo(x + 3, 64)
        g.fill()
      }
    })
    partition(
      blades,
      plane,
      new T.MeshBasicMaterial({ map: grass, alphaTest: 0.5, side: T.DoubleSide }),
      false,
      46,
    )
    return (time, eye, test) => {
      breeze.value = time
      for (const { o, center, count, range } of update) {
        const d = center.distanceTo(eye)
        o.visible = test ? d < range && test(o.boundingBox) : o.castShadow && d < 255
        o.count = d < 85 ? count : Math.ceil(count * 0.62)
      }
    }
  }
  return { tree, hedge, bush, build }
}
