// The flooded village as a live three.js scene: reflective water, people who move, weather.
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Part, WET, person, animatePerson, boat, lanternBody, palm, banana, tree, goods } from "./kit.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 11;
const rand = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = list => list[Math.floor(rand(0, list.length))];

export const POSKO = { sukamaju: V(-11.5, 0, -4.5), alikhlas: V(0.6, 0, -13.5), cibening: V(11.3, 0, -3) };
export const light = { sukamaju: 0.7, alikhlas: 0.7, cibening: 0.7, boat: 1, dawn: 0 };

const std = (color, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  wall: std(0x8c7c66), wall2: std(0x3f6164), white: std(0xc9c6bb, 0.7), clay: std(0x7d4a35, 0.8), zinc: std(0x6d7a80, 0.45, 0.55),
  wood: std(0x5a3a22), earth: std(0x3a2d20, 1), leaf: new THREE.MeshStandardMaterial({ color: 0x1d4a2a, roughness: 0.7, side: THREE.DoubleSide }),
  tarp: new THREE.MeshStandardMaterial({ color: 0x1f5fc4, roughness: 0.45, side: THREE.DoubleSide }), glass: std(0x10161c, 0.2),
  dome: std(0x1f7a60, 0.62, 0.15), skin: std(0xb67a53, 0.8), hair: std(0x14100d, 0.6), rubber: std(0xc4521e, 0.6),
};

function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}
const box = (p, w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, p, x, y, z);
const cyl = (p, r1, r2, h, m, x, y, z, s = 8) => mesh(new THREE.CylinderGeometry(r1, r2, h, s), m, p, x, y, z);
const ball = (p, r, m, x, y, z, s = 16) => mesh(new THREE.SphereGeometry(r, s, s * 0.75), m, p, x, y, z);
const joint = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

/** A hipped or gabled roof: two slopes and two ends. */
function roof(parent, w, d, rise, ridge, material, x, y, z) {
  const W = w / 2, D = d / 2, R = ridge / 2;
  const p = [[-W, 0, D], [W, 0, D], [W, 0, -D], [-W, 0, -D], [-R, rise, 0], [R, rise, 0]];
  const faces = [0, 1, 5, 0, 5, 4, 2, 3, 4, 2, 4, 5, 1, 2, 5, 3, 0, 4];
  const g = new THREE.BufferGeometry().setFromPoints(faces.map(i => V(...p[i])));
  g.computeVertexNormals();
  const m = material.clone(); m.side = THREE.DoubleSide; m.flatShading = true;
  const object = mesh(g, m, parent, x, y, z);
  const seams = [];
  for (let sx = -W; sx <= W + 0.01; sx += 0.34) {
    const top = Math.max(-R, Math.min(R, sx));
    for (const side of [1, -1]) seams.push(new THREE.TubeGeometry(new THREE.LineCurve3(V(sx, 0.03, side * D), V(top, rise + 0.03, 0)), 1, 0.028, 4));
  }
  mesh(mergeGeometries(seams), material, parent, x, y, z);
  return object;
}

const WATER_SHADER = {
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, dawn: { value: 0 }, sources: { value: [] } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vWorld;
    void main(){ vUv = textureMatrix*vec4(position,1.); vWorld = (modelMatrix*vec4(position,1.)).xyz;
      gl_Position = projectionMatrix*viewMatrix*vec4(vWorld,1.); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float time, dawn; uniform vec4 sources[10];
    varying vec4 vUv; varying vec3 vWorld;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    float wave(vec2 p){ return noise(p*vec2(.55,.9)+vec2(time*.35,time*.55))*.6 + noise(p*1.7-vec2(time*.7,-time*.25))*.28
      + noise(p*4.1+vec2(-time*.9,time*1.1))*.12; }
    float rainRings(vec2 p, float scale, float speed){
      float total = 0.;
      vec2 base = floor(p*scale);
      for(int ox=0; ox<=1; ox++) for(int oz=0; oz<=1; oz++){
        vec2 c = base + vec2(float(ox), float(oz)) - step(fract(p*scale), vec2(.5));
        float h = hash(c), age = fract(time*speed*(.7+h*.6) + h*7.);
        vec2 centre = c + .5 + (vec2(hash(c+1.7), hash(c+4.2))-.5)*.6;
        float r = length(p*scale - centre), front = age*.62;
        float ring = sin((r-front)*42.)*exp(-pow((r-front)*13.,2.)) + .55*sin((r-front*.55)*48.)*exp(-pow((r-front*.55)*17.,2.));
        total += ring*(1.-age)*(1.-age)*step(.22,h);
      }
      return total; }
    float surface(vec2 p){
      float h = wave(p)*.2 + (1.-dawn)*(rainRings(p,1.15,.95)*.02 + rainRings(p+17.3,2.2,1.3)*.011 + rainRings(p+41.7,3.9,1.7)*.006);
      for(int i=0;i<10;i++){ vec4 s=sources[i]; float r=length(p-s.xy);
        h += s.z*sin(r*7.-time*5.)*exp(-r*.75)*smoothstep(.3,1.1,r)*.05; }
      return h; }
    void main(){
      vec2 p = vWorld.xz; float e = .028;
      float h = surface(p);
      vec3 n = normalize(vec3(-(surface(p+vec2(e,0.))-h)/e, 1., -(surface(p+vec2(0.,e))-h)/e));
      vec3 view = normalize(cameraPosition - vWorld);
      float fresnel = .04 + .96*pow(1.-max(dot(n,view),0.),4.);
      vec4 uv = vUv; uv.xy += n.xz*vec2(.9,1.6)*uv.w*.055;
      vec3 mirror = texture2DProj(tDiffuse, uv).rgb * .46;
      float stretch = uv.w*.012*(.4+noise(p*3.+time));
      mirror += texture2DProj(tDiffuse, uv + vec4(0., stretch, 0., 0.)).rgb*.2 + texture2DProj(tDiffuse, uv - vec4(0., stretch, 0., 0.)).rgb*.2
        + texture2DProj(tDiffuse, uv + vec4(0., stretch*2.4, 0., 0.)).rgb*.14;
      vec3 deep = mix(vec3(.004,.011,.014), vec3(.05,.05,.045), dawn);
      vec3 col = mix(deep, mirror, clamp(fresnel*2.4+.22, 0., .92));
      vec3 moon = normalize(vec3(-.5,.55,-.65));
      col += vec3(.35,.5,.7)*pow(max(dot(reflect(-view,n),moon),0.),180.)*.55;
      float dist = length(cameraPosition - vWorld);
      col = mix(col, mix(vec3(.011,.02,.034), vec3(.23,.17,.14), dawn), smoothstep(35.,110.,dist));
      gl_FragColor = vec4(col,1.);
    }`,
};

const SKY = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { time: { value: 0 }, dawn: { value: 0 }, flash: { value: 0 } },
  vertexShader: `varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float time,dawn,flash; varying vec3 d;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    void main(){
      float y=max(d.y,0.);
      vec3 night = mix(vec3(.052,.078,.11), vec3(.004,.009,.026), smoothstep(0.,.34,y));
      vec3 morning = mix(vec3(.85,.42,.2), vec3(.07,.13,.26), smoothstep(0.,.3,y));
      vec3 c = mix(night, morning, dawn);
      vec2 q = vec2(atan(d.x,-d.z)*2.6 + time*.012, y*13.);
      float cloud = smoothstep(.45,.85, noise(q)*.6 + noise(q*2.7 - time*.02)*.4);
      c = mix(c, c*.45 + mix(vec3(.012,.018,.03), vec3(.3,.12,.1), dawn), cloud*.75);
      vec2 s = vec2(atan(d.x,-d.z), d.y)*190.;
      c += vec3(.8,.85,1.)*step(.9965,hash(floor(s)))*smoothstep(.32,.0,length(fract(s)-.5))*(1.-cloud)*(1.-dawn)*(.6+.4*sin(time*2.+hash(floor(s))*30.));
      float moon = dot(d, normalize(vec3(-.42,.2,-.88)));
      c += vec3(.7,.78,.9)*(smoothstep(.99955,.99975,moon)*1.2 + pow(max(moon,0.),300.)*.18)*(1.-dawn);
      c += flash*vec3(.25,.3,.45)*(.3+cloud);
      gl_FragColor=vec4(c,1.);
    }`,
});

// The scene draws about 30 times a second: the page stays open for a long time, and 60 only adds heat.
// A little under 1/30 s, so a frame that comes slightly early is not skipped.
const FRAME_GAP = 0.028;

export function createWorld(canvas, still) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x0c1626, 0.012);
  const camera = new THREE.PerspectiveCamera(35, 1.6, 0.5, 600);
  mesh(new THREE.SphereGeometry(400, 48, 24), SKY, scene);
  const hemi = new THREE.HemisphereLight(0x5b7cae, 0x1a130c, 1.0), moon = new THREE.DirectionalLight(0x93b4ff, 0.9);
  moon.position.set(-20, 30, 10); scene.add(hemi, moon);

  const people = [], swayers = [], floaters = [];
  const lamps = { sukamaju: [], alikhlas: [], cibening: [], boat: [] };
  const glowTexture = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,226,180,1)"); r.addColorStop(0.18, "rgba(255,170,80,.45)"); r.addColorStop(1, "rgba(255,140,50,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glow = (group, parent, object, strength) => {
    object.material = new THREE.MeshStandardMaterial({ color: 0x1a120a, emissive: 0xff9a3c, emissiveIntensity: strength });
    lamps[group].push({ material: object.material, strength }); return object;
  };
  const lantern = (group, parent, x, y, z, power = 9) => {
    lanternBody(parent, x, y, z);
    const flame = glow(group, parent, ball(parent, 0.058, M.wood, x, y - 0.01, z, 12), 7); flame.scale.y = 1.35;
    const l = new THREE.PointLight(0xffa24a, power, 11, 1.6); l.position.set(x, y - 0.2, z + 0.14); parent.add(l);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(x, y, z); halo.scale.setScalar(1.5); parent.add(halo);
    lamps[group].push({ light: l, power, halo: halo.material, flame });
  };
  const add = (parent, options) => { const p = person(parent, options); people.push(p); return p; };

  const mound = (parent, rx, rz) => {
    const g = new THREE.CylinderGeometry(1, 1.22, 0.6, 36, 1);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const a = Math.atan2(pos.getZ(i), pos.getX(i)), k = 1 + 0.07 * Math.sin(a * 3) + 0.05 * Math.sin(a * 7); pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k); }
    g.computeVertexNormals();
    mesh(g, M.earth, parent, 0, 0.02, 0.5).scale.set(rx, 1, rz);
  };
  const tent = (group, parent, x, z, turn) => {
    const g = joint(parent, x, 0.32, z); g.rotation.y = turn;
    roof(g, 2.3, 1.8, 0.7, 2.3, M.tarp, 0, 1.55, 0);
    for (const sx of [-1.05, 1.05]) for (const sz of [-0.8, 0.8]) cyl(g, 0.03, 0.03, 1.6, M.wood, sx, 0.8, sz);
    lantern(group, g, 0, 1.6, 0, 6);
    for (let i = 0; i < 3; i++) add(g, { x: -0.65 + i * 0.65, z: rand(-0.3, 0.2), sit: true, scale: 0.9, turn: rand(-0.6, 0.6), act: i === 1 ? "talk" : "idle" });
  };

  // Balai desa: open pavilion under a two-step roof
  {
    const g = joint(scene, POSKO.sukamaju.x, 0, POSKO.sukamaju.z); mound(g, 5, 3.6);
    box(g, 5.6, 0.3, 3.6, M.wall, 0, 0.46, 0); box(g, 5.4, 1.95, 0.1, M.wall, 0, 1.55, -1.75);
    for (let i = 0; i < 6; i++) for (const z of [-1.6, 1.6]) box(g, 0.13, 1.95, 0.13, M.wood, -2.55 + i * 1.02, 1.55, z);
    roof(g, 6.7, 4.7, 0.85, 4.2, M.clay, 0, 2.5, 0); roof(g, 3.9, 2.4, 1, 1.6, M.clay, 0, 3.22, 0);
    for (const x of [-1.7, 0, 1.7]) lantern("sukamaju", g, x, 2.15, 0.5, 11);
    for (let i = 0; i < 7; i++) add(g, { x: -2.2 + i * 0.73, y: 0.6, z: rand(-0.9, 0.7), sit: rand() < 0.6, scale: rand(0.75, 1), turn: rand(-0.8, 0.8), act: pick(["idle", "talk", "idle"]) });
    add(g, { x: -3.2, y: 0.32, z: 2.6, act: "carry", turn: 1.3 }).walk = { from: -3.2, to: 1.2 };
    tent("sukamaju", g, 3.3, 2.2, 0.25);
  }
  // Masjid: white walls, lit arches, dome and minaret
  {
    const g = joint(scene, POSKO.alikhlas.x, 0, POSKO.alikhlas.z); mound(g, 4.6, 3.5);
    box(g, 4.2, 2.6, 3.2, M.white, 0, 1.64, 0); box(g, 4.5, 0.2, 3.5, M.wall2, 0, 3.02, 0); box(g, 2.3, 0.55, 2, M.white, 0, 3.34, 0);
    ball(g, 1.12, M.dome, 0, 3.6, 0, 40); cyl(g, 0.02, 0.03, 0.6, M.zinc, 0, 4.95, 0);
    for (const x of [-1.35, 0, 1.35]) { glow("alikhlas", g, box(g, 0.75, 1.3, 0.06, M.wood, x, 1.09, 1.62), 2.2); const a = mesh(new THREE.CircleGeometry(0.375, 24, 0, Math.PI), M.wood, g, x, 1.74, 1.66); glow("alikhlas", g, a, 2.2); }
    for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) glow("alikhlas", g, box(g, 0.3, 0.3, 0.05, M.wood, x, 2.49, 1.62), 1.8);
    box(g, 0.65, 4.8, 0.65, M.white, -3, 2.7, 0); box(g, 0.95, 0.14, 0.95, M.wall2, -3, 5.2, 0); ball(g, 0.34, M.dome, -3, 5.5, 0);
    glow("alikhlas", g, box(g, 0.2, 0.5, 0.05, M.wood, -3, 4.6, 0.34), 3);
    for (let i = 0; i < 5; i++) add(g, { x: -1.6 + i * 0.8, y: 0.32, z: 2.4 + rand(-0.3, 0.3), sit: i % 2 === 0, scale: rand(0.8, 1), turn: rand(-1, 1), act: i === 3 ? "talk" : "idle" });
    lantern("alikhlas", g, 2.4, 1.95, 2.1, 10); cyl(g, 0.04, 0.04, 1.7, M.wood, 2.4, 1.15, 2.1);
  }
  // School: long classroom block with a verandah and the flag
  let flag;
  {
    const g = joint(scene, POSKO.cibening.x, 0, POSKO.cibening.z); mound(g, 5.3, 3.6);
    box(g, 6.6, 2.1, 2.4, M.wall, 0, 1.39, -0.4); box(g, 6.64, 0.9, 2.44, M.wall2, 0, 0.8, -0.4);
    roof(g, 7.2, 3, 1.1, 7.2, M.zinc, 0, 2.45, -0.4);
    for (const x of [-2.6, -1.5, 0.2, 1.3, 2.7]) { glow("cibening", g, box(g, 0.8, 0.75, 0.05, M.wood, x, 1.55, 0.82), 1.8); box(g, 0.05, 0.75, 0.04, M.wood, x, 1.55, 0.86); box(g, 0.8, 0.05, 0.04, M.wood, x, 1.55, 0.86); }
    glow("cibening", g, box(g, 0.55, 1.5, 0.05, M.wood, -0.65, 1.09, 0.82), 1.2);
    box(g, 7, 0.07, 1.25, M.zinc, 0, 2.2, 1.4).rotation.x = 0.3;
    for (let i = 0; i < 7; i++) box(g, 0.09, 1.66, 0.09, M.wood, -3.4 + i * 1.133, 1.17, 1.9);
    for (const x of [-2.2, 1.9]) lantern("cibening", g, x, 1.8, 1.5, 9);
    for (let i = 0; i < 6; i++) add(g, { x: -2.2 + i * 0.85, y: 0.32, z: 2.35 + rand(-0.3, 0.3), sit: i % 2 === 1, scale: rand(0.72, 1), turn: rand(-1, 1), act: i === 4 ? "wave" : i % 3 === 0 ? "talk" : "idle" });
    cyl(g, 0.035, 0.035, 4.4, M.zinc, -4.1, 2.5, 1.8);
    flag = mesh(new THREE.PlaneGeometry(1.25, 0.82, 34, 14), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.65 }), g, -3.47, 4.22, 1.8);
    flag.castShadow = true;
    new Part().ball(0.07, 0xd9a53a, { at: [-4.1, 4.74, 1.8] }).cyl(0.006, 0.006, 3.6, 0xd8d2c0, { at: [-4.06, 2.9, 1.86] }, 5).cyl(0.16, 0.2, 0.18, 0x8a8d90, { at: [-4.1, 0.4, 1.8] }).mesh(g, WET);
    const colors = []; const p = flag.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) colors.push(...(p.getY(i) > 0.001 ? [0.6, 0.02, 0.02] : [0.75, 0.75, 0.72]));
    flag.geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    tent("cibening", g, -4.4, 1.2, -0.3);
  }

  const stock = (at, fill) => { const part = new Part(); fill(part); part.mesh(at); };
  const ground = p => joint(scene, p.x, 0, p.z);
  stock(ground(POSKO.sukamaju), p => { goods.sacks(p, -2.5, 0.62, -1.2); goods.crates(p, 1.6, 0.62, -1.25); goods.mat(p, -0.7, 0.63, 0.35, 0x8a3040); goods.mat(p, 1.1, 0.63, -0.3, 0x2f5d7c); goods.jerrycans(p, -4.1, 0.33, 0.3); goods.stove(p, -3.7, 0.32, 1.6); goods.motorbike(p, -1.6, 0.3, 2.7, 0.3); });
  stock(ground(POSKO.alikhlas), p => { goods.sacks(p, 1.2, 0.33, 2.0); goods.crates(p, -2.6, 0.33, 1.9); goods.jerrycans(p, 0.1, 0.33, 2.9); goods.mat(p, -1.1, 0.34, 2.5, 0x2f6b47); });
  stock(ground(POSKO.cibening), p => { goods.crates(p, 2.6, 0.33, 2.1); goods.sacks(p, -3.2, 0.33, 2.5); goods.jerrycans(p, 0.6, 0.33, 2.9); goods.mat(p, -1.4, 0.34, 2.7, 0x7a5a20); goods.motorbike(p, 3.6, 0.3, 2.6, -0.5); });
  const fire = new THREE.PointLight(0xff6a20, 5, 5, 1.8); fire.position.set(POSKO.sukamaju.x - 3.7, 0.55, POSKO.sukamaju.z + 2.1); scene.add(fire);
  const flames = [0, 1, 2].map(i => { const f = mesh(new THREE.ConeGeometry(0.07, 0.24, 7), new THREE.MeshStandardMaterial({ color: 0x1a0800, emissive: i ? 0xff7a1a : 0xffc14a, emissiveIntensity: 5 }), scene, POSKO.sukamaju.x - 3.7 + (i - 1) * 0.09, 0.45, POSKO.sukamaju.z + 1.86); return f; });
  const shadowTexture = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    r.addColorStop(0, "rgba(0,0,0,.65)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const contact = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

  // Drowned houses, palms and far hills
  const taken = Object.values(POSKO).map(p => [p.x, p.z, 6.4]);
  taken.push([-1, 7, 6], [0, -1, 3.5]);
  for (const p of Object.values(POSKO)) for (const k of [0.12, 0.24, 0.36]) taken.push([p.x * (1 - k), p.z + (30 - p.z) * k, 3]);
  const free = (x, z, r) => taken.every(([a, b, c]) => Math.hypot(x - a, z - b) > r + c);
  for (let i = 0, n = 0; i < 2500 && n < 46; i++) {
    const x = rand(-32, 32), z = rand(-36, 8);
    if (!free(x, z, 1.8)) continue;
    taken.push([x, z, 1.8]); n++;
    const g = joint(scene, x, 0, z); g.rotation.y = rand(-0.35, 0.35);
    const w = rand(1.9, 3), d = rand(1.4, 2), h = rand(0.6, 1.3);
    box(g, w, h, d, pick([M.wall, M.wall2, M.white]), 0, h / 2 - 0.1, 0);
    roof(g, w + 0.6, d + 0.6, rand(0.55, 1), rand() < 0.5 ? w + 0.6 : w * 0.5, pick([M.clay, M.clay, M.zinc]), 0, h - 0.1, 0);
    for (const s of [-0.22, 0.22]) box(g, 0.45, 0.4, 0.05, M.glass, w * s, h * 0.55, d / 2 + 0.02);
  }
  const plant = entry => swayers.push(entry);
  for (let i = 0, n = 0; i < 1500 && n < 30; i++) { const x = rand(-34, 34), z = rand(-38, 4); if (free(x, z, 0.9)) { taken.push([x, z, 0.9]); plant(palm(scene, x, z, rand(3, 5.6))); n++; } }
  for (let i = 0, n = 0; i < 900 && n < 14; i++) { const x = rand(-26, 26), z = rand(-32, 6); if (free(x, z, 0.8)) { taken.push([x, z, 0.8]); plant(banana(scene, x, z, rand(1, 1.6))); n++; } }
  for (let i = 0, n = 0; i < 900 && n < 14; i++) { const x = rand(-34, 34), z = rand(-40, -6); if (free(x, z, 1.4)) { taken.push([x, z, 1.4]); tree(scene, x, z, rand(0.8, 1.5)); n++; } }
  plant(palm(scene, -17.5, 7, 6)); plant(palm(scene, 17, 9, 5.6));
  plant(banana(scene, POSKO.sukamaju.x - 4.3, POSKO.sukamaju.z - 1.2, 1.5)); plant(banana(scene, POSKO.cibening.x + 4.6, POSKO.cibening.z - 0.6, 1.4));
  for (const [z, height, color] of [[-52, 7, 0x0a121c], [-70, 12, 0x111d2e]]) {
    const shape = new THREE.Shape(); shape.moveTo(-110, -2);
    for (let i = 0; i <= 90; i++) { const x = -110 + i * 2.45; shape.lineTo(x, height * (0.55 + 0.28 * Math.sin(x * 0.07 + z) + 0.17 * Math.sin(x * 0.19)) + rand(-0.2, 0.2)); }
    shape.lineTo(112, -2);
    mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, fog: false }), scene, 0, 0, z);
  }

  // Power poles with sagging wires
  const poles = [[-20, 2], [-6, -0.5], [7, -9], [19, -12]];
  for (const [x, z] of poles) { cyl(scene, 0.07, 0.09, 4.9, M.wood, x, 2.15, z); box(scene, 1, 0.08, 0.08, M.wood, x, 4.35, z); }
  for (let i = 1; i < poles.length; i++) for (const off of [-0.4, 0.4]) {
    const [ax, az] = poles[i - 1], [bx, bz] = poles[i];
    const pts = Array.from({ length: 13 }, (_, k) => { const t = k / 12; return V(ax + off + (bx - ax) * t, 4.4 - 2.2 * t * (1 - t), az + (bz - az) * t); });
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.012, 4), M.hair, scene);
  }

  // Boats
  const family = joint(scene, -1.2, 0, 7); family.rotation.y = 0.34; boat(family, 2.8);
  add(family, { x: -0.85, y: 0.27, sit: true, scale: 1.28, turn: Math.PI / 2, cloth: 0x2a6390, hijab: true });
  add(family, { x: 0.05, y: 0.27, sit: true, scale: 0.78, turn: 1.2, cloth: 0xe0982f });
  add(family, { x: -1.85, y: 0.3, sit: true, scale: 1.34, turn: Math.PI / 2, cloth: 0x37805a, act: "row", hijab: false });
  const paddle = joint(family, -1.45, 0.82, 0.42);
  new Part().cyl(0.024, 0.024, 1.7, 0x9a6a38, { at: [0, -0.3, 0.22], turn: [-0.72, 0, 0] }).cap(0.028, 0.08, 0x6d4020, { at: [0, 0.34, -0.35], turn: [0.85, 0, 0] })
    .box(0.05, 0.42, 0.2, 0x8a5a2e, { at: [0, -0.97, 0.8], turn: [-0.72, 0, 0] }).mesh(paddle, WET);
  const caller = add(family, { x: 1.3, y: 0.34, scale: 1.3, turn: 0.15, cloth: 0xb03a2c, act: "wave", hijab: false });
  new Part().cyl(0.022, 0.028, 1.05, 0x8a5a2e, { at: [2.25, 0.86, 0] }).box(0.24, 0.025, 0.025, 0x8a5a2e, { at: [2.15, 1.37, 0] }).mesh(family, WET);
  lantern("boat", family, 2.04, 1.17, 0, 14);
  new Part().box(0.3, 0.26, 0.22, 0x2f4638, { at: [-0.35, 0.4, -0.25] }).cap(0.1, 0.16, 0xc75d77, { at: [0.55, 0.34, 0.18], turn: [0, 0.4, Math.PI / 2] }).add(new THREE.TorusGeometry(0.16, 0.035, 8, 20), 0xd9c690, { at: [2.1, 0.45, 0], turn: [Math.PI / 2, 0, 0] }).mesh(family);

  const rescue = joint(scene, -30, 0, -8); boat(rescue, 2.2, { rubber: true });
  for (const x of [-0.9, 0.2, 1]) add(rescue, { x, y: 0.36, sit: true, scale: 1.12, turn: Math.PI / 2, vest: true, hijab: false });
  const beamPivot = joint(rescue, 1.7, 0.95, 0);
  new Part().cyl(0.1, 0.13, 0.2, 0x30343a, { at: [0, 0, 0], turn: [0, 0, Math.PI / 2] }).cyl(0.03, 0.03, 0.5, 0x30343a, { at: [-0.05, -0.28, 0] }).mesh(beamPivot, WET);
  const beam = mesh(new THREE.ConeGeometry(1.5, 11, 32, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: "varying float a; varying vec3 n, v; void main(){ a = uv.y; vec4 mv = modelViewMatrix*vec4(position,1.); n = normalize(normalMatrix*normal); v = -mv.xyz; gl_Position = projectionMatrix*mv; }",
    fragmentShader: "varying float a; varying vec3 n, v; void main(){ float soft = pow(abs(dot(normalize(n), normalize(v))), 2.); gl_FragColor = vec4(vec3(.7,.82,1.), a*a*soft*.3); }" }), beamPivot, 5.6, 0, 0);
  beam.rotation.z = Math.PI / 2;
  const spot = new THREE.PointLight(0xbcd4ff, 14, 12, 1.5); spot.position.set(0.6, 0.6, 0); beamPivot.add(spot);

  // Things adrift
  const drift = (object, x, z) => { object.position.set(x, 0, z); scene.add(object); floaters.push({ object, x, z, phase: rand(0, 6) }); };
  for (let i = 0; i < 16; i++) {
    const g = new THREE.Group(), kind = i % 3;
    const part = new Part();
    if (kind === 0) for (let j = 0; j < 3; j++) part.box(rand(0.7, 1.2), 0.05, 0.13, 0x6b4526, { at: [rand(-0.1, 0.1), 0.02, j * 0.15], turn: [0, rand(-0.1, 0.1), 0] });
    else if (kind === 1) { const c = pick([0x1f5fc4, 0xc4521e, 0x8a9aa0]); part.cyl(0.21, 0.21, 0.55, c, { at: [0, 0.06, 0], turn: [0, 0, 1.45] }, 16); for (const r of [-0.18, 0, 0.18]) part.add(new THREE.TorusGeometry(0.215, 0.012, 6, 20), c, { at: [r, 0.06 + r * 0.12, 0], turn: [0, Math.PI / 2, 0], jitter: 0.3 }); }
    else { const c = pick([0x1f3f6e, 0x8a2e22, 0xd9b23a]); part.cap(0.06, 0.16, c, { at: [0, 0.015, 0], turn: [0, 0, Math.PI / 2], scale: [0.35, 1, 1] }).add(new THREE.TorusGeometry(0.05, 0.009, 5, 12, Math.PI), 0x14161a, { at: [0.04, 0.035, 0], turn: [0, Math.PI / 2, 0] }); }
    part.mesh(g);
    g.rotation.y = rand(0, 6); drift(g, rand(-15, 15), rand(-7, 12));
  }

  // Cooking smoke beside the balai
  const smoke = [];
  const puffTexture = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "rgba(190,200,215,.5)"); r.addColorStop(1, "rgba(190,200,215,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  cyl(scene, 0.28, 0.22, 0.3, M.zinc, POSKO.sukamaju.x - 3.7, 0.5, POSKO.sukamaju.z + 1.6, 14);
  for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture, depthWrite: false, transparent: true })); scene.add(s); smoke.push({ sprite: s, offset: i / 14 }); }

  // Rain
  const drops = 2600, rainPos = new Float32Array(drops * 6), seeds = Array.from({ length: drops }, () => [rand(-34, 34), rand(0, 20), rand(-30, 28), rand(13, 19)]);
  const rainGeometry = new THREE.BufferGeometry(); rainGeometry.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.LineSegments(rainGeometry, new THREE.LineBasicMaterial({ color: 0x9fbbe0, transparent: true, opacity: 0.12, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);

  const mistMaterial = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, dawn: { value: 0 } },
    vertexShader: "varying vec3 w; varying vec2 u; void main(){ u=uv; w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }",
    fragmentShader: `uniform float time,dawn; varying vec3 w; varying vec2 u;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
      void main(){ float n = noise(vec2(w.x*.14 - time*.11, w.y*1.3 + w.z)) * .65 + noise(vec2(w.x*.45 + time*.16, w.y*3.)) * .35;
        float a = smoothstep(.38,.9,n) * smoothstep(0.,.25,u.y) * smoothstep(1.,.3,u.y) * smoothstep(0.,.15,u.x) * smoothstep(1.,.85,u.x);
        gl_FragColor = vec4(mix(vec3(.09,.14,.22), vec3(.75,.55,.42), dawn), a*.34); }` });
  for (const [z, y, h] of [[-44, 1.6, 4.5], [-28, 0.9, 2.6], [-17, 0.6, 1.6], [-7, 0.4, 1]]) mesh(new THREE.PlaneGeometry(90, h), mistMaterial, scene, 0, y, z);

  const splashes = 260, splashPos = new Float32Array(splashes * 6), splashSeeds = Array.from({ length: splashes }, () => [rand(-18, 18), rand(-8, 18), rand(0, 1), rand(1.4, 2.4)]);
  const splashGeometry = new THREE.BufferGeometry(); splashGeometry.setAttribute("position", new THREE.BufferAttribute(splashPos, 3));
  const splash = new THREE.LineSegments(splashGeometry, new THREE.LineBasicMaterial({ color: 0xbcd2f0, transparent: true, opacity: 0.4, depthWrite: false })); splash.frustumCulled = false; scene.add(splash);

  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048); moon.shadow.bias = -0.0008; moon.shadow.normalBias = 0.03;
  Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 }); moon.shadow.camera.updateProjectionMatrix();
  scene.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.castShadow = true; o.receiveShadow = true; } });
  for (const p of people) if (!p.sit) { const s = mesh(new THREE.PlaneGeometry(0.62, 0.62), contact, p.root, 0, 0.012, 0); s.rotation.x = -Math.PI / 2; }

  const water = new Reflector(new THREE.PlaneGeometry(260, 200), { textureWidth: 1536, textureHeight: 960, multisample: 4, clipBias: 0.003, shader: WATER_SHADER });
  water.rotation.x = -Math.PI / 2; water.position.z = -20; scene.add(water);
  const W = water.material.uniforms; W.sources.value = Array.from({ length: 10 }, () => new THREE.Vector4());
  const fixed = [...Object.values(POSKO).map(p => [p.x, p.z + 3.4, 0.5]), [-3, 1, 0.4], [6, 6, 0.3]];

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 320), 0.38, 0.45, 0.86));
  composer.addPass(new OutputPass());

  let size = "";
  const view = { eye: V(0, 9.2, 31), at: V(0, 1.6, -4), drop: 0.13 };
  const eye = view.eye.clone(), at = view.at.clone(); let drop = view.drop, last = 0, flash = 0;
  const pointer = { x: 0, y: 0 };
  addEventListener("pointermove", e => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; });

  function render(seconds) {
    if (seconds - last < FRAME_GAP) return;
    const t = still ? 4 : seconds, dt = Math.min(0.05, seconds - last); last = seconds;
    const w = canvas.clientWidth, h = canvas.clientHeight, key = `${w}x${h}`;
    if (key !== size) { size = key; const ratio = Math.min(devicePixelRatio, 1.5); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); camera.aspect = w / h; }
    const k = still ? 1 : 1 - Math.exp(-dt * 2.4);
    eye.lerp(view.eye, k); at.lerp(view.at, k); drop += (view.drop - drop) * k;
    camera.position.copy(eye).add(V(pointer.x * 1.4 + Math.sin(t * 0.17) * 0.35, -pointer.y * 0.7 + Math.sin(t * 0.23) * 0.15, 0));
    camera.lookAt(at);
    camera.fov = 2 * Math.atan(Math.tan(0.47) / Math.max(camera.aspect, camera.aspect < 1 ? 0.95 : 1.3)) * 57.3;
    camera.setViewOffset(w, h, 0, -drop * h, w, h);
    camera.updateProjectionMatrix();

    for (const [group, list] of Object.entries(lamps)) {
      const level = light[group] * (1 - light.dawn * 0.7) * (1 + Math.sin(t * 11 + group.length) * 0.025 + Math.sin(t * 23) * 0.015);
      for (const lamp of list) {
        if (lamp.material) lamp.material.emissiveIntensity = lamp.strength * level;
        else { lamp.light.intensity = lamp.power * level; lamp.halo.opacity = Math.min(1, level * 0.6); lamp.flame.scale.set(1, 1.3 + Math.sin(t * 17 + lamp.power) * 0.14, 1); }
      }
    }
    for (const p of people) {
      if (p.walk) { const s = Math.sin(t * 0.25); p.root.position.x = p.walk.from + (p.walk.to - p.walk.from) * (s + 1) / 2; p.root.rotation.y = Math.cos(t * 0.25) > 0 ? 1.57 : -1.57; }
      animatePerson(p, t);
    }
    family.position.set(-1.2 + Math.sin(t * 0.11) * 0.7, Math.sin(t * 1.3) * 0.045 - 0.02, 7 + Math.sin(t * 0.08) * 0.4);
    family.rotation.z = Math.sin(t * 0.9) * 0.022; family.rotation.x = Math.sin(t * 1.1) * 0.03;
    paddle.rotation.x = Math.sin(t * 2.2) * 0.42; paddle.position.y = 0.85 + Math.max(0, Math.cos(t * 2.2)) * 0.14;
    rescue.position.set(((t * 0.75 + 22) % 64) - 32, Math.sin(t * 1.7) * 0.05, -7 + Math.sin(t * 0.2) * 0.8);
    beamPivot.rotation.y = Math.sin(t * 0.7) * 0.9; beamPivot.rotation.z = -0.06 + Math.sin(t * 1.1) * 0.05;
    flames.forEach((f, i) => { f.scale.set(1, 0.8 + Math.abs(Math.sin(t * 9 + i * 2)) * 0.6, 1); }); fire.intensity = 4 + Math.sin(t * 13) + Math.sin(t * 31) * 0.6;
    mistMaterial.uniforms.time.value = t; mistMaterial.uniforms.dawn.value = light.dawn;
    for (let i = 0; i < splashes; i++) { const [x, z, o, v] = splashSeeds[i], a = (t * v + o) % 1, h = Math.sin(a * Math.PI) * 0.14 * (a < 0.6 ? 1 : 0), r = a * 0.09;
      splashPos.set(i % 2 ? [x - r, 0.02, z, x - r * 1.7, h, z] : [x + r, 0.02, z, x + r * 1.7, h, z], i * 6); }
    splashGeometry.attributes.position.needsUpdate = true; splash.visible = !still; splash.material.opacity = 0.4 * (1 - light.dawn);
    for (const s of swayers) { for (let i = 0; i < s.leaves.length; i++) s.leaves[i].rotation.z = Math.sin(t * 2.2 + s.phase + i * 1.7) * 0.05 + Math.sin(t * 5.3 + i) * 0.012; s.object.rotation.z = Math.sin(t * 1.2 + s.phase) * 0.07 + Math.sin(t * 2.9 + s.phase) * 0.025; s.object.rotation.x = Math.sin(t * 0.9 + s.phase * 2) * 0.05; }
    for (const f of floaters) { f.object.position.set(f.x + Math.sin(t * 0.12 + f.phase) * 0.8, Math.sin(t * 1.5 + f.phase) * 0.035, f.z + Math.cos(t * 0.09 + f.phase) * 0.5); f.object.rotation.y += dt * 0.05; }
    const fp = flag.geometry.attributes.position;
    for (let i = 0; i < fp.count; i++) { const u = fp.getX(i) + 0.625, v = fp.getY(i); fp.setZ(i, (Math.sin(u * 5.5 - t * 6.5 + v * 2) * 0.13 + Math.sin(u * 13 - t * 11 - v * 4) * 0.028) * u); }
    fp.needsUpdate = true; flag.geometry.computeVertexNormals();
    for (const s of smoke) { const a = (t * 0.12 + s.offset) % 1; s.sprite.position.set(POSKO.sukamaju.x - 3.7 + a * a * 2.2 + Math.sin(a * 9 + s.offset * 20) * 0.15, 0.7 + a * 3.6, POSKO.sukamaju.z + 1.6); s.sprite.scale.setScalar(0.35 + a * 1.6); s.sprite.material.opacity = Math.sin(a * Math.PI) * 0.6; }
    for (let i = 0; i < drops; i++) { const [x, y, z, v] = seeds[i]; const py = 20 - ((y + t * v) % 20); rainPos.set([x, py, z, x - 0.08, py + 0.55, z], i * 6); }
    rainGeometry.attributes.position.needsUpdate = true;
    rain.visible = !still; rain.material.opacity = 0.12 * (1 - light.dawn);

    if (!still && flash <= 0 && Math.sin(t * 0.71) > 0.9995) flash = 1;
    flash = Math.max(0, flash - dt * 2.5);
    SKY.uniforms.time.value = t; SKY.uniforms.dawn.value = light.dawn; SKY.uniforms.flash.value = flash * (0.6 + 0.4 * Math.sin(t * 40));
    hemi.intensity = 1 + light.dawn * 1.5 + flash * 1.5; moon.color.setHSL(0.61 - 0.54 * light.dawn, 0.8, 0.72); moon.intensity = 0.9 + light.dawn * 1.1;
    scene.fog.color.setRGB(0.011 + 0.22 * light.dawn, 0.022 + 0.15 * light.dawn, 0.04 + 0.11 * light.dawn);
    W.time.value = t; W.dawn.value = light.dawn;
    const moving = [[family.position.x + 2, family.position.z + 0.7, 1.3], [family.position.x - 2, family.position.z - 0.7, 1.1], [rescue.position.x - 2, rescue.position.z, 1.6], [rescue.position.x - 5, rescue.position.z, 1]];
    [...moving, ...fixed].forEach((s, i) => W.sources.value[i]?.set(s[0], s[1], s[2], 0));
    composer.render();
  }

  function screen(point) {
    const v = point.clone().project(camera);
    return [(v.x + 1) / 2 * canvas.clientWidth, (1 - v.y) / 2 * canvas.clientHeight, v.z];
  }
  return { render, view, screen, lampPoint: () => caller.root.getWorldPosition(V(0, 0, 0)).add(V(0, 2.3, 0)) };
}
