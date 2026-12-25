import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BookOpen, ChevronRight } from 'lucide-react';
import { SELAH_VERSES, type SelahVerse } from '@/lib/constants';
import { isWebGLSupported, prefersReducedMotion } from './webglSupport';

interface ScriptureBible3DProps {
  verseIndex: number;
  onTurnPage: () => void;
}

const PAGE_W = 1.92;
const PAGE_H = 2.52;
const STACK_DEPTH = 0.24;
const PAGE_TURN_DURATION = 0.92;

/**
 * Generates a subtle pebble-grain espresso leather texture for cover & spine realism.
 */
function createLeatherTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  if (cctx && bctx) {
    // Rich Deep Lagoon Teal storybook leather hardcover harmonizing with #56AAAA
    cctx.fillStyle = '#2B6E70';
    cctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, size, size);

    // Deterministic leather pebble grain
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 4200; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.8 + rand() * 2.1;
      const shade = rand() > 0.5 ? 'rgba(96, 178, 178, 0.24)' : 'rgba(24, 62, 64, 0.28)';
      cctx.fillStyle = shade;
      cctx.beginPath();
      cctx.arc(x, y, r, 0, Math.PI * 2);
      cctx.fill();

      const bVal = Math.round(108 + rand() * 44);
      bctx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bctx.beginPath();
      bctx.arc(x, y, r, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  return { map, bumpMap };
}

/**
 * Generates fine gilded horizontal page-leaf edge striations.
 */
function createGildedEdgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 64, 0);
    grad.addColorStop(0, '#D4B062');
    grad.addColorStop(0.5, '#EAD08B');
    grad.addColorStop(1, '#C7A04D');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);

    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(130, 96, 36, 0.22)' : 'rgba(255, 248, 224, 0.25)';
      ctx.fillRect(0, y, 64, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Soft warm studio contact shadow directly under the open Bible.
 */
function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 245);
    grad.addColorStop(0, 'rgba(32, 24, 18, 0.34)');
    grad.addColorStop(0.48, 'rgba(32, 24, 18, 0.16)');
    grad.addColorStop(0.78, 'rgba(32, 24, 18, 0.04)');
    grad.addColorStop(1, 'rgba(32, 24, 18, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Word-wraps text cleanly onto a 2D canvas context and returns final Y position.
 */
function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

/**
 * Paints crisp editorial Scripture typography directly onto a high-DPI Bible page canvas.
 */
function paintBiblePage(
  canvas: HTMLCanvasElement,
  side: 'left' | 'right',
  verse: SelahVerse,
  verseIndex: number,
) {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  // Warm archival cotton parchment base
  ctx.fillStyle = '#FCF8EF';
  ctx.fillRect(0, 0, w, h);

  // Subtle natural paper warmth gradient + realistic curved spine gutter shadow
  const gutterGrad =
    side === 'left'
      ? ctx.createLinearGradient(w * 0.68, 0, w, 0)
      : ctx.createLinearGradient(0, 0, w * 0.32, 0);

  if (side === 'left') {
    gutterGrad.addColorStop(0, 'rgba(92, 72, 48, 0)');
    gutterGrad.addColorStop(0.7, 'rgba(92, 72, 48, 0.055)');
    gutterGrad.addColorStop(1, 'rgba(54, 40, 26, 0.24)');
  } else {
    gutterGrad.addColorStop(0, 'rgba(54, 40, 26, 0.24)');
    gutterGrad.addColorStop(0.3, 'rgba(92, 72, 48, 0.055)');
    gutterGrad.addColorStop(1, 'rgba(92, 72, 48, 0)');
  }
  ctx.fillStyle = gutterGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft outer vignette tint
  const edgeGrad =
    side === 'left'
      ? ctx.createLinearGradient(0, 0, w * 0.14, 0)
      : ctx.createLinearGradient(w * 0.86, 0, w, 0);
  if (side === 'left') {
    edgeGrad.addColorStop(0, 'rgba(182, 152, 102, 0.12)');
    edgeGrad.addColorStop(1, 'rgba(182, 152, 102, 0)');
  } else {
    edgeGrad.addColorStop(0, 'rgba(182, 152, 102, 0)');
    edgeGrad.addColorStop(1, 'rgba(182, 152, 102, 0.12)');
  }
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, w, h);

  // Margins biased slightly away from the center gutter just like real book typography
  const marginLeft = side === 'left' ? 76 : 92;
  const marginRight = side === 'left' ? 92 : 76;
  const contentWidth = w - marginLeft - marginRight;

  // Top gilded editorial hairline rules
  ctx.strokeStyle = 'rgba(196, 154, 72, 0.48)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(marginLeft, 104);
  ctx.lineTo(w - marginRight, 104);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(196, 154, 72, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginLeft, 111);
  ctx.lineTo(w - marginRight, 111);
  ctx.stroke();

  if (side === 'left') {
    // Left page: Living Scripture Reflection & Prayer Invitation
    ctx.fillStyle = '#7A6855';
    ctx.font = '600 18px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KOMUNIPRAY  ·  LIVING SCRIPTURE', marginLeft, 86);

    // Subtle minimalist cross emblem in brushed gold
    const cx = marginLeft + contentWidth / 2;
    const cy = 228;
    ctx.strokeStyle = '#C99A49';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx, cy + 36);
    ctx.moveTo(cx - 21, cy - 9);
    ctx.lineTo(cx + 21, cy - 9);
    ctx.stroke();

    // Soft topic pill centered below cross (Mint-Lagoon palette)
    const topicLabel = verse.topic.toUpperCase();
    ctx.font = '700 19px "DM Sans", system-ui, sans-serif';
    const badgeW = Math.max(138, ctx.measureText(topicLabel).width + 44);
    const badgeX = cx - badgeW / 2;
    const badgeY = 304;
    ctx.fillStyle = '#E9F6F6';
    ctx.beginPath();
    ctx.roundRect(badgeX, badgeY, badgeW, 40, 20);
    ctx.fill();
    ctx.strokeStyle = 'rgba(86, 170, 170, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#226B6C';
    ctx.textAlign = 'center';
    ctx.fillText(topicLabel, cx, badgeY + 26);

    // Reflection heading
    ctx.fillStyle = '#1D3536';
    ctx.font = '600 28px Georgia, "Times New Roman", serif';
    ctx.fillText('A Moment of Reflection', cx, 424);

    // Thin decorative divider in Blossom Pink
    ctx.strokeStyle = 'rgba(247, 133, 202, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 34, 452);
    ctx.lineTo(cx + 34, 452);
    ctx.stroke();

    // Verse prompt text centered cleanly
    ctx.fillStyle = '#4A3F35';
    ctx.font = 'italic 30px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    const promptWords = verse.prompt.split(/\s+/);
    let line = '';
    let py = 524;
    for (let i = 0; i < promptWords.length; i += 1) {
      const test = line ? `${line} ${promptWords[i]}` : promptWords[i];
      if (ctx.measureText(test).width > contentWidth - 20 && line) {
        ctx.fillText(line, cx, py);
        line = promptWords[i];
        py += 46;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, cx, py);
    }

    // Quiet meditation footnote near bottom
    ctx.fillStyle = '#8B7B6A';
    ctx.font = '500 18px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Read slowly · Carry this word into prayer', cx, h - 134);

    // Folio number
    ctx.fillStyle = '#9A8B7A';
    ctx.font = '500 18px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${verseIndex * 2 + 1}`, marginLeft, h - 68);
  } else {
    // Right page: Illuminated Scripture Passage
    ctx.fillStyle = '#D96B52';
    ctx.font = '700 20px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(verse.reference.toUpperCase(), w - marginRight, 86);

    // Reference display heading
    ctx.fillStyle = '#226B6C';
    ctx.font = '700 24px "DM Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(verse.reference.toUpperCase(), marginLeft, 186);

    // Illuminated Blossom-Peach drop cap + crisp serif verse body
    const cleanText = verse.text.trim();
    const firstChar = cleanText.charAt(0);
    const restText = cleanText.slice(1);

    // Drop cap box glow
    ctx.fillStyle = 'rgba(247, 133, 202, 0.14)';
    ctx.beginPath();
    ctx.roundRect(marginLeft - 6, 224, 78, 86, 14);
    ctx.fill();

    ctx.fillStyle = '#C94E96';
    ctx.font = '700 84px Georgia, "Times New Roman", serif';
    ctx.fillText(firstChar, marginLeft + 4, 298);

    // Adaptive font size so short and long verses both balance gracefully on the page
    const isLong = cleanText.length > 125;
    const fontSize = isLong ? 32 : 38;
    const lineHeight = isLong ? 49 : 57;

    ctx.fillStyle = '#1B1613';
    ctx.font = `${fontSize}px Georgia, "Times New Roman", serif`;

    // First two lines wrap cleanly beside the drop cap, remainder spans full width
    const dropIndent = 84;
    const words = restText.split(/\s+/);
    let line = '';
    let yPos = 264;
    let lineNum = 0;

    for (let i = 0; i < words.length; i += 1) {
      const currentX = lineNum < 2 ? marginLeft + dropIndent : marginLeft;
      const currentMaxW = lineNum < 2 ? contentWidth - dropIndent : contentWidth;
      const testLine = line ? `${line} ${words[i]}` : words[i];

      if (ctx.measureText(testLine).width > currentMaxW && line) {
        ctx.fillText(line, currentX, yPos);
        line = words[i];
        yPos += lineHeight;
        lineNum += 1;
      } else {
        line = testLine;
      }
    }
    if (line) {
      const currentX = lineNum < 2 ? marginLeft + dropIndent : marginLeft;
      ctx.fillText(line, currentX, yPos);
      yPos += lineHeight;
    }

    // Subtle gilded signature line beneath the passage
    const ruleY = Math.min(yPos + 28, h - 180);
    ctx.strokeStyle = 'rgba(196, 154, 72, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(marginLeft, ruleY);
    ctx.lineTo(marginLeft + 92, ruleY);
    ctx.stroke();

    ctx.fillStyle = '#7A6855';
    ctx.font = 'italic 22px Georgia, "Times New Roman", serif';
    drawWrappedText(
      ctx,
      `— ${verse.reference}`,
      marginLeft,
      ruleY + 40,
      contentWidth,
      32,
    );

    // Folio number
    ctx.fillStyle = '#9A8B7A';
    ctx.font = '500 18px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${verseIndex * 2 + 2}`, w - marginRight, h - 68);
  }
}

/**
 * Computes realistic open-book vertical page arch height for normalized horizontal distance t in [0, 1] from spine.
 */
function pageArchHeight(t: number): number {
  const arch = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.21;
  const outerLift = t * 0.055;
  return arch + outerLift;
}

/**
 * Builds a smooth curved top page surface mesh anchored at the spine (x = 0).
 */
function createCurvedPageGeometry(side: 'left' | 'right'): THREE.BufferGeometry {
  const segX = 34;
  const segZ = 18;
  const geo = new THREE.PlaneGeometry(PAGE_W, PAGE_H, segX, segZ);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const rawX = pos.getX(i); // [-PAGE_W/2, +PAGE_W/2]
    const t =
      side === 'right'
        ? (rawX + PAGE_W / 2) / PAGE_W
        : (PAGE_W / 2 - rawX) / PAGE_W;

    const worldX = side === 'right' ? t * PAGE_W : -t * PAGE_W;
    const worldY = pageArchHeight(t);
    pos.setXYZ(i, worldX, worldY, pos.getZ(i));
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a solid curved page-block extrusion so the open Bible has realistic thick gilded edges from every orbit angle.
 */
function createCurvedPageBlockGeometry(side: 'left' | 'right'): THREE.BufferGeometry {
  const steps = 28;
  const shape = new THREE.Shape();

  // Top curve from spine to outer edge
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = side === 'right' ? t * PAGE_W : -t * PAGE_W;
    const y = pageArchHeight(t) - 0.006;
    if (i === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }

  // Bottom face returning from outer edge back to spine
  for (let i = steps; i >= 0; i -= 1) {
    const t = i / steps;
    const x = side === 'right' ? t * PAGE_W : -t * PAGE_W;
    const y = -STACK_DEPTH + t * 0.04;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: PAGE_H,
    bevelEnabled: false,
    curveSegments: 12,
  });
  // Center along Z axis
  geo.translate(0, 0, -PAGE_H / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a dynamic curved turning page mesh updated smoothly each frame during a 3D page flip.
 */
function updateTurningPageGeometry(
  geo: THREE.BufferGeometry,
  progress: number,
) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  // Angle sweeps smoothly from 0 (lying on right page) to PI (resting on left page)
  const angle = progress * Math.PI;
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const midLift = Math.sin(progress * Math.PI);

  for (let i = 0; i < pos.count; i += 1) {
    const uvAttr = geo.attributes.uv as THREE.BufferAttribute;
    const t = uvAttr.getX(i); // 0 at spine -> 1 at outer page edge
    const v = uvAttr.getY(i); // 0..1 along page height

    const radius = t * PAGE_W;
    // Chord sweeps 0 -> PI cleanly while arch stays +Y at both ends so sheet lands flush on left page
    const chordX = radius * cosA;
    const chordY = radius * sinA;
    const arch = pageArchHeight(t);
    const paperBillow = Math.sin(t * Math.PI) * midLift;

    const x = chordX + paperBillow * 0.18;
    const y = chordY + arch * (1 - 0.35 * midLift) + paperBillow * 0.14 + 0.008;
    const z = (0.5 - v) * PAGE_H;

    pos.setXYZ(i, x, y, z);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

/**
 * Interactive 3D Open Leather-Bound Bible with live rendered Scripture typography,
 * physical 3D curved page-turn animation, gilded edges, woven vermilion ribbon bookmark,
 * and studio sunlit lighting. Synced 1:1 with the Home page Scripture reflection card.
 */
export function ScriptureBible3D({
  verseIndex,
  onTurnPage,
}: ScriptureBible3DProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const onTurnPageRef = useRef(onTurnPage);
  const triggerTurnRef = useRef<((nextIdx: number) => void) | null>(null);
  const currentRenderedIdxRef = useRef<number>(verseIndex);
  const [webglActive, setWebglActive] = useState(false);

  onTurnPageRef.current = onTurnPage;

  const activeVerse = SELAH_VERSES[verseIndex] ?? SELAH_VERSES[0];

  // Whenever parent verseIndex updates (from 3-min auto-rotation or button click), animate a physical 3D page turn
  useEffect(() => {
    if (verseIndex !== currentRenderedIdxRef.current) {
      triggerTurnRef.current?.(verseIndex);
    }
  }, [verseIndex]);

  const handleTurnClick = useCallback(() => {
    onTurnPageRef.current();
  }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !isWebGLSupported() || prefersReducedMotion()) {
      return undefined;
    }

    const isMobile = window.innerWidth < 768;
    const width = host.clientWidth || 640;
    const height = host.clientHeight || 460;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 3.35, 4.35);
    camera.lookAt(0, -0.05, 0.1);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    // updateStyle=false prevents Three.js from writing fixed pixel inline styles that lock CSS Grid shrinking
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(renderer.domElement);
    setWebglActive(true);

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

    // Soft studio reflections so gilded gold edges & leather pebble grain respond authentically
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();

    // Warm sunlit study lighting
    const hemiLight = new THREE.HemisphereLight('#FFFDF8', '#D8CEC0', 1.15);
    scene.add(hemiLight);

    const sunKey = new THREE.DirectionalLight('#FFF1D6', 1.65);
    sunKey.position.set(4.5, 6.2, 3.8);
    scene.add(sunKey);

    const skyFill = new THREE.DirectionalLight('#DCEEFF', 0.55);
    skyFill.position.set(-4.5, 4.0, -2.5);
    scene.add(skyFill);

    const warmRim = new THREE.PointLight('#FFBE73', 0.9, 10, 1.8);
    warmRim.position.set(2.4, 2.2, -1.6);
    scene.add(warmRim);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(res: T): T => {
      disposables.push(res);
      return res;
    };

    // Procedural leather, gilded page edge, and contact shadow textures
    const leather = createLeatherTextures();
    track(leather.map);
    track(leather.bumpMap);
    const gildedEdgeTex = track(createGildedEdgeTexture());
    const contactShadowTex = track(createContactShadowTexture());

    // Live high-DPI canvas textures for Left Page, Right Page, and Turning Sheet (front & back)
    const createPageCanvas = () => {
      const c = document.createElement('canvas');
      c.width = 768;
      c.height = 1024;
      return c;
    };

    const leftCanvas = createPageCanvas();
    const rightCanvas = createPageCanvas();
    const turnFrontCanvas = createPageCanvas();
    const turnBackCanvas = createPageCanvas();

    const initialIdx = currentRenderedIdxRef.current;
    const initialVerse = SELAH_VERSES[initialIdx] ?? SELAH_VERSES[0];
    paintBiblePage(leftCanvas, 'left', initialVerse, initialIdx);
    paintBiblePage(rightCanvas, 'right', initialVerse, initialIdx);

    const makePageTexture = (canvas: HTMLCanvasElement) => {
      const tex = track(new THREE.CanvasTexture(canvas));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      return tex;
    };

    const leftPageTex = makePageTexture(leftCanvas);
    const rightPageTex = makePageTexture(rightCanvas);
    const turnFrontTex = makePageTexture(turnFrontCanvas);
    const turnBackTex = makePageTexture(turnBackCanvas);
    // Flip horizontal UV on BackSide turning sheet so incoming left page reads left-to-right as it lands
    turnBackTex.wrapS = THREE.RepeatWrapping;
    turnBackTex.repeat.x = -1;
    turnBackTex.offset.x = 1;

    // Materials
    const leatherMat = track(
      new THREE.MeshStandardMaterial({
        map: leather.map,
        bumpMap: leather.bumpMap,
        bumpScale: 0.014,
        roughness: 0.62,
        metalness: 0.08,
      }),
    );

    const goldBrassMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#F9C56F'),
        roughness: 0.28,
        metalness: 0.78,
      }),
    );

    const gildedEdgeMat = track(
      new THREE.MeshStandardMaterial({
        map: gildedEdgeTex,
        roughness: 0.36,
        metalness: 0.56,
      }),
    );

    const leftPageMat = track(
      new THREE.MeshStandardMaterial({
        map: leftPageTex,
        roughness: 0.78,
        metalness: 0.0,
      }),
    );

    const rightPageMat = track(
      new THREE.MeshStandardMaterial({
        map: rightPageTex,
        roughness: 0.78,
        metalness: 0.0,
      }),
    );

    const turnFrontMat = track(
      new THREE.MeshStandardMaterial({
        map: turnFrontTex,
        roughness: 0.76,
        metalness: 0.0,
        side: THREE.FrontSide,
      }),
    );

    const turnBackMat = track(
      new THREE.MeshStandardMaterial({
        map: turnBackTex,
        roughness: 0.76,
        metalness: 0.0,
        side: THREE.BackSide,
      }),
    );

    // Root Open Bible Group
    const bibleGroup = new THREE.Group();
    bibleGroup.position.set(0, 0.08, 0.05);
    scene.add(bibleGroup);

    // Grounded soft studio shadow beneath the open Bible
    const shadowPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(5.6, 4.1)),
      track(
        new THREE.MeshBasicMaterial({
          map: contactShadowTex,
          transparent: true,
          depthWrite: false,
        }),
      ),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, -0.42, 0.12);
    scene.add(shadowPlane);

    // Hardcover Leather Boards (with authentic book-cover overhang)
    const coverW = PAGE_W + 0.13;
    const coverH = PAGE_H + 0.16;
    const coverGeo = track(new THREE.BoxGeometry(coverW, 0.065, coverH));

    const leftCover = new THREE.Mesh(coverGeo, leatherMat);
    leftCover.position.set(-coverW / 2 - 0.04, -STACK_DEPTH - 0.032, 0);
    leftCover.rotation.z = -0.04;
    bibleGroup.add(leftCover);

    const rightCover = new THREE.Mesh(coverGeo, leatherMat);
    rightCover.position.set(coverW / 2 + 0.04, -STACK_DEPTH - 0.032, 0);
    rightCover.rotation.z = 0.04;
    bibleGroup.add(rightCover);

    // Rounded leather spine cradle + gold-tooled spine ribs
    const spineGeo = track(
      new THREE.CylinderGeometry(0.16, 0.16, coverH, 24, 1, false, Math.PI * 0.5, Math.PI),
    );
    spineGeo.rotateX(Math.PI / 2);
    const spineMesh = new THREE.Mesh(spineGeo, leatherMat);
    spineMesh.position.set(0, -STACK_DEPTH - 0.03, 0);
    bibleGroup.add(spineMesh);

    const ribGeo = track(
      new THREE.TorusGeometry(0.165, 0.011, 8, 24, Math.PI),
    );
    for (const zOff of [-0.88, -0.32, 0.32, 0.88]) {
      const rib = new THREE.Mesh(ribGeo, goldBrassMat);
      rib.rotation.z = Math.PI;
      rib.position.set(0, -STACK_DEPTH - 0.03, zOff);
      bibleGroup.add(rib);
    }

    // Subtle brushed-gold corner guards on the four outer cover corners
    const cornerGeo = track(new THREE.BoxGeometry(0.16, 0.072, 0.16));
    const cornerCoords: Array<[number, number]> = [
      [-coverW - 0.02, -coverH / 2 + 0.07],
      [-coverW - 0.02, coverH / 2 - 0.07],
      [coverW + 0.02, -coverH / 2 + 0.07],
      [coverW + 0.02, coverH / 2 - 0.07],
    ];
    for (const [cx, cz] of cornerCoords) {
      const guard = new THREE.Mesh(cornerGeo, goldBrassMat);
      guard.position.set(cx, -STACK_DEPTH + 0.008, cz);
      bibleGroup.add(guard);
    }

    // Solid curved gilded page stacks (left & right)
    const leftBlockMesh = new THREE.Mesh(
      track(createCurvedPageBlockGeometry('left')),
      gildedEdgeMat,
    );
    bibleGroup.add(leftBlockMesh);

    const rightBlockMesh = new THREE.Mesh(
      track(createCurvedPageBlockGeometry('right')),
      gildedEdgeMat,
    );
    bibleGroup.add(rightBlockMesh);

    // Top curved live-printed Scripture page surfaces
    const leftPageMesh = new THREE.Mesh(
      track(createCurvedPageGeometry('left')),
      leftPageMat,
    );
    leftPageMesh.userData = { isBiblePage: true };
    bibleGroup.add(leftPageMesh);

    const rightPageMesh = new THREE.Mesh(
      track(createCurvedPageGeometry('right')),
      rightPageMat,
    );
    rightPageMesh.userData = { isBiblePage: true };
    bibleGroup.add(rightPageMesh);

    // Dynamic 3D turning sheet (two-sided curved mesh swept smoothly across the spine)
    const turnGeo = track(new THREE.PlaneGeometry(PAGE_W, PAGE_H, 34, 16));
    updateTurningPageGeometry(turnGeo, 0);

    const turnFrontMesh = new THREE.Mesh(turnGeo, turnFrontMat);
    const turnBackMesh = new THREE.Mesh(turnGeo, turnBackMat);
    const turningSheetGroup = new THREE.Group();
    turningSheetGroup.add(turnFrontMesh);
    turningSheetGroup.add(turnBackMesh);
    turningSheetGroup.visible = false;
    bibleGroup.add(turningSheetGroup);

    // Woven Komunipray vermilion-orange satin ribbon bookmark draping gracefully out of the spine
    const ribbonPoints = [
      new THREE.Vector3(0.015, 0.01, -PAGE_H * 0.44),
      new THREE.Vector3(0.03, 0.025, 0.15),
      new THREE.Vector3(0.11, 0.04, PAGE_H * 0.49),
      new THREE.Vector3(0.18, -0.08, PAGE_H * 0.57),
      new THREE.Vector3(0.24, -0.22, PAGE_H * 0.67),
      new THREE.Vector3(0.32, -0.27, PAGE_H * 0.77),
    ];
    const ribbonCurve = new THREE.CatmullRomCurve3(ribbonPoints);
    const ribbonGeo = track(new THREE.TubeGeometry(ribbonCurve, 32, 0.026, 8, false));
    ribbonGeo.scale(1.8, 0.24, 1);
    const ribbonMat = track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#F785CA'),
        roughness: 0.42,
        metalness: 0.06,
      }),
    );
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    bibleGroup.add(ribbonMesh);

    // Subtle sunlit dust motes rising serenely in the warm study light above the open Bible
    const moteCount = isMobile ? 16 : 28;
    const motePositions = new Float32Array(moteCount * 3);
    const moteMeta: Array<{ x: number; z: number; speed: number; phase: number }> = [];
    for (let i = 0; i < moteCount; i += 1) {
      const x = (Math.random() - 0.5) * 4.4;
      const y = 0.05 + Math.random() * 2.1;
      const z = (Math.random() - 0.5) * 3.2;
      motePositions[i * 3] = x;
      motePositions[i * 3 + 1] = y;
      motePositions[i * 3 + 2] = z;
      moteMeta.push({
        x,
        z,
        speed: 0.09 + Math.random() * 0.12,
        phase: Math.random() * Math.PI * 2,
      });
    }
    const moteGeo = track(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = track(
      new THREE.PointsMaterial({
        color: new THREE.Color('#E9B866'),
        size: 0.042,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    const motes = new THREE.Points(moteGeo, moteMat);
    scene.add(motes);

    // 3D Page-Turn Animation State
    let isTurning = false;
    let turnProgress = 0;
    let pendingTargetIdx: number | null = null;

    const beginPageTurn = (targetIdx: number) => {
      const currentIdx = currentRenderedIdxRef.current;
      if (targetIdx === currentIdx) {
        return;
      }
      const prevVerse = SELAH_VERSES[currentIdx] ?? SELAH_VERSES[0];
      const nextVerse = SELAH_VERSES[targetIdx] ?? SELAH_VERSES[0];

      // Front of turning sheet carries the outgoing right page; back carries the incoming left page
      paintBiblePage(turnFrontCanvas, 'right', prevVerse, currentIdx);
      paintBiblePage(turnBackCanvas, 'left', nextVerse, targetIdx);
      turnFrontTex.needsUpdate = true;
      turnBackTex.needsUpdate = true;

      // Immediately reveal the incoming right Scripture underneath as the page lifts away
      paintBiblePage(rightCanvas, 'right', nextVerse, targetIdx);
      rightPageTex.needsUpdate = true;

      pendingTargetIdx = targetIdx;
      turnProgress = 0;
      isTurning = true;
      updateTurningPageGeometry(turnGeo, 0);
      turningSheetGroup.visible = true;
    };

    triggerTurnRef.current = beginPageTurn;

    // Smooth interactive orbit (drag to inspect + click/tap Bible to turn page)
    const defaultPitchForWidth = (w: number) => (w < 520 ? 0.76 : 0.64);
    let orbitYaw = 0.0;
    let targetYaw = 0.0;
    let orbitPitch = defaultPitchForWidth(width);
    let targetPitch = orbitPitch;
    let hasUserOrbited = false;
    let activePointerId: number | null = null;
    let isDragging = false;
    let dragDistance = 0;
    let lastX = 0;
    let lastY = 0;
    let isHoveringBook = false;

    const pointer = new THREE.Vector2();
    const raycaster = new THREE.Raycaster();
    const hitTargets: THREE.Object3D[] = [leftPageMesh, rightPageMesh, leftBlockMesh, rightBlockMesh];

    const hitsBibleAt = (clientX: number, clientY: number): boolean => {
      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return false;
      }
      pointer.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -(((clientY - rect.top) / rect.height) * 2 - 1),
      );
      raycaster.setFromCamera(pointer, camera);
      return raycaster.intersectObjects(hitTargets, false).length > 0;
    };

    const handlePointerDown = (event: PointerEvent) => {
      // Ignore secondary touches during pinch-zoom
      if (activePointerId !== null) {
        return;
      }
      activePointerId = event.pointerId;
      isDragging = true;
      dragDistance = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      if (event.pointerType === 'mouse') {
        host.style.cursor = 'grabbing';
      }
    };

    const handlePointerEnd = (event: PointerEvent) => {
      if (activePointerId !== event.pointerId) {
        return;
      }
      activePointerId = null;
      isDragging = false;
      if (event.pointerType === 'mouse') {
        host.style.cursor = isHoveringBook ? 'pointer' : 'grab';
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (isDragging) {
        if (activePointerId !== event.pointerId) {
          return;
        }
        const dx = event.clientX - lastX;
        const dy = event.clientY - lastY;
        dragDistance += Math.hypot(dx, dy);
        lastX = event.clientX;
        lastY = event.clientY;
        if (dragDistance > 3) {
          hasUserOrbited = true;
        }
        targetYaw = THREE.MathUtils.clamp(targetYaw - dx * 0.0075, -0.78, 0.78);
        targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.0055, 0.36, 1.08);
        return;
      }

      if (event.pointerType === 'mouse') {
        isHoveringBook = hitsBibleAt(event.clientX, event.clientY);
        host.style.cursor = isHoveringBook ? 'pointer' : 'grab';
      }
    };

    const handlePointerLeave = () => {
      isHoveringBook = false;
      if (!isDragging) {
        host.style.cursor = 'default';
      }
    };

    // Perform fresh raycast on click/tap so mobile touchscreens (which don't hover first) turn pages reliably
    const handleClick = (event: MouseEvent) => {
      if (dragDistance > 8) {
        return;
      }
      if (hitsBibleAt(event.clientX, event.clientY)) {
        onTurnPageRef.current();
      }
    };

    host.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    host.addEventListener('pointermove', handlePointerMove, { passive: true });
    host.addEventListener('pointerleave', handlePointerLeave);
    host.addEventListener('click', handleClick);

    let isInView = false;
    let isTabVisible = document.visibilityState === 'visible';
    let rafId = 0;

    const intersectionObserver = new IntersectionObserver(
      ([entry]) => {
        isInView = Boolean(entry?.isIntersecting);
      },
      { threshold: 0.05 },
    );
    intersectionObserver.observe(host);

    const handleVisibility = () => {
      isTabVisible = document.visibilityState === 'visible';
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // Bounding-volume + HUD-safe-area camera fit so the open Bible, turning page, and ribbon never clip at any aspect ratio
    let camDist = 5.6;
    const computeCameraDist = (w: number, h: number) => {
      const aspect = Math.max(0.5, w / Math.max(1, h));
      const vFovRad = THREE.MathUtils.degToRad(camera.fov);
      const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);
      const safeVerticalScale = Math.max(0.64, (h - 92) / Math.max(180, h));
      // Account for front-corner depth closer to camera (+1.05) and turning page arc clearance
      const fitWidth = 2.34 / Math.tan(hFovRad / 2) + 1.05;
      const fitHeight = 1.56 / (Math.tan(vFovRad / 2) * safeVerticalScale) + 0.95;
      return Math.max(5.45, fitWidth, fitHeight);
    };

    const positionCamera = () => {
      camera.position.x = Math.sin(orbitYaw) * Math.cos(orbitPitch) * camDist;
      camera.position.y = Math.sin(orbitPitch) * camDist + 0.14;
      camera.position.z = Math.cos(orbitYaw) * Math.cos(orbitPitch) * camDist;
      camera.lookAt(0, -0.02, 0.06);
    };

    camDist = computeCameraDist(width, height);
    positionCamera();
    renderer.render(scene, camera);

    const handleResize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (w <= 0 || h <= 0) {
        return;
      }
      const nextDpr = Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2);
      renderer.setPixelRatio(nextDpr);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      camDist = computeCameraDist(w, h);
      if (!hasUserOrbited) {
        targetPitch = defaultPitchForWidth(w);
        orbitPitch = targetPitch;
      }
      positionCamera();
      renderer.render(scene, camera);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(handleResize)
        : null;
    resizeObserver?.observe(host);
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);

    const clock = new THREE.Clock();
    let elapsed = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isInView || !isTabVisible) {
        clock.getDelta();
        return;
      }

      const delta = Math.min(clock.getDelta(), 0.05);
      elapsed += delta;

      // Gentle breathing idle sway when not dragging
      const idleYaw = isDragging ? 0 : Math.sin(elapsed * 0.42) * 0.085;
      orbitYaw += (targetYaw + idleYaw - orbitYaw) * 0.075;
      orbitPitch += (targetPitch - orbitPitch) * 0.075;
      positionCamera();

      // Subtle meditative hover lift & ribbon sway
      bibleGroup.position.y = 0.08 + Math.sin(elapsed * 0.95) * 0.032;
      ribbonMesh.rotation.y = Math.sin(elapsed * 1.15) * 0.025;

      // Advance physical 3D curved page turn if active
      if (isTurning) {
        turnProgress = Math.min(1, turnProgress + delta / PAGE_TURN_DURATION);
        // Smooth cubic ease-in-out
        const eased =
          turnProgress < 0.5
            ? 4 * turnProgress * turnProgress * turnProgress
            : 1 - Math.pow(-2 * turnProgress + 2, 3) / 2;

        updateTurningPageGeometry(turnGeo, eased);

        if (turnProgress >= 1 && pendingTargetIdx !== null) {
          const landedIdx = pendingTargetIdx;
          const landedVerse = SELAH_VERSES[landedIdx] ?? SELAH_VERSES[0];
          paintBiblePage(leftCanvas, 'left', landedVerse, landedIdx);
          leftPageTex.needsUpdate = true;
          currentRenderedIdxRef.current = landedIdx;
          turningSheetGroup.visible = false;
          isTurning = false;
          pendingTargetIdx = null;
        }
      }

      // Gently drifting sunlit dust motes
      const posAttr = moteGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i += 1) {
        const meta = moteMeta[i];
        let y = posAttr.getY(i) + meta.speed * delta;
        if (y > 2.2) {
          y = 0.02;
        }
        posAttr.setXYZ(
          i,
          meta.x + Math.sin(elapsed * 0.55 + meta.phase) * 0.12,
          y,
          meta.z + Math.cos(elapsed * 0.45 + meta.phase) * 0.1,
        );
      }
      posAttr.needsUpdate = true;

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      triggerTurnRef.current = null;
      window.cancelAnimationFrame(rafId);
      intersectionObserver.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      host.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      host.removeEventListener('pointermove', handlePointerMove);
      host.removeEventListener('pointerleave', handlePointerLeave);
      host.removeEventListener('click', handleClick);

      disposables.forEach((d) => d.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative h-[320px] w-full overflow-hidden rounded-3xl border border-[#DCEAE8] bg-[radial-gradient(ellipse_82%_72%_at_78%_16%,rgba(255,244,218,0.88)_0%,rgba(255,240,249,0.72)_46%,rgba(233,246,246,0.92)_100%)] shadow-[var(--shadow-card)] min-[420px]:h-[370px] sm:h-[430px] lg:h-[470px]">
      <div
        ref={hostRef}
        className="h-full w-full touch-pan-y"
        aria-hidden="true"
      />

      {!webglActive ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/90 shadow-md ring-1 ring-[#F785CA]/30 sm:h-20 sm:w-20">
            <BookOpen className="h-8 w-8 text-[#378A8B] sm:h-9 sm:w-9" aria-hidden="true" />
          </div>
          <p className="mt-4 font-display text-sm font-semibold text-[#1D3536] sm:text-base">
            Open Scripture &middot; {activeVerse.reference}
          </p>
          <p className="mt-1.5 max-w-xs font-serif text-xs italic text-[#506C6D] sm:text-sm">
            &ldquo;{activeVerse.text}&rdquo;
          </p>
        </div>
      ) : null}

      {/* Top Interactive Status & Turn Page Control */}
      <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2 sm:left-4 sm:right-4 sm:top-4">
        <span className="komuni-pill-glass inline-flex min-w-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-[#1D3536] sm:px-3.5">
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-[#56AAAA]" aria-hidden="true" />
          <span className="truncate">
            Open Bible &middot; {verseIndex + 1}/{SELAH_VERSES.length}
          </span>
        </span>

        <button
          type="button"
          onClick={handleTurnClick}
          className="komuni-pill-glass inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold text-[#1D3536] transition-all hover:bg-white sm:px-3.5 sm:text-xs cursor-pointer"
        >
          <span>Turn Page</span>
          <ChevronRight className="h-3.5 w-3.5 text-[#F785CA]" aria-hidden="true" />
        </button>
      </div>

      {/* Bottom Interaction Hint */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-center sm:bottom-4 sm:left-4 sm:right-4">
        <span className="komuni-pill-glass max-w-full truncate rounded-full px-3 py-1 text-[10px] font-medium text-[#1D3536] sm:px-3.5 sm:text-[11px]">
          <span className="hidden sm:inline">
            Drag to inspect &middot; Click the Bible to turn the page
          </span>
          <span className="sm:hidden">
            Drag to inspect &middot; Tap Bible to turn page
          </span>
        </span>
      </div>
    </div>
  );
}
