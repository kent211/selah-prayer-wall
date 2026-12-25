import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowUpRight, HandHeart } from 'lucide-react';
import type { PrayerCategory, PrayerRequestView } from '@/types/prayer';
import { isWebGLSupported, prefersReducedMotion } from './webglSupport';

interface PrayerButterflyCanvas3DProps {
  prayers: PrayerRequestView[];
  onSelectPrayer: (prayer: PrayerRequestView) => void;
  /** Incrementing signal from the hero UI to send a gentle ripple across the canvas. */
  rippleTrigger?: number;
}

interface ActiveHoverState {
  prayer: PrayerRequestView;
  slotIndex: number;
  initialX: number;
  initialY: number;
  ringX: number;
  ringY: number;
  wingColor: string;
}

const CANVAS_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Pure gallery-white canvas with whisper-soft drifting pinches of the 5 Komunipray pastel hues,
 * a subtle cursor watercolor warmth halo, and delicate expanding click ripples.
 * `toneMapped: false` keeps the studio white crisp and luminous.
 */
const CANVAS_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uAspect;
  uniform vec2 uPointer;
  uniform float uPointerStrength;
  uniform vec2 uRippleOrigin;
  uniform float uRippleAge;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * uAspect;

    // Pure luminous gallery white base
    vec3 col = vec3(0.998, 0.998, 0.997);

    // Five delicate breathing watercolor pinches anchored softly around the periphery
    vec2 posPink  = vec2(-0.46 + sin(uTime * 0.21) * 0.08,  0.28 + cos(uTime * 0.19) * 0.06) * uAspect;
    vec2 posPeach = vec2( 0.45 + cos(uTime * 0.18) * 0.08,  0.26 + sin(uTime * 0.22) * 0.06) * uAspect;
    vec2 posGold  = vec2( 0.26 + sin(uTime * 0.17 + 1.4) * 0.09, -0.34 + cos(uTime * 0.15) * 0.05) * uAspect;
    vec2 posMint  = vec2(-0.34 + cos(uTime * 0.16 + 2.1) * 0.09, -0.32 + sin(uTime * 0.20) * 0.06) * uAspect;
    vec2 posTeal  = vec2( 0.04 + sin(uTime * 0.14 + 3.0) * 0.12, -0.44 + cos(uTime * 0.17) * 0.05) * uAspect;

    float wPink  = exp(-dot(p - posPink,  p - posPink)  * 3.6);
    float wPeach = exp(-dot(p - posPeach, p - posPeach) * 3.5);
    float wGold  = exp(-dot(p - posGold,  p - posGold)  * 4.0);
    float wMint  = exp(-dot(p - posMint,  p - posMint)  * 3.8);
    float wTeal  = exp(-dot(p - posTeal,  p - posTeal)  * 4.2);

    vec3 cPink  = vec3(0.969, 0.522, 0.792); // #F785CA
    vec3 cPeach = vec3(0.984, 0.639, 0.545); // #FBA38B
    vec3 cGold  = vec3(0.976, 0.773, 0.435); // #F9C56F
    vec3 cMint  = vec3(0.631, 0.847, 0.722); // #A1D8B8
    vec3 cTeal  = vec3(0.337, 0.667, 0.667); // #56AAAA

    col = mix(col, cPink,  wPink  * 0.12);
    col = mix(col, cPeach, wPeach * 0.11);
    col = mix(col, cGold,  wGold  * 0.12);
    col = mix(col, cMint,  wMint  * 0.14);
    col = mix(col, cTeal,  wTeal  * 0.09);

    // Subtle interactive watercolor warmth drifting softly beneath the cursor
    vec2 ptr = (uPointer - 0.5) * uAspect;
    float ptrGlow = exp(-dot(p - ptr, p - ptr) * 14.0) * uPointerStrength;
    vec3 cursorTint = mix(cPink, cTeal, 0.5 + 0.5 * sin(uTime * 0.5 + p.x * 2.0));
    col = mix(col, cursorTint, ptrGlow * 0.11);

    // Delicate expanding pastel ripple ring on click/tap
    if (uRippleAge >= 0.0 && uRippleAge < 2.2) {
      vec2 ro = (uRippleOrigin - 0.5) * uAspect;
      float rDist = length(p - ro);
      float ringRadius = uRippleAge * 0.48;
      float ring = exp(-pow((rDist - ringRadius) * 26.0, 2.0)) * exp(-uRippleAge * 1.45);
      vec3 rippleTint = mix(cTeal, cPink, smoothstep(0.0, 0.9, ringRadius));
      col = mix(col, rippleTint, ring * 0.24);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

// Map each prayer category to an art-directed 3-stop Komunipray pastel wing palette
const CATEGORY_WING_PALETTE: Record<PrayerCategory, [string, string, string]> = {
  Health: ['#F785CA', '#FFD1EC', '#F9C56F'],
  Family: ['#FBA38B', '#FFDCD1', '#F9C56F'],
  Studies: ['#56AAAA', '#BCE8DC', '#F9C56F'],
  'Work and Career': ['#A1D8B8', '#DDF5E7', '#56AAAA'],
  Relationships: ['#F785CA', '#FBA38B', '#FFE8B8'],
  'Spiritual Growth': ['#F9C56F', '#FFF0C6', '#A1D8B8'],
  'Personal Struggles': ['#56AAAA', '#9CD9D9', '#F785CA'],
  Others: ['#F9C56F', '#FFD5C4', '#F785CA'],
};

const AMBIENT_WING_PALETTES: ReadonlyArray<[string, string, string]> = [
  ['#F785CA', '#FFD3ED', '#F9C56F'],
  ['#FBA38B', '#FFE0D6', '#F785CA'],
  ['#F9C56F', '#FFF0C6', '#FBA38B'],
  ['#A1D8B8', '#DDF5E7', '#56AAAA'],
  ['#56AAAA', '#BCE8DC', '#F9C56F'],
];

const CARD_WIDTH = 276;
const CARD_HEIGHT = 136;

function computeSmartCardCoords(
  sx: number,
  sy: number,
  hostW: number,
  hostH: number,
): { x: number; y: number } {
  const gap = 28;
  // Flip left/right cleanly so the card stays right beside the butterfly and never clips off-screen
  const preferRight = sx < hostW * 0.56;
  const rawX = preferRight ? sx + gap : sx - CARD_WIDTH - gap;
  const x = Math.min(Math.max(rawX, 16), Math.max(16, hostW - CARD_WIDTH - 16));

  // Center vertically on the butterfly, staying strictly below the 64px navbar & above the bottom dock
  const rawY = sy - CARD_HEIGHT * 0.54;
  const maxY = Math.max(84, hostH - CARD_HEIGHT - 116);
  const y = Math.min(Math.max(rawY, 84), maxY);
  return { x, y };
}

function cubicBezier(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number,
): number {
  const it = 1 - t;
  return (
    it * it * it * p0 +
    3 * it * it * t * p1 +
    3 * it * t * t * p2 +
    t * t * t * p3
  );
}

/**
 * Builds a true anatomically sculpted, 3D-cambered wing surface in clean (u, v) parameter space:
 * - Zero rectangular bounding corners: the subdivided 16x12 mesh IS the organic wing contour
 * - Smooth airfoil arch + delicate outer wingtip curl catches physical iridescence & studio light
 */
function createSculptedWingGeometry(kind: 'forewing' | 'hindwing'): THREE.BufferGeometry {
  const uSegs = 16;
  const vSegs = 12;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= uSegs; iu += 1) {
    const u = iu / uSegs;

    let xTop: number;
    let yTop: number;
    let xBot: number;
    let yBot: number;

    if (kind === 'forewing') {
      // Sweeping Morpho/Papilio forewing leading costa (v = 1) -> graceful rounded apex
      xTop = cubicBezier(0.0, 0.14, 0.34, 0.45, u);
      yTop = cubicBezier(0.045, 0.24, 0.33, 0.21, u);

      // Gently scalloped trailing margin (v = 0) curving smoothly up to meet the apex
      const scallop = Math.sin(u * Math.PI * 5.0) * 0.007 * Math.sin(u * Math.PI);
      xBot = cubicBezier(0.0, 0.15, 0.33, 0.45, u) + scallop * 0.4;
      yBot = cubicBezier(-0.035, -0.045, 0.015, 0.21, u) - scallop;
    } else {
      // Delicate overlapping hindwing tucked cleanly just behind the forewing
      xTop = cubicBezier(0.0, 0.12, 0.25, 0.31, u);
      yTop = cubicBezier(-0.005, 0.025, -0.01, -0.105, u);

      // Graceful teardrop / subtle swallowtail lower contour
      const scallop = Math.sin(u * Math.PI * 4.0) * 0.008 * Math.sin(u * Math.PI);
      xBot = cubicBezier(0.0, 0.045, 0.18, 0.31, u) + scallop * 0.5;
      yBot = cubicBezier(-0.095, -0.23, -0.30, -0.105, u) - scallop;
    }

    for (let iv = 0; iv <= vSegs; iv += 1) {
      const v = iv / vSegs;
      // Gently round the outer wing profile by bulging mid-chord slightly at high u
      const chordBow = Math.sin(v * Math.PI) * Math.sin(u * Math.PI) * (kind === 'forewing' ? 0.026 : 0.02);
      const x = THREE.MathUtils.lerp(xBot, xTop, v) + chordBow;
      const y = THREE.MathUtils.lerp(yBot, yTop, v);

      // Organic 3D silk camber: gentle upward dome mid-span + subtle feathered trailing curl
      const spanArch = Math.sin(u * Math.PI) * (kind === 'forewing' ? 0.042 : 0.028);
      const chordArch = Math.sin(v * Math.PI) * 0.018 * Math.sin(u * Math.PI);
      const tipCurl = -u * u * (kind === 'forewing' ? 0.024 : 0.016);
      const layerOffset = kind === 'forewing' ? 0.006 : -0.009;
      const z = spanArch + chordArch + tipCurl + layerOffset;

      verts.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const rowStride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu += 1) {
    for (let iv = 0; iv < vSegs; iv += 1) {
      const a = iu * rowStride + iv;
      const b = (iu + 1) * rowStride + iv;
      const c = (iu + 1) * rowStride + (iv + 1);
      const d = iu * rowStride + (iv + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Mirrors a BufferGeometry across X while flipping triangle winding so front-face
 * vertex normals & physical iridescent lighting stay 100% symmetric with the right wing.
 */
function mirrorWingGeometryX(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const mirrored = source.clone();
  mirrored.scale(-1, 1, 1);
  const index = mirrored.getIndex();
  if (index) {
    const arr = index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    index.needsUpdate = true;
  }
  mirrored.computeVertexNormals();
  return mirrored;
}

/**
 * Hand-painted 512x512 studio-grade pearlescent watercolor + glasswing botanical venation texture
 * mapped seamlessly onto our parametric (u, v) sculpted wing meshes.
 */
function createBotanicalWingTexture(
  primaryHex: string,
  softHex: string,
  accentHex: string,
  kind: 'forewing' | 'hindwing',
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // 1. Silky pearlescent base watercolor wash (u = left->right, v = bottom->top)
    const baseGrad = ctx.createLinearGradient(0, size * 0.72, size, size * 0.14);
    baseGrad.addColorStop(0.0, primaryHex);
    baseGrad.addColorStop(0.36, softHex);
    baseGrad.addColorStop(0.76, primaryHex);
    baseGrad.addColorStop(1.0, accentHex);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, size, size);

    // 2. Luminous frosted-glasswing translucent glow near wing heart
    const heartGlow = ctx.createRadialGradient(
      size * 0.42,
      size * (kind === 'forewing' ? 0.48 : 0.54),
      size * 0.04,
      size * 0.45,
      size * 0.5,
      size * 0.42,
    );
    heartGlow.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    heartGlow.addColorStop(0.52, 'rgba(255, 255, 255, 0.22)');
    heartGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = heartGlow;
    ctx.fillRect(0, 0, size, size);

    // 3. Soft warm accent watercolor blush along wingtip & leading edge
    const tipBlush = ctx.createRadialGradient(
      size * 0.88,
      size * 0.22,
      size * 0.02,
      size * 0.84,
      size * 0.28,
      size * 0.36,
    );
    tipBlush.addColorStop(0, accentHex);
    tipBlush.addColorStop(0.65, 'rgba(255, 255, 255, 0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = tipBlush;
    ctx.fillRect(0, 0, size, size);
    ctx.globalAlpha = 1;

    // 4. Sculptural outer rim contour (rich botanical charcoal-teal ink along margins)
    const marginGrad = ctx.createLinearGradient(size * 0.72, 0, size, 0);
    marginGrad.addColorStop(0, 'rgba(29, 53, 54, 0)');
    marginGrad.addColorStop(0.72, 'rgba(29, 53, 54, 0.16)');
    marginGrad.addColorStop(1, 'rgba(29, 53, 54, 0.42)');
    ctx.fillStyle = marginGrad;
    ctx.fillRect(0, 0, size, size);

    // Leading-edge fine dark silk border
    const costaGrad = ctx.createLinearGradient(0, 0, 0, size * 0.14);
    costaGrad.addColorStop(0, 'rgba(29, 53, 54, 0.34)');
    costaGrad.addColorStop(1, 'rgba(29, 53, 54, 0)');
    ctx.fillStyle = costaGrad;
    ctx.fillRect(0, 0, size, size * 0.14);

    // 5. Delicate organic butterfly wing veins radiating from root (0, mid)
    const rootY = kind === 'forewing' ? size * 0.52 : size * 0.44;
    const veinTargets =
      kind === 'forewing'
        ? [
            [size * 0.96, size * 0.14, size * 0.46, size * 0.22],
            [size * 0.98, size * 0.32, size * 0.52, size * 0.34],
            [size * 0.96, size * 0.52, size * 0.54, size * 0.48],
            [size * 0.88, size * 0.72, size * 0.48, size * 0.62],
            [size * 0.74, size * 0.88, size * 0.38, size * 0.74],
          ]
        : [
            [size * 0.92, size * 0.24, size * 0.48, size * 0.32],
            [size * 0.96, size * 0.48, size * 0.52, size * 0.48],
            [size * 0.88, size * 0.74, size * 0.46, size * 0.64],
            [size * 0.66, size * 0.92, size * 0.34, size * 0.78],
          ];

    ctx.lineCap = 'round';
    for (const [tx, ty, cx, cy] of veinTargets) {
      // Subtle luminous pearl highlight next to each vein
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, rootY - 2);
      ctx.quadraticCurveTo(cx, cy - 3, tx, ty - 2);
      ctx.stroke();

      // Hairline botanical ink vein
      ctx.strokeStyle = 'rgba(29, 53, 54, 0.26)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, rootY);
      ctx.quadraticCurveTo(cx, cy, tx, ty);
      ctx.stroke();
    }

    // Discal cell arch connecting inner veins
    ctx.strokeStyle = 'rgba(29, 53, 54, 0.22)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(size * 0.44, size * 0.34);
    ctx.quadraticCurveTo(size * 0.54, size * 0.46, size * 0.46, size * 0.58);
    ctx.stroke();

    // 6. Refined pearl-white & soft-gold marginal micro-dots along the wingtip
    const dots =
      kind === 'forewing'
        ? [
            [size * 0.91, size * 0.22, 9],
            [size * 0.92, size * 0.38, 7.5],
            [size * 0.89, size * 0.54, 7],
            [size * 0.82, size * 0.70, 6.5],
          ]
        : [
            [size * 0.88, size * 0.38, 7.5],
            [size * 0.86, size * 0.58, 7],
            [size * 0.76, size * 0.76, 6],
          ];

    for (const [dx, dy, r] of dots) {
      ctx.fillStyle = 'rgba(255, 253, 248, 0.90)';
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a bright pastel-white studio softbox environment map via PMREMGenerator
 * so iridescent `MeshPhysicalMaterial` butterfly wings catch silky pearlescent highlights.
 */
function createStudioSoftboxEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#F8FCFC');

  const panelGeo = new THREE.PlaneGeometry(8, 8);
  const panels: Array<{ pos: [number, number, number]; rot: [number, number, number]; color: string }> = [
    { pos: [0, 5.5, 1], rot: [Math.PI / 2, 0, 0], color: '#FFFFFF' },
    { pos: [-5.5, 2, 2], rot: [0, Math.PI / 2, 0], color: '#FFF0F8' },
    { pos: [5.5, 2, 2], rot: [0, -Math.PI / 2, 0], color: '#ECF9F6' },
    { pos: [0, -5, 2], rot: [-Math.PI / 2, 0, 0], color: '#FFF8EA' },
    { pos: [0, 1, 6], rot: [0, Math.PI, 0], color: '#FFFFFF' },
  ];
  const tempMats: THREE.MeshBasicMaterial[] = [];

  for (const p of panels) {
    const m = new THREE.MeshBasicMaterial({ color: p.color, side: THREE.DoubleSide });
    tempMats.push(m);
    const mesh = new THREE.Mesh(panelGeo, m);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
  }

  const envRT = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  tempMats.forEach((m) => m.dispose());
  pmrem.dispose();
  return envRT.texture;
}

/**
 * Soft butterfly-shaped grounded gallery shadow cast delicately onto the white backdrop.
 */
function createButterflyShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    // Subtle twin-wing shadow lobes
    for (const cx of [44, 84]) {
      const g = ctx.createRadialGradient(cx, 62, 4, cx, 62, 38);
      g.addColorStop(0, 'rgba(29, 53, 54, 0.13)');
      g.addColorStop(0.55, 'rgba(29, 53, 54, 0.045)');
      g.addColorStop(1, 'rgba(29, 53, 54, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Delicate luminous Honey-Marigold + Blossom 4-point Komunipray starlight aura
 * marking butterflies carrying a live community prayer.
 */
function createPrayerHaloTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 58);
    g.addColorStop(0, 'rgba(249, 197, 111, 0.58)');
    g.addColorStop(0.35, 'rgba(247, 133, 202, 0.18)');
    g.addColorStop(1, 'rgba(249, 197, 111, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);

    ctx.beginPath();
    ctx.moveTo(64, 30);
    ctx.quadraticCurveTo(67, 61, 98, 64);
    ctx.quadraticCurveTo(67, 67, 64, 98);
    ctx.quadraticCurveTo(61, 67, 30, 64);
    ctx.quadraticCurveTo(61, 61, 64, 30);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 252, 240, 0.94)';
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Studio-Grade Minimalist Pure-White Interactive 3D Prayer Butterfly Sanctuary:
 * - Crisp white canvas with whisper-soft pastel hints & cursor/click watercolor ripples
 * - Anatomically sculpted 3D butterflies (cambered separate forewings + phase-lagged hindwings,
 *   tapered 3-segment body, curved clubbed antennae, iridescent pearlescent `MeshPhysicalMaterial`
 *   illuminated by a procedural pastel-white studio softbox environment)
 * - Live Prayer Wall requests bind 1:1 to glowing Prayer Butterflies; hovering slows a butterfly
 *   and anchors a 60fps 3D-projected floating preview card directly beside its wings
 */
export function PrayerButterflyCanvas3D({
  prayers,
  onSelectPrayer,
  rippleTrigger = 0,
}: PrayerButterflyCanvas3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const prayersRef = useRef(prayers);
  const onSelectRef = useRef(onSelectPrayer);
  const externalRippleRef = useRef<(() => void) | null>(null);
  const [webglReady, setWebglReady] = useState(false);
  const [activeHover, setActiveHover] = useState<ActiveHoverState | null>(null);

  prayersRef.current = prayers;
  onSelectRef.current = onSelectPrayer;

  useEffect(() => {
    if (rippleTrigger > 0) {
      externalRippleRef.current?.();
    }
  }, [rippleTrigger]);

  useEffect(() => {
    const host = hostRef.current;
    if (
      !host ||
      import.meta.env.MODE === 'test' ||
      !isWebGLSupported() ||
      prefersReducedMotion()
    ) {
      return undefined;
    }

    const initialW = host.clientWidth || window.innerWidth;
    const initialH = host.clientHeight || window.innerHeight;
    const isMobile = initialW < 768;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      initialW / Math.max(1, initialH),
      0.1,
      40,
    );
    camera.position.set(0, 0, 6.4);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(initialW, initialH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    host.appendChild(renderer.domElement);
    setWebglReady(true);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    // Studio-White Softbox Environment + Sculptural 3-Point Daylight Rig
    const envTex = track(createStudioSoftboxEnvironment(renderer));
    scene.environment = envTex;

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xf2f8f8, 1.45);
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 1.35);
    keyLight.position.set(3.2, 4.4, 5.6);
    const rimLight = new THREE.DirectionalLight(0xeef9fa, 0.72);
    rimLight.position.set(-4.2, -2.2, 3.2);
    scene.add(hemiLight, keyLight, rimLight);

    // 1. Crisp Pure-White Canvas with Whisper-Soft Pastel Pinches (toneMapped: false preserves crisp #FFFFFF!)
    const computeAspectVec = (w: number, h: number) => {
      const a = w / Math.max(1, h);
      return a >= 1 ? new THREE.Vector2(a, 1) : new THREE.Vector2(1, 1 / a);
    };

    const backdropGeo = track(new THREE.PlaneGeometry(1, 1));
    const backdropMat = track(
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uAspect: { value: computeAspectVec(initialW, initialH) },
          uPointer: { value: new THREE.Vector2(0.5, 0.5) },
          uPointerStrength: { value: 0 },
          uRippleOrigin: { value: new THREE.Vector2(0.5, 0.5) },
          uRippleAge: { value: 10 },
        },
        vertexShader: CANVAS_VERTEX_SHADER,
        fragmentShader: CANVAS_FRAGMENT_SHADER,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    backdropMesh.position.set(0, 0, -2.0);

    const getVisibleBoundsAtZ = (z: number, w: number, h: number) => {
      const dist = camera.position.z - z;
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const visH = 2 * Math.tan(vFov / 2) * dist;
      const visW = visH * (w / Math.max(1, h));
      return { visW, visH };
    };

    const syncBackdrop = (w: number, h: number) => {
      const { visW, visH } = getVisibleBoundsAtZ(backdropMesh.position.z, w, h);
      backdropMesh.scale.set(visW * 1.06, visH * 1.06, 1);
      backdropMat.uniforms.uAspect.value.copy(computeAspectVec(w, h));
    };
    syncBackdrop(initialW, initialH);
    scene.add(backdropMesh);

    // 2. Anatomically Sculpted 3D Butterfly Geometries & Iridescent Physical Materials
    const rightForeGeo = track(createSculptedWingGeometry('forewing'));
    const leftForeGeo = track(mirrorWingGeometryX(rightForeGeo));

    const rightHindGeo = track(createSculptedWingGeometry('hindwing'));
    const leftHindGeo = track(mirrorWingGeometryX(rightHindGeo));

    // 3-Segment Sculpted Body: Head, Velvety Thorax, Tapered Lathe Abdomen + Curved Clubbed Antennae
    const headGeo = track(new THREE.SphereGeometry(0.019, 10, 8));
    const thoraxGeo = track(new THREE.SphereGeometry(0.023, 10, 8));
    thoraxGeo.scale(0.88, 1.75, 0.88);

    const abdomenPoints = [
      new THREE.Vector2(0.002, -0.155),
      new THREE.Vector2(0.009, -0.125),
      new THREE.Vector2(0.016, -0.078),
      new THREE.Vector2(0.017, -0.032),
      new THREE.Vector2(0.012, -0.005),
    ];
    const abdomenGeo = track(new THREE.LatheGeometry(abdomenPoints, 10));

    const antennaCurveR = new THREE.CubicBezierCurve3(
      new THREE.Vector3(0.006, 0.082, 0.004),
      new THREE.Vector3(0.018, 0.132, 0.018),
      new THREE.Vector3(0.044, 0.168, 0.024),
      new THREE.Vector3(0.064, 0.184, 0.016),
    );
    const antennaCurveL = new THREE.CubicBezierCurve3(
      new THREE.Vector3(-0.006, 0.082, 0.004),
      new THREE.Vector3(-0.018, 0.132, 0.018),
      new THREE.Vector3(-0.044, 0.168, 0.024),
      new THREE.Vector3(-0.064, 0.184, 0.016),
    );
    const antennaGeoR = track(new THREE.TubeGeometry(antennaCurveR, 10, 0.0026, 5, false));
    const antennaGeoL = track(new THREE.TubeGeometry(antennaCurveL, 10, 0.0026, 5, false));
    const antennaTipGeo = track(new THREE.SphereGeometry(0.0048, 6, 6));

    const bodyMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#233D3E',
        roughness: 0.58,
        metalness: 0.08,
        sheen: 0.45,
        sheenColor: new THREE.Color('#9ED8D4'),
      }),
    );

    const wingMatCache = new Map<
      string,
      { fore: THREE.MeshPhysicalMaterial; hind: THREE.MeshPhysicalMaterial }
    >();

    const getWingMaterials = (colors: [string, string, string]) => {
      const key = colors.join('|');
      const cached = wingMatCache.get(key);
      if (cached) {
        return cached;
      }
      const foreTex = track(
        createBotanicalWingTexture(colors[0], colors[1], colors[2], 'forewing'),
      );
      const hindTex = track(
        createBotanicalWingTexture(colors[0], colors[1], colors[2], 'hindwing'),
      );
      const makeMat = (map: THREE.CanvasTexture) =>
        track(
          new THREE.MeshPhysicalMaterial({
            map,
            transparent: true,
            opacity: 0.94,
            roughness: 0.26,
            metalness: 0.05,
            clearcoat: 0.65,
            clearcoatRoughness: 0.18,
            iridescence: 0.85,
            iridescenceIOR: 1.38,
            iridescenceThicknessRange: [180, 460],
            sheen: 0.65,
            sheenRoughness: 0.35,
            sheenColor: new THREE.Color('#FFF7EE'),
            side: THREE.DoubleSide,
          }),
        );

      const pair = { fore: makeMat(foreTex), hind: makeMat(hindTex) };
      wingMatCache.set(key, pair);
      return pair;
    };

    const shadowTex = track(createButterflyShadowTexture());
    const shadowGeo = track(new THREE.PlaneGeometry(0.78, 0.62));
    const shadowMat = track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    const haloTex = track(createPrayerHaloTexture());
    const haloMat = track(
      new THREE.SpriteMaterial({
        map: haloTex,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );

    const hitGeo = track(new THREE.SphereGeometry(0.48, 8, 8));
    const hitMat = track(
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );

    interface ButterflySlot {
      slotIndex: number;
      group: THREE.Group;
      bodyGroup: THREE.Group;
      leftFore: THREE.Mesh;
      rightFore: THREE.Mesh;
      leftHind: THREE.Mesh;
      rightHind: THREE.Mesh;
      shadow: THREE.Mesh;
      halo: THREE.Sprite;
      hitMesh: THREE.Mesh;
      normX: number;
      normY: number;
      baseZ: number;
      ampNormX: number;
      ampNormY: number;
      speed: number;
      flapSpeed: number;
      phase: number;
      baseScale: number;
      pos: THREE.Vector3;
      heading: number;
      appliedCategory: PrayerCategory | null;
      palettePrimary: string;
    }

    const totalSlots = isMobile ? 8 : 13;
    const butterflies: ButterflySlot[] = [];
    const hitMeshes: THREE.Mesh[] = [];

    // Art-directed gallery flight anchors: framing the centered editorial headline cleanly
    // while giving generous interactive room in the left/right flanks & lower open showcase band
    const layoutAnchors: Array<[number, number, number]> = [
      [-0.36, 0.16, 0.55],
      [0.37, 0.14, 0.65],
      [-0.25, -0.20, 0.72],
      [0.25, -0.19, 0.60],
      [0.0, -0.22, 0.80],
      [-0.41, -0.06, 0.35],
      [0.42, -0.05, 0.40],
      [-0.32, 0.31, 0.15],
      [0.33, 0.30, 0.20],
      [-0.14, -0.26, 0.45],
      [0.14, -0.25, 0.50],
      [-0.39, -0.28, 0.10],
      [0.39, -0.27, 0.12],
    ];

    const initialBounds = getVisibleBoundsAtZ(0.45, initialW, initialH);

    for (let i = 0; i < totalSlots; i += 1) {
      const [nx, ny, bz] = layoutAnchors[i % layoutAnchors.length];
      const livePrayer = prayersRef.current[i];
      const palette = livePrayer
        ? CATEGORY_WING_PALETTE[livePrayer.category]
        : AMBIENT_WING_PALETTES[i % AMBIENT_WING_PALETTES.length];
      const mats = getWingMaterials(palette);

      const g = new THREE.Group();
      const bodyGroup = new THREE.Group();

      const leftFore = new THREE.Mesh(leftForeGeo, mats.fore);
      const rightFore = new THREE.Mesh(rightForeGeo, mats.fore);
      const leftHind = new THREE.Mesh(leftHindGeo, mats.hind);
      const rightHind = new THREE.Mesh(rightHindGeo, mats.hind);

      const head = new THREE.Mesh(headGeo, bodyMat);
      head.position.set(0, 0.082, 0.004);
      const thorax = new THREE.Mesh(thoraxGeo, bodyMat);
      thorax.position.set(0, 0.025, 0.004);
      const abdomen = new THREE.Mesh(abdomenGeo, bodyMat);
      abdomen.position.set(0, 0.0, 0.002);

      const antR = new THREE.Mesh(antennaGeoR, bodyMat);
      const antL = new THREE.Mesh(antennaGeoL, bodyMat);
      const tipR = new THREE.Mesh(antennaTipGeo, bodyMat);
      tipR.position.set(0.064, 0.184, 0.016);
      const tipL = new THREE.Mesh(antennaTipGeo, bodyMat);
      tipL.position.set(-0.064, 0.184, 0.016);

      bodyGroup.add(
        leftHind,
        rightHind,
        leftFore,
        rightFore,
        head,
        thorax,
        abdomen,
        antR,
        antL,
        tipR,
        tipL,
      );
      g.add(bodyGroup);

      // Luminous Komunipray 4-point starlight aura marking butterflies carrying a live prayer
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(0.46, 0.46, 1);
      halo.position.set(0, 0.04, -0.10);
      halo.visible = Boolean(livePrayer);
      g.add(halo);

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData = { slotIndex: i };
      g.add(hitMesh);
      hitMeshes.push(hitMesh);

      const baseScale = livePrayer ? 1.06 + (i % 3) * 0.08 : 0.68 + (i % 3) * 0.07;
      g.scale.setScalar(baseScale);

      const startX = nx * initialBounds.visW;
      const startY = ny * initialBounds.visH;
      const pos = new THREE.Vector3(startX, startY, bz);
      g.position.copy(pos);
      scene.add(g);

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.position.set(startX + 0.18, startY - 0.22, -1.92);
      shadow.scale.setScalar(baseScale);
      scene.add(shadow);

      butterflies.push({
        slotIndex: i,
        group: g,
        bodyGroup,
        leftFore,
        rightFore,
        leftHind,
        rightHind,
        shadow,
        halo,
        hitMesh,
        normX: nx,
        normY: ny,
        baseZ: bz,
        ampNormX: 0.065 + (i % 3) * 0.028,
        ampNormY: 0.055 + (i % 4) * 0.02,
        speed: 0.24 + (i % 5) * 0.038,
        flapSpeed: 6.4 + (i % 4) * 1.15,
        phase: i * 1.55,
        baseScale,
        pos,
        heading: 0,
        appliedCategory: livePrayer?.category ?? null,
        palettePrimary: palette[0],
      });
    }

    // 3. Whisper-Delicate Pastel Light Specks Drifting Quietly in Depth
    const speckCount = isMobile ? 20 : 38;
    const speckPos = new Float32Array(speckCount * 3);
    const speckCols = new Float32Array(speckCount * 3);
    const speckMeta: Array<{ nx: number; ny: number; z: number; speed: number; phase: number }> = [];
    const speckHexes = [0xf785ca, 0xfba38b, 0xf9c56f, 0xa1d8b8, 0x56aaaa];
    const tmpCol = new THREE.Color();

    for (let i = 0; i < speckCount; i += 1) {
      const nx = (Math.random() - 0.5) * 0.96;
      const ny = (Math.random() - 0.5) * 0.96;
      const z = -0.7 + Math.random() * 1.5;
      speckPos[i * 3] = nx * initialBounds.visW;
      speckPos[i * 3 + 1] = ny * initialBounds.visH;
      speckPos[i * 3 + 2] = z;

      tmpCol.setHex(speckHexes[i % speckHexes.length]);
      speckCols[i * 3] = tmpCol.r;
      speckCols[i * 3 + 1] = tmpCol.g;
      speckCols[i * 3 + 2] = tmpCol.b;

      speckMeta.push({
        nx,
        ny,
        z,
        speed: 0.012 + Math.random() * 0.016,
        phase: Math.random() * Math.PI * 2,
      });
    }
    const speckGeo = track(new THREE.BufferGeometry());
    speckGeo.setAttribute('position', new THREE.BufferAttribute(speckPos, 3));
    speckGeo.setAttribute('color', new THREE.BufferAttribute(speckCols, 3));
    const speckMat = track(
      new THREE.PointsMaterial({
        size: 0.055,
        vertexColors: true,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    scene.add(new THREE.Points(speckGeo, speckMat));

    // Interactive State & Live 3D -> 2D Screen Projection for Zero-Lag Tooltip Placement
    const pointerNdc = new THREE.Vector2(99, 99);
    const raycaster = new THREE.Raycaster();
    const interactionPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.5);
    const pointerWorld = new THREE.Vector3(0, 0, 0.5);
    const projVec = new THREE.Vector3();
    let rippleWorld: THREE.Vector3 | null = null;
    let rippleAge = 10;
    let pointerActiveTarget = 0;
    let pointerActiveSmooth = 0;
    let hoveredSlotIndex = -1;
    let hostW = initialW;
    let hostH = initialH;
    let currentBounds = initialBounds;

    const projectButterflyToHost = (slotIdx: number) => {
      const b = butterflies[slotIdx];
      if (!b) {
        return { sx: hostW * 0.5, sy: hostH * 0.5 };
      }
      projVec.copy(b.group.position).project(camera);
      return {
        sx: (projVec.x * 0.5 + 0.5) * hostW,
        sy: (-projVec.y * 0.5 + 0.5) * hostH,
      };
    };

    const triggerCenterRipple = () => {
      backdropMat.uniforms.uRippleOrigin.value.set(0.5, 0.36);
      rippleAge = 0;
      backdropMat.uniforms.uRippleAge.value = 0;
      rippleWorld = new THREE.Vector3(0, -currentBounds.visH * 0.16, 0.6);
    };
    externalRippleRef.current = triggerCenterRipple;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return null;
      }
      hostW = rect.width;
      hostH = rect.height;
      pointerNdc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -(((clientY - rect.top) / rect.height) * 2 - 1),
      );
      backdropMat.uniforms.uPointer.value.set(
        (clientX - rect.left) / rect.width,
        1 - (clientY - rect.top) / rect.height,
      );
      return rect;
    };

    const findHitPrayerButterfly = () => {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      for (const hit of hits) {
        const idx = (hit.object.userData as { slotIndex?: number }).slotIndex;
        if (typeof idx === 'number') {
          const prayer = prayersRef.current[idx];
          if (prayer) {
            return { slotIndex: idx, prayer };
          }
        }
      }
      return null;
    };

    const handlePointerMove = (event: PointerEvent) => {
      const rect = updatePointerNdc(event.clientX, event.clientY);
      if (!rect) {
        return;
      }
      if (event.pointerType === 'mouse') {
        pointerActiveTarget = 1;
        raycaster.setFromCamera(pointerNdc, camera);
        raycaster.ray.intersectPlane(interactionPlane, pointerWorld);

        const hit = findHitPrayerButterfly();
        if (hit) {
          host.style.cursor = 'pointer';
          if (hoveredSlotIndex !== hit.slotIndex) {
            hoveredSlotIndex = hit.slotIndex;
            const { sx, sy } = projectButterflyToHost(hit.slotIndex);
            const pos = computeSmartCardCoords(sx, sy, hostW, hostH);
            const wingColor = CATEGORY_WING_PALETTE[hit.prayer.category][0];
            setActiveHover({
              prayer: hit.prayer,
              slotIndex: hit.slotIndex,
              initialX: pos.x,
              initialY: pos.y,
              ringX: sx - 24,
              ringY: sy - 24,
              wingColor,
            });
          }
          return;
        }
        if (hoveredSlotIndex !== -1) {
          hoveredSlotIndex = -1;
          setActiveHover(null);
        }
        host.style.cursor = 'default';
      }
    };

    const handlePointerLeave = () => {
      pointerActiveTarget = 0;
      hoveredSlotIndex = -1;
      setActiveHover(null);
    };

    const handleClick = (event: MouseEvent) => {
      const rect = updatePointerNdc(event.clientX, event.clientY);
      if (!rect) {
        return;
      }
      const hit = findHitPrayerButterfly();
      if (hit) {
        onSelectRef.current(hit.prayer);
        return;
      }

      // Click on open white canvas -> trigger calm watercolor ripple & gently invite butterflies
      backdropMat.uniforms.uRippleOrigin.value.set(
        (event.clientX - rect.left) / rect.width,
        1 - (event.clientY - rect.top) / rect.height,
      );
      rippleAge = 0;
      backdropMat.uniforms.uRippleAge.value = 0;

      const worldPt = new THREE.Vector3();
      raycaster.setFromCamera(pointerNdc, camera);
      if (raycaster.ray.intersectPlane(interactionPlane, worldPt)) {
        rippleWorld = worldPt;
      }
    };

    host.addEventListener('pointermove', handlePointerMove, { passive: true });
    host.addEventListener('pointerleave', handlePointerLeave);
    host.addEventListener('click', handleClick);

    let isInView = true;
    let isTabVisible = document.visibilityState === 'visible';
    let rafId = 0;

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            ([entry]) => {
              isInView = Boolean(entry?.isIntersecting);
            },
            { threshold: 0.02 },
          )
        : null;
    intersectionObserver?.observe(host);

    const handleVisibility = () => {
      isTabVisible = document.visibilityState === 'visible';
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const syncDimensions = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w <= 0 || h <= 0) {
        return;
      }
      hostW = w;
      hostH = h;
      const nextDpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2);
      renderer.setPixelRatio(nextDpr);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      syncBackdrop(w, h);
      currentBounds = getVisibleBoundsAtZ(0.45, w, h);
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(syncDimensions)
        : null;
    resizeObserver?.observe(host);
    window.addEventListener('resize', syncDimensions);
    window.addEventListener('orientationchange', syncDimensions);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let lastLeadPrayerId = prayersRef.current[0]?.id ?? null;
    const scaleVec = new THREE.Vector3();

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isInView || !isTabVisible) {
        clock.getDelta();
        return;
      }

      const delta = Math.min(clock.getDelta(), 0.05);
      elapsed += delta;
      backdropMat.uniforms.uTime.value = elapsed;

      // Release butterfly #0 smoothly from center with a pastel ripple when a new prayer arrives live
      const leadPrayerId = prayersRef.current[0]?.id ?? null;
      if (leadPrayerId && leadPrayerId !== lastLeadPrayerId) {
        lastLeadPrayerId = leadPrayerId;
        if (butterflies[0]) {
          butterflies[0].pos.set(0, -currentBounds.visH * 0.34, 0.9);
          triggerCenterRipple();
        }
      }

      pointerActiveSmooth += (pointerActiveTarget - pointerActiveSmooth) * 0.08;
      backdropMat.uniforms.uPointerStrength.value = pointerActiveSmooth;

      if (rippleAge < 2.5) {
        rippleAge += delta;
        backdropMat.uniforms.uRippleAge.value = rippleAge;
        if (rippleAge >= 2.5) {
          rippleWorld = null;
        }
      }

      const activePrayers = prayersRef.current;

      for (let i = 0; i < butterflies.length; i += 1) {
        const b = butterflies[i];
        const prayer = activePrayers[i];
        const hasLivePrayer = Boolean(prayer);
        b.halo.visible = hasLivePrayer;

        // Live-sync wing palette whenever Realtime updates the prayer list
        const nextCat = prayer?.category ?? null;
        if (nextCat !== b.appliedCategory) {
          b.appliedCategory = nextCat;
          const nextPalette = nextCat
            ? CATEGORY_WING_PALETTE[nextCat]
            : AMBIENT_WING_PALETTES[i % AMBIENT_WING_PALETTES.length];
          const mats = getWingMaterials(nextPalette);
          b.leftFore.material = mats.fore;
          b.rightFore.material = mats.fore;
          b.leftHind.material = mats.hind;
          b.rightHind.material = mats.hind;
          b.palettePrimary = nextPalette[0];
        }

        const isHovered = i === hoveredSlotIndex && hasLivePrayer;
        const t = elapsed * b.speed + b.phase;

        // Graceful figure-8 Lissajous glide framing the hero headline
        let tx = (b.normX + Math.sin(t) * b.ampNormX) * currentBounds.visW;
        let ty =
          (b.normY + Math.sin(t * 1.55) * b.ampNormY + Math.cos(t * 0.7) * 0.025) *
          currentBounds.visH;
        const tz = b.baseZ + Math.cos(t * 0.8) * 0.24;

        // Soft elliptical clearance around the centered hero title so butterflies frame rather than obscure text
        const normXCur = tx / Math.max(1, currentBounds.visW);
        const normYCur = ty / Math.max(1, currentBounds.visH);
        const dxCenter = normXCur / 0.27;
        const dyCenter = (normYCur - 0.14) / 0.21;
        const ellipDistSq = dxCenter * dxCenter + dyCenter * dyCenter;
        if (!isHovered && ellipDistSq < 1.0 && ellipDistSq > 0.0001) {
          const push = (1.0 - Math.sqrt(ellipDistSq)) * 0.16;
          tx += (dxCenter >= 0 ? 1 : -1) * push * currentBounds.visW;
          ty += (dyCenter >= 0 ? 0.45 : -0.7) * push * currentBounds.visH;
        }

        // Gentle response to user's click watercolor ripple or curious pointer proximity
        if (!isHovered && rippleWorld && rippleAge < 2.1 && i % 2 === 0) {
          const pull = Math.sin((rippleAge / 2.1) * Math.PI) * 0.46;
          tx = THREE.MathUtils.lerp(
            tx,
            rippleWorld.x + Math.cos(t * 2.1) * 0.48,
            pull,
          );
          ty = THREE.MathUtils.lerp(
            ty,
            rippleWorld.y + Math.sin(t * 2.1) * 0.36,
            pull,
          );
        } else if (!isHovered && pointerActiveSmooth > 0.25 && i >= totalSlots - 2) {
          tx = THREE.MathUtils.lerp(
            tx,
            pointerWorld.x + Math.cos(t * 1.8) * 0.72,
            0.22 * pointerActiveSmooth,
          );
          ty = THREE.MathUtils.lerp(
            ty,
            pointerWorld.y + Math.sin(t * 2.0) * 0.52,
            0.22 * pointerActiveSmooth,
          );
        }

        const prevX = b.pos.x;
        const prevY = b.pos.y;
        // Hovering gently holds the Prayer Butterfly in serene showcase poise
        const followRate = isHovered ? 0.35 : 1.95;
        b.pos.x += (tx - b.pos.x) * Math.min(1, delta * followRate);
        b.pos.y += (ty - b.pos.y) * Math.min(1, delta * followRate);
        b.pos.z += (tz - b.pos.z) * Math.min(1, delta * followRate);
        b.group.position.copy(b.pos);

        const vx = b.pos.x - prevX;
        const vy = b.pos.y - prevY;
        const speedSq = vx * vx + vy * vy;

        const desiredHeading = isHovered
          ? Math.sin(elapsed * 1.4) * 0.08
          : speedSq > 1e-8
            ? Math.atan2(-vx, vy)
            : b.heading;
        const angleDiff = Math.atan2(
          Math.sin(desiredHeading - b.heading),
          Math.cos(desiredHeading - b.heading),
        );
        b.heading += angleDiff * Math.min(1, delta * 4.8);
        b.group.rotation.z = b.heading;

        // 3D studio pitch & graceful turn-banking so iridescent wings catch highlights cleanly
        const targetPitch = isHovered
          ? -0.18
          : -0.32 + Math.sin(elapsed * 1.3 + b.phase) * 0.09;
        const targetBank = isHovered
          ? Math.sin(elapsed * 1.1) * 0.12
          : THREE.MathUtils.clamp(angleDiff * 0.9, -0.45, 0.45);
        b.bodyGroup.rotation.x += (targetPitch - b.bodyGroup.rotation.x) * 0.09;
        b.bodyGroup.rotation.y += (targetBank - b.bodyGroup.rotation.y) * 0.09;

        const targetScale = isHovered
          ? b.baseScale * 1.24
          : hasLivePrayer
            ? b.baseScale
            : b.baseScale * 0.86;
        scaleVec.set(targetScale, targetScale, targetScale);
        b.group.scale.lerp(scaleVec, 0.11);

        // Organic glide-and-flap wingbeat with realistic 0.24 rad hindwing phase lag
        const flapRate = isHovered ? b.flapSpeed * 0.42 : b.flapSpeed;
        const cycle = elapsed * flapRate + b.phase;
        const foreFlap =
          0.14 + 0.70 * Math.sin(cycle) + 0.15 * Math.sin(cycle * 2.0);
        const hindFlap =
          0.14 +
          0.62 * Math.sin(cycle - 0.24) +
          0.13 * Math.sin((cycle - 0.24) * 2.0);

        b.leftFore.rotation.y = foreFlap;
        b.rightFore.rotation.y = -foreFlap;
        b.leftHind.rotation.y = hindFlap;
        b.rightHind.rotation.y = -hindFlap;

        if (hasLivePrayer) {
          const haloPulse =
            0.44 + Math.sin(elapsed * 2.2 + b.phase) * 0.07 + (isHovered ? 0.24 : 0);
          b.halo.scale.set(haloPulse, haloPulse, 1);
        }

        // Depth-responsive soft gallery-paper shadow trailing gently behind each butterfly
        const heightAboveBackdrop = b.pos.z + 1.92;
        b.shadow.position.set(
          b.pos.x + 0.08 * heightAboveBackdrop,
          b.pos.y - 0.10 * heightAboveBackdrop,
          -1.92,
        );
        b.shadow.rotation.z = b.heading;
        const wingOpen = Math.max(0.32, Math.cos(foreFlap * 0.72));
        b.shadow.scale.set(
          b.group.scale.x * wingOpen * 1.02,
          b.group.scale.y * 0.94,
          1,
        );
      }

      // Live 60fps 3D-projected positioning for the floating prayer card & target halo (zero React re-renders!)
      if (hoveredSlotIndex !== -1) {
        const { sx, sy } = projectButterflyToHost(hoveredSlotIndex);
        if (tooltipRef.current) {
          const { x, y } = computeSmartCardCoords(sx, sy, hostW, hostH);
          tooltipRef.current.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        }
        if (ringRef.current) {
          ringRef.current.style.transform = `translate3d(${(sx - 24).toFixed(1)}px, ${(sy - 24).toFixed(1)}px, 0)`;
        }
      }

      // Gently drifting pastel pollen specks
      const spAttr = speckGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < speckCount; i += 1) {
        const sm = speckMeta[i];
        sm.ny += sm.speed * delta;
        if (sm.ny > 0.54) {
          sm.ny = -0.54;
        }
        spAttr.setXYZ(
          i,
          (sm.nx + Math.sin(elapsed * 0.4 + sm.phase) * 0.04) * currentBounds.visW,
          sm.ny * currentBounds.visH,
          sm.z,
        );
      }
      spAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      externalRippleRef.current = null;
      window.cancelAnimationFrame(rafId);
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', syncDimensions);
      window.removeEventListener('orientationchange', syncDimensions);
      host.removeEventListener('pointermove', handlePointerMove);
      host.removeEventListener('pointerleave', handlePointerLeave);
      host.removeEventListener('click', handleClick);

      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden bg-white select-none">
      {/* Crisp white instant-paint fallback with whisper-soft pastel pinches */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 12% 24%, rgba(247, 133, 202, 0.11) 0%, transparent 42%), radial-gradient(circle at 88% 22%, rgba(251, 163, 139, 0.11) 0%, transparent 42%), radial-gradient(circle at 22% 84%, rgba(161, 216, 184, 0.14) 0%, transparent 45%), radial-gradient(circle at 78% 82%, rgba(249, 197, 111, 0.12) 0%, transparent 42%), #FFFFFF',
        }}
      />

      {/* Full-Bleed Minimalist Interactive 3D Prayer Butterflies Canvas */}
      <div
        ref={hostRef}
        aria-hidden="true"
        className={`absolute inset-0 z-[1] touch-pan-y transition-opacity duration-700 ${
          webglReady ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Delicate target focus ring locked to the hovered 3D Prayer Butterfly */}
      {activeHover ? (
        <div
          ref={ringRef}
          aria-hidden="true"
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${activeHover.ringX}px, ${activeHover.ringY}px, 0)`,
            borderColor: activeHover.wingColor,
          }}
          className="pointer-events-none absolute z-20 h-12 w-12 rounded-full border-2 border-dashed opacity-60 will-change-transform"
        />
      ) : null}

      {/* Minimalist 60fps 3D-Projected Gallery Card — tracks directly beside the hovered butterfly */}
      {activeHover ? (
        <div
          ref={tooltipRef}
          role="status"
          aria-live="polite"
          style={{
            left: 0,
            top: 0,
            transform: `translate3d(${activeHover.initialX}px, ${activeHover.initialY}px, 0)`,
          }}
          className="pointer-events-none absolute z-30 w-[276px] rounded-2xl border border-[#E4EFEF] bg-white/96 p-3.5 text-left shadow-[0_20px_46px_-16px_rgba(29,53,54,0.22),0_4px_12px_-4px_rgba(86,170,170,0.12)] backdrop-blur-md will-change-transform"
        >
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-[#1D3536]">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: activeHover.wingColor }}
                aria-hidden="true"
              />
              <span className="truncate">
                {activeHover.prayer.isAnonymous
                  ? 'Anonymous'
                  : activeHover.prayer.displayName ?? 'Anonymous'}
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-[#E9F6F6] px-2 py-0.5 font-medium text-[#226B6C]">
              {activeHover.prayer.category}
            </span>
          </div>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#506C6D]">
            {activeHover.prayer.content}
          </p>
          <div className="mt-2.5 flex items-center justify-between border-t border-[#EDF4F4] pt-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#378A8B]">
            <span className="inline-flex items-center gap-1">
              <HandHeart className="h-3 w-3 text-[#F785CA]" aria-hidden="true" />
              Click butterfly to pray
            </span>
            <ArrowUpRight className="h-3 w-3 opacity-75" aria-hidden="true" />
          </div>
        </div>
      ) : null}
    </div>
  );
}
