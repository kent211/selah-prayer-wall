import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import sanctuaryBackdropUrl from '@/assets/komunipray-sanctuary.jpg';
import { isWebGLSupported, prefersReducedMotion } from './webglSupport';

interface SanctuaryHero3DProps {
  /** When false (user is on another route), rendering pauses while keeping GPU resources warm. */
  isActive: boolean;
}

const LIVING_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * High-craft multi-zone living cinemagraph shader calibrated pixel-for-pixel to
 * Komunipray's sunlit lakeside community artwork (1672x941):
 * - Coherent traveling breeze sweeping across overhanging tree canopies, distant pines,
 *   lake water ripples, and foreground wildflowers/meadow grass
 * - Color-aware water isolation + strict protection mask so seated/standing people and
 *   wooden Adirondack chairs remain 100% crisp and anchored
 * - Slow layered cloud drift & sunlit atmospheric sky wisps
 * - Breathing golden sunrise halo, rotating crepuscular sunbeams, and dancing water glitter
 * - Subtle 18-second meditative lens breath (zero cursor chasing)
 */
const LIVING_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexture;
  uniform float uTime;
  uniform vec2 uImageAspect;
  varying vec2 vUv;

  vec2 coverUv(vec2 uv, vec2 scale, float breath) {
    return (uv - 0.5) * scale * breath + 0.5;
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * valueNoise(p);
      p = p * 2.02 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    // Subtle meditative 18s lens breath (1.0 -> 0.988) for organic cinema immersion
    float lensBreath = 1.0 - 0.010 * (0.5 - 0.5 * cos(uTime * 0.34));
    vec2 uv = coverUv(vUv, uImageAspect, lensBreath);
    vec4 baseSample = texture2D(uTexture, clamp(uv, 0.002, 0.998));
    float baseLuma = dot(baseSample.rgb, vec3(0.299, 0.587, 0.114));

    // Coherent natural breeze traveling smoothly across the landscape
    float travelingGust = sin(uTime * 0.68 - uv.x * 2.5) * 0.56
                        + sin(uTime * 1.42 - uv.x * 4.8 + 1.3) * 0.30
                        + sin(uTime * 2.35 + uv.x * 2.8) * 0.14;

    // Protection mask anchoring the community gathering & wooden chairs so faces/bodies never warp
    float centerCrowd = smoothstep(0.18, 0.25, uv.x) * (1.0 - smoothstep(0.80, 0.87, uv.x))
                      * smoothstep(0.14, 0.20, uv.y) * (1.0 - smoothstep(0.41, 0.46, uv.y));
    float leftCrowd = smoothstep(0.01, 0.04, uv.x) * (1.0 - smoothstep(0.18, 0.24, uv.x))
                    * smoothstep(0.22, 0.27, uv.y) * (1.0 - smoothstep(0.39, 0.43, uv.y));
    float rightCouple = smoothstep(0.89, 0.93, uv.x)
                      * smoothstep(0.18, 0.23, uv.y) * (1.0 - smoothstep(0.35, 0.39, uv.y));
    float peopleProtect = clamp(centerCrowd + leftCrowd + rightCouple, 0.0, 1.0);

    // 1. Top-left & top-right overhanging tree canopies swaying & rustling in the breeze
    float leftCanopyBox = (1.0 - smoothstep(0.08, 0.19, uv.x)) * smoothstep(0.53, 0.65, uv.y);
    float rightCanopyBox = smoothstep(0.69, 0.85, uv.x) * smoothstep(0.54, 0.66, uv.y);
    float canopyBox = clamp(leftCanopyBox + rightCanopyBox, 0.0, 1.0);

    // Isolate leaf/branch pixels vs open blue sky behind the leaves
    float isGreenOrGoldLeaf = clamp(
      smoothstep(0.02, 0.16, baseSample.g - baseSample.b * 0.92) +
      (1.0 - smoothstep(0.52, 0.78, baseLuma)) * 0.85,
      0.0,
      1.0
    );
    float canopyMask = canopyBox * (0.25 + 0.75 * isGreenOrGoldLeaf);
    float leafFlutter = (fbm(uv * 16.0 + vec2(uTime * 0.95, uTime * 0.55)) - 0.5) * 2.0;

    vec2 canopyOffset = vec2(
      sin(uTime * 1.25 + uv.y * 10.0 + uv.x * 5.0) * 0.0044
        + travelingGust * 0.0032
        + leafFlutter * 0.0020,
      cos(uTime * 1.05 + uv.x * 9.0 + uv.y * 6.0) * 0.0020
        + leafFlutter * 0.0010
    ) * canopyMask;

    // 2. Far shoreline pine forest (left & right treelines; center mountain stays stately & solid)
    float leftPines = (1.0 - smoothstep(0.35, 0.40, uv.x))
                    * smoothstep(0.42, 0.46, uv.y) * (1.0 - smoothstep(0.55, 0.59, uv.y));
    float rightPines = smoothstep(0.53, 0.60, uv.x)
                     * smoothstep(0.42, 0.46, uv.y) * (1.0 - smoothstep(0.57, 0.62, uv.y));
    float pineMask = clamp(leftPines + rightPines, 0.0, 1.0) * (1.0 - canopyBox);
    vec2 pineOffset = vec2(
      sin(uTime * 1.18 + uv.x * 22.0) * 0.0013 + travelingGust * 0.0009,
      cos(uTime * 0.96 + uv.x * 16.0) * 0.0005
    ) * pineMask;

    // 3. Foreground sunlit wildflowers & meadow grass rippling organically in the breeze
    float leftMeadow = (1.0 - smoothstep(0.24, 0.37, uv.x)) * (1.0 - smoothstep(0.14, 0.26, uv.y));
    float rightMeadow = smoothstep(0.65, 0.79, uv.x) * (1.0 - smoothstep(0.14, 0.25, uv.y));
    float bottomGrassRim = 1.0 - smoothstep(0.06, 0.13, uv.y);
    // Keep foreground rocks/soil steadier while foliage & flower petals sway lively
    float floraChroma = smoothstep(0.03, 0.16, max(baseSample.g, baseSample.r) - baseSample.b);
    float grassMask = clamp(leftMeadow + rightMeadow + bottomGrassRim * 0.75, 0.0, 1.0)
                    * (1.0 - peopleProtect)
                    * (0.35 + 0.65 * floraChroma);

    float grassWave = sin(uTime * 1.75 - uv.x * 20.0 + uv.y * 12.0) * 0.60
                    + cos(uTime * 2.75 + uv.x * 34.0 - uv.y * 10.0) * 0.40;
    vec2 grassOffset = vec2(
      grassWave * 0.0046 + travelingGust * 0.0024,
      sin(uTime * 1.55 + uv.x * 16.0) * 0.0014
    ) * grassMask;

    // 4. Color-aware lake water ripples (only touches cool azure/silver water pixels, never people)
    float lakeBand = smoothstep(0.285, 0.325, uv.y) * (1.0 - smoothstep(0.415, 0.445, uv.y));
    float isWaterHue = smoothstep(-0.04, 0.08, baseSample.b - baseSample.r * 0.88)
                     * smoothstep(0.30, 0.48, baseLuma);
    float lakeMask = lakeBand * (1.0 - peopleProtect * 0.92) * (0.35 + 0.65 * isWaterHue);

    float waterRipple = sin(uv.y * 175.0 + uTime * 1.75 + uv.x * 16.0) * 0.0022
                      + cos(uv.y * 110.0 - uTime * 1.25 + uv.x * 28.0) * 0.0013
                      + (valueNoise(vec2(uv.x * 28.0 - uTime * 0.8, uv.y * 70.0)) - 0.5) * 0.0014;
    vec2 lakeOffset = vec2(
      waterRipple,
      sin(uv.x * 42.0 + uTime * 1.35) * 0.00055
    ) * lakeMask;

    // 5. Gentle living cloud drift in the open sky
    float skyMask = smoothstep(0.50, 0.60, uv.y) * (1.0 - canopyMask);
    float cloudMask = skyMask * smoothstep(0.58, 0.85, baseLuma);
    vec2 cloudOffset = vec2(
      sin(uTime * 0.24) * 0.0055 + sin(uTime * 0.48 + uv.y * 5.5) * 0.0020,
      cos(uTime * 0.30 + uv.x * 4.5) * 0.0009
    ) * cloudMask;

    vec2 finalUv = clamp(
      uv + canopyOffset + pineOffset + grassOffset + lakeOffset + cloudOffset,
      0.002,
      0.998
    );
    vec4 color = texture2D(uTexture, finalUv);

    // 6. Dual-layer translucent sunlit sky wisps drifting lazily left-to-right
    float wisp1 = fbm(vec2(uv.x * 2.5 - uTime * 0.016, uv.y * 4.0));
    float wisp2 = fbm(vec2(uv.x * 4.2 - uTime * 0.025 + 3.7, uv.y * 6.5));
    float wispAlpha = (smoothstep(0.55, 0.82, wisp1) * 0.65 + smoothstep(0.60, 0.86, wisp2) * 0.35)
                    * skyMask * (1.0 - smoothstep(0.88, 0.99, uv.y));
    color.rgb = mix(color.rgb, vec3(1.0, 0.995, 0.97), wispAlpha * 0.13);

    // 7. Dancing golden sunlight glints across the sunlit lake surface
    float glintA = sin(uv.x * 84.0 + uTime * 2.0 + uv.y * 40.0) * cos(uv.y * 230.0 - uTime * 2.4);
    float glintB = sin(uv.x * 130.0 - uTime * 1.6) * cos(uv.y * 185.0 + uTime * 1.9);
    float sunWaterZone = smoothstep(0.26, 0.88, uv.x);
    float sparkle = (pow(max(0.0, glintA), 6.0) * 0.65 + pow(max(0.0, glintB), 8.0) * 0.35)
                  * lakeMask * sunWaterZone * 0.34;
    color.rgb += vec3(1.0, 0.96, 0.82) * sparkle;

    // 8. Backlit golden leaf shimmer filtering through the top-right sunlit branches
    float leafDapple = pow(0.5 + 0.5 * sin(uv.x * 45.0 + uv.y * 35.0 + uTime * 2.2), 4.0)
                     * rightCanopyBox * isGreenOrGoldLeaf * 0.14;
    color.rgb += vec3(1.0, 0.90, 0.60) * leafDapple;

    // 9. Breathing golden sunrise halo + sweeping volumetric crepuscular sunbeams
    vec2 sunOrigin = vec2(0.935, 0.615);
    vec2 fromSun = uv - sunOrigin;
    float sunDist = length(fromSun);
    float sunBreath = 0.88 + 0.12 * sin(uTime * 0.58);

    float sunGlow = exp(-sunDist * 2.45) * 0.24 * sunBreath;
    float rayAngle = atan(fromSun.y, fromSun.x);
    float rays = pow(0.5 + 0.5 * sin(rayAngle * 13.0 + uTime * 0.24), 3.0) * 0.55
               + pow(0.5 + 0.5 * sin(rayAngle * 22.0 - uTime * 0.18), 4.0) * 0.45;
    float rayFalloff = exp(-sunDist * 1.68) * smoothstep(0.14, 0.44, uv.y);
    float godRays = rays * rayFalloff * 0.13 * sunBreath;

    // Warm sun-dapple wave drifting gently across the foreground meadow
    float meadowWarmth = (0.5 + 0.5 * sin(uv.x * 5.0 - uTime * 0.55)) * grassMask * 0.045;
    color.rgb += vec3(1.0, 0.92, 0.72) * (sunGlow + godRays + meadowWarmth);

    gl_FragColor = color;
  }
`;

const MOTES_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aSoftness;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vAlpha;
  varying float vSoftness;

  void main() {
    vec3 pos = position;
    // Steady warm breeze drifting from the right sunrise toward center-left
    float drift = mod(pos.x - uTime * aSpeed + 6.0, 12.0) - 6.0;
    pos.x = drift;
    pos.y += sin(uTime * 0.52 + aPhase) * 0.18 + cos(uTime * 0.28 + aPhase * 1.7) * 0.08;
    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aScale * uPixelRatio * (18.0 / max(1.5, -mvPosition.z));
    float edgeFade = smoothstep(-5.8, -3.6, pos.x) * (1.0 - smoothstep(3.8, 5.8, pos.x));
    float twinkle = 0.26 + 0.28 * sin(uTime * 0.95 + aPhase);
    vAlpha = twinkle * edgeFade * (aSoftness > 0.5 ? 0.42 : 0.78);
    vSoftness = aSoftness;
  }
`;

const MOTES_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;
  varying float vSoftness;

  void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    if (dist > 0.5) discard;
    float inner = mix(0.06, 0.0, vSoftness);
    float soft = smoothstep(0.5, inner, dist);
    soft = mix(soft, soft * soft, vSoftness);
    gl_FragColor = vec4(1.0, 0.96, 0.82, soft * vAlpha);
  }
`;

export function SanctuaryHero3D({ isActive }: SanctuaryHero3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const isActiveRef = useRef(isActive);
  const [isReady, setIsReady] = useState(false);

  isActiveRef.current = isActive;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !isWebGLSupported() || prefersReducedMotion()) {
      return undefined;
    }

    const isMobile = window.innerWidth < 768;
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 30);
    camera.position.set(0, 0, 5.0);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);

    // Natural 16:9 aspect matching the uploaded 1672x941 artwork
    const imageNaturalAspect = 1672 / 941;
    const computeCoverScale = (w: number, h: number) => {
      const viewAspect = w / Math.max(1, h);
      if (viewAspect > imageNaturalAspect) {
        return new THREE.Vector2(1, imageNaturalAspect / viewAspect);
      }
      return new THREE.Vector2(viewAspect / imageNaturalAspect, 1);
    };

    const textureLoader = new THREE.TextureLoader();
    const backdropTexture = textureLoader.load(sanctuaryBackdropUrl, () => {
      setIsReady(true);
    });
    backdropTexture.colorSpace = THREE.SRGBColorSpace;
    backdropTexture.minFilter = THREE.LinearFilter;
    backdropTexture.magFilter = THREE.LinearFilter;

    const backdropGeo = new THREE.PlaneGeometry(1, 1);
    const backdropMat = new THREE.ShaderMaterial({
      uniforms: {
        uTexture: { value: backdropTexture },
        uTime: { value: 0 },
        uImageAspect: { value: computeCoverScale(width, height) },
      },
      vertexShader: LIVING_VERTEX_SHADER,
      fragmentShader: LIVING_FRAGMENT_SHADER,
      depthWrite: false,
    });
    const backdropMesh = new THREE.Mesh(backdropGeo, backdropMat);
    backdropMesh.position.set(0, 0, -1.0);

    const syncBackdropSize = (w: number, h: number) => {
      const dist = camera.position.z - backdropMesh.position.z;
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const planeH = 2 * Math.tan(vFov / 2) * dist * 1.01;
      const planeW = planeH * (w / Math.max(1, h));
      backdropMesh.scale.set(planeW, planeH, 1);
      backdropMat.uniforms.uImageAspect.value.copy(computeCoverScale(w, h));
    };
    syncBackdropSize(width, height);
    scene.add(backdropMesh);

    // Two-depth atmospheric golden sunlight motes + soft foreground bokeh orbs
    const crispCount = isMobile ? 26 : 56;
    const bokehCount = isMobile ? 8 : 18;
    const moteCount = crispCount + bokehCount;

    const positions = new Float32Array(moteCount * 3);
    const scales = new Float32Array(moteCount);
    const phases = new Float32Array(moteCount);
    const speeds = new Float32Array(moteCount);
    const softness = new Float32Array(moteCount);

    for (let i = 0; i < moteCount; i += 1) {
      const isBokeh = i >= crispCount;
      positions[i * 3] = (Math.random() - 0.5) * 11.4;
      positions[i * 3 + 1] = -1.6 + Math.random() * 3.8;
      positions[i * 3 + 2] = isBokeh
        ? 1.8 + Math.random() * 1.4
        : 0.1 + Math.random() * 1.6;
      scales[i] = isBokeh
        ? 5.2 + Math.random() * 5.4
        : 1.5 + Math.random() * 2.4;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = isBokeh
        ? 0.05 + Math.random() * 0.08
        : 0.09 + Math.random() * 0.14;
      softness[i] = isBokeh ? 1.0 : 0.0;
    }

    const motesGeo = new THREE.BufferGeometry();
    motesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    motesGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    motesGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    motesGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    motesGeo.setAttribute('aSoftness', new THREE.BufferAttribute(softness, 1));

    const motesMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: dpr },
      },
      vertexShader: MOTES_VERTEX_SHADER,
      fragmentShader: MOTES_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const motesPoints = new THREE.Points(motesGeo, motesMat);
    scene.add(motesPoints);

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
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0) {
        return;
      }
      const nextDpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2);
      renderer.setPixelRatio(nextDpr);
      motesMat.uniforms.uPixelRatio.value = nextDpr;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      syncBackdropSize(w, h);
      if (isActiveRef.current) {
        renderer.render(scene, camera);
      }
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

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isActiveRef.current || !isInView || !isTabVisible) {
        clock.getDelta();
        return;
      }
      const delta = Math.min(clock.getDelta(), 0.05);
      elapsed += delta;

      backdropMat.uniforms.uTime.value = elapsed;
      motesMat.uniforms.uTime.value = elapsed;
      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', syncDimensions);
      window.removeEventListener('orientationchange', syncDimensions);

      backdropGeo.dispose();
      backdropMat.dispose();
      backdropTexture.dispose();
      motesGeo.dispose();
      motesMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-[1] transition-opacity duration-700 ${
        isReady ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}
