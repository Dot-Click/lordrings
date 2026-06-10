/**
 * WaterScene.jsx — Complete rebuild.
 *
 * Architecture:
 *  - computeSky(uv, t) is a pure GLSL function returning sky color at any UV
 *  - Sky region  (y < 0.40): calls computeSky(uv) directly
 *  - Water region (y ≥ 0.40): calls computeSky(mirrorUV + waveDisp) so the
 *    reflection is literally the sky upside-down with wave distortion
 *  - Ripples use gradient-based displacement so expanding rings appear in the
 *    reflection rather than a scalar-height field
 */

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react'
import * as THREE from 'three'

/* ─────────────────────────────────────────────────────────────────────────────
   VERTEX SHADER
───────────────────────────────────────────────────────────────────────────── */
const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

/* ─────────────────────────────────────────────────────────────────────────────
   FRAGMENT SHADER
───────────────────────────────────────────────────────────────────────────── */
const FRAG = `
precision highp float;

uniform float uTime;
uniform vec2  uResolution;
uniform vec2  uMouse;
uniform vec3  uRipples[8];
uniform int   uRippleCount;

varying vec2 vUv;

/* ── Utilities ── */

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 17.5);
  return fract(p.x * p.y);
}

vec2 hash22(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i),             hash21(i + vec2(1,0)), u.x),
    mix(hash21(i + vec2(0,1)), hash21(i + vec2(1,1)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p  = rot * p * 2.1;
    a *= 0.5;
  }
  return v;
}

/* ── Grid-based star field ──
   Each grid cell hosts one potential star.
   Brightness is a power-law so most stars are faint. */
float starLayer(vec2 uv, float density, float t) {
  vec2 cell = floor(uv * density);
  vec2 f    = fract(uv * density);
  float acc = 0.0;

  for (int gy = -1; gy <= 1; gy++) {
    for (int gx = -1; gx <= 1; gx++) {
      vec2 c   = cell + vec2(float(gx), float(gy));
      vec2 pos = hash22(c);               // star position in cell 0-1
      float braw = hash21(c + 3.7);
      float b    = pow(braw, 3.5);        // power-law: most stars dim
      float twinkle = 0.75 + 0.25 * sin(t * (1.8 + braw * 5.0) + hash21(c) * 6.28);
      b *= twinkle;
      float sz  = mix(0.006, 0.045, b);
      vec2 diff = f - (pos + vec2(float(gx), float(gy)));
      float d   = length(diff);
      acc += smoothstep(sz, sz * 0.15, d) * b;
    }
  }
  return acc;
}

/* ── Feature star (bright, with diffraction spikes) ── */
float featureStar(vec2 uv, vec2 pos, float t, float idx) {
  float d   = length(uv - pos);
  float twi = 0.82 + 0.18 * sin(t * (1.4 + idx * 0.8) + idx * 2.09);
  float core = smoothstep(0.014, 0.0, d) * twi;
  float glow = exp(-d * d * 160.0) * 0.30 * twi;
  /* cross diffraction spikes */
  float sp1  = exp(-abs(uv.y - pos.y) * 380.0) * exp(-d * 9.0) * 0.14 * twi;
  float sp2  = exp(-abs(uv.x - pos.x) * 380.0) * exp(-d * 9.0) * 0.11 * twi;
  return core + glow + sp1 + sp2;
}

/* ── Milky Way band ── */
vec3 milkyWay(vec2 uv, float t) {
  /* rotate by ~25 deg */
  float ca = 0.906, sa = 0.423;
  vec2 ruv = vec2(ca * uv.x - sa * uv.y, sa * uv.x + ca * uv.y);
  float band  = exp(-pow((ruv.y - 0.55) * 7.5, 2.0));
  float dens  = fbm(ruv * 3.8 + vec2(t * 0.006, 0.0));
  dens = max(0.0, dens - 0.28);
  return vec3(0.38, 0.52, 0.95) * dens * band * 0.22;
}

/* ══════════════════════════════════════════════════════════════════
   SKY FUNCTION — can be called at ANY uv (for sky or for reflection)
══════════════════════════════════════════════════════════════════ */
vec3 computeSky(vec2 uv, float t) {
  uv = clamp(uv, 0.0, 1.0);

  /* gradient */
  float yN = uv.y;
  vec3 top    = vec3(0.001, 0.003, 0.016);
  vec3 mid    = vec3(0.003, 0.012, 0.048);
  vec3 horiz  = vec3(0.007, 0.032, 0.095);
  float yP    = pow(yN, 0.6);            /* non-linear horizon brightening */
  vec3 sky    = mix(top, mix(mid, horiz, yP), yP);

  /* milky way */
  sky += milkyWay(uv, t);

  /* star layers (three scales) */
  float s1 = starLayer(uv,           65.0, t);
  float s2 = starLayer(uv * 1.17,    30.0, t);
  float s3 = starLayer(uv * 0.91,    14.0, t);

  /* slight color tint per layer */
  sky += vec3(0.82, 0.88, 1.00) * s1 * 0.45;
  sky += vec3(0.95, 0.90, 1.00) * s2 * 0.80;
  sky += vec3(1.00, 0.96, 0.88) * s3 * 1.20;

  /* 4 bright feature stars */
  float fs;
  fs = featureStar(uv, vec2(0.22, 0.18), t, 0.0); sky += vec3(0.9,0.95,1.0) * fs;
  fs = featureStar(uv, vec2(0.67, 0.11), t, 1.0); sky += vec3(1.0,0.92,0.85)* fs;
  fs = featureStar(uv, vec2(0.44, 0.27), t, 2.0); sky += vec3(0.85,0.9,1.0) * fs;
  fs = featureStar(uv, vec2(0.80, 0.20), t, 3.0); sky += vec3(1.0,0.95,0.9) * fs;

  /* moon */
  vec2 moonPos  = vec2(0.28, 0.21);
  float moonD   = length(uv - moonPos);
  float moonCore = smoothstep(0.040, 0.030, moonD);
  float corona1  = exp(-moonD * moonD * 60.0)  * 0.38;
  float corona2  = exp(-moonD * moonD * 20.0)  * 0.14;
  float corona3  = exp(-moonD * moonD * 6.0)   * 0.055;
  sky += vec3(0.50, 0.65, 1.00) * corona3;
  sky += vec3(0.55, 0.70, 1.00) * corona2;
  sky += vec3(0.65, 0.80, 1.00) * corona1;
  sky += vec3(0.88, 0.92, 0.96) * moonCore;

  return sky;
}

/* ════════════════════════════════════
   WAVE DISPLACEMENT
════════════════════════════════════ */
vec2 waveDisp(vec2 p, float t, float depth) {
  vec2 d = vec2(0.0);

  /* large slow swell */
  d.x += sin(p.x * 3.8 + t * 0.55) * cos(p.y * 1.4 + t * 0.32) * 0.018;
  d.y += cos(p.x * 2.9 + t * 0.42) * sin(p.y * 2.1 + t * 0.28) * 0.014;

  /* medium chop */
  d.x += sin(p.x * 8.5 - t * 0.95 + p.y * 2.0) * 0.009;
  d.y += cos(p.x * 7.0 + t * 0.80 - p.y * 1.7) * 0.008;

  /* fine ripples */
  d.x += sin(p.x * 17.0 + t * 1.55 + p.y * 4.2) * 0.004;
  d.y += cos(p.x * 21.0 - t * 1.30 + p.y * 5.0) * 0.003;

  /* micro detail */
  d.x += sin(p.x * 38.0 + t * 2.10 + p.y * 8.0) * 0.0015;
  d.y += cos(p.x * 33.0 - t * 1.85 + p.y * 7.2) * 0.0012;

  /* depth scaling: more distortion further from horizon */
  d *= (0.35 + depth * 1.5);
  return d;
}

/* compute approximate wave surface normal (finite differences) */
vec2 waveNormal(vec2 p, float t, float depth) {
  float e = 0.004;
  vec2 d0 = waveDisp(p, t, depth);
  vec2 dx = waveDisp(p + vec2(e, 0.0), t, depth);
  vec2 dy = waveDisp(p + vec2(0.0, e), t, depth);
  return vec2((dx.x - d0.x) / e, (dy.y - d0.y) / e);
}

/* ════════════════════════════════════
   CLICK RIPPLE DISPLACEMENT
   Uses the gradient of concentric ring waves so the
   reflected sky is visibly displaced outward in rings.
════════════════════════════════════ */
vec2 rippleDisp(vec2 p, vec2 center, float age) {
  vec2  toP  = p - center;
  float dist = length(toP);
  if (dist < 0.001) return vec2(0.0);
  vec2  dir  = toP / dist;

  float speed    = 0.50;
  float envelope = exp(-age * 2.6) * exp(-dist * 4.5);

  /* three concentric rings at different radii */
  float r0 = age * speed;
  float r1 = age * speed * 0.62;
  float r2 = age * speed * 0.32;

  float wave = 0.0;
  wave += cos((dist - r0) * 52.0) * exp(-pow(dist - r0, 2.0) * 160.0) * 1.0;
  wave += cos((dist - r1) * 48.0) * exp(-pow(dist - r1, 2.0) * 190.0) * 0.55;
  wave += cos((dist - r2) * 44.0) * exp(-pow(dist - r2, 2.0) * 220.0) * 0.30;

  return dir * wave * envelope * 0.032;
}

/* ════════════════════════════════════
   MAIN
════════════════════════════════════ */
void main() {
  vec2  uv     = vUv;
  float t      = uTime;
  float aspect = uResolution.x / uResolution.y;

  /* Horizon: sky = top 40%, water = bottom 60% */
  const float HORIZON = 0.40;

  bool  isWater = uv.y > HORIZON;
  float depth   = isWater ? (uv.y - HORIZON) / (1.0 - HORIZON) : 0.0;

  vec3 color;

  /* ─── SKY ─── */
  if (!isWater) {
    color = computeSky(uv, t);

  /* ─── WATER ─── */
  } else {

    /* aspect-corrected coordinate for all distance calculations */
    vec2 ap = vec2(uv.x * aspect, uv.y);

    /* 1 ── ambient wave displacement */
    vec2 wd = waveDisp(ap, t, depth);

    /* 2 ── mouse soft ripple */
    vec2 mAP  = vec2(uMouse.x * aspect, uMouse.y);
    float mD  = length(ap - mAP);
    vec2  mDir = mD > 0.001 ? (ap - mAP) / mD : vec2(0.0);
    float mW   = cos(mD * 28.0 - t * 3.8) * exp(-mD * 4.2) * 0.5;
    wd += mDir * mW * 0.006;

    /* 3 ── click/tap ripples */
    for (int i = 0; i < 8; i++) {
      if (i >= uRippleCount) break;
      vec2 rC = vec2(uRipples[i].x * aspect, uRipples[i].y);
      wd += rippleDisp(ap, rC, uRipples[i].z);
    }

    /* 4 ── mirror UV: reflect uv.y about HORIZON, add displacement */
    vec2 reflUV = vec2(
      clamp(uv.x  + wd.x * 0.85, 0.001, 0.999),
      clamp(2.0 * HORIZON - uv.y + wd.y, 0.001, HORIZON - 0.001)
    );

    /* 5 ── sample sky at reflected position
             depth-based secondary sample simulates surface blur */
    vec3 refl = computeSky(reflUV, t);

    /* blur: one additional sample offset by depth-scaled noise */
    float blurSc = depth * 0.011;
    float bNoise = noise(ap * 14.0 + vec2(t * 0.4, t * 0.25)) * 2.0 - 1.0;
    vec2  blurOff = vec2(bNoise * blurSc, bNoise * blurSc * 0.45);
    vec3  refl2  = computeSky(clamp(reflUV + blurOff, 0.0, 1.0), t);
    refl = mix(refl, refl2, min(depth * 0.9, 0.45));

    /* 6 ── water base color (dark deep blue, gets darker with depth) */
    vec3 waterBase = mix(
      vec3(0.004, 0.016, 0.055),
      vec3(0.001, 0.005, 0.018),
      depth
    );

    /* 7 ── Fresnel: grazing angle = near-perfect reflection, steep = mix with waterBase */
    float fresnel = mix(0.88, 0.42, smoothstep(0.0, 1.0, depth));

    /* 8 ── compose */
    color = mix(waterBase, refl, fresnel);

    /* 9 ── specular highlight: moon reflection on wave peaks */
    vec2  wN    = waveNormal(ap, t, depth);
    vec2  lDir  = normalize(vec2(0.28 * aspect, HORIZON) - ap);
    float spec  = pow(max(0.0, dot(normalize(wN + vec2(0.0, -0.5)), lDir)), 10.0);
    spec *= (1.0 - depth * 0.65) * 0.40;
    color += vec3(0.75, 0.88, 1.00) * spec;

    /* 10 ── caustic glimmer (bright sparks riding wave peaks) */
    float gA = noise(ap * 22.0 + vec2(t * 0.85, t * 0.55));
    float gB = noise(ap * 38.0 - vec2(t * 0.60, t * 0.40));
    float glimmer = pow(max(0.0, gA - 0.78) / 0.22, 2.5)
                  + pow(max(0.0, gB - 0.84) / 0.16, 2.0) * 0.4;
    glimmer *= (1.0 - depth * 0.75);
    /* only flash on actual wave peaks */
    float peak = smoothstep(0.0, 0.025, (wd.x + wd.y) * 0.5 + 0.010);
    glimmer *= peak;
    color += vec3(0.65, 0.82, 1.0) * glimmer * 0.50;

    /* 11 ── moon column reflection (bright column from moon down into water) */
    float moonColX = 0.28;
    float colDist  = abs(uv.x - moonColX + wd.x * 0.6);
    float colAtten = exp(-colDist * colDist * 180.0) * (1.0 - depth * 0.5);
    color += vec3(0.20, 0.30, 0.55) * colAtten * 0.18;

    /* 12 ── horizon mist blend */
    float hBlend = smoothstep(HORIZON, HORIZON + 0.018, uv.y);
    color = mix(color * 1.15, color, hBlend);
  }

  /* ─── SHARED ─── */

  /* atmospheric glow right at the horizon line */
  float horizGlow = exp(-pow((uv.y - HORIZON) * 22.0, 2.0)) * 0.28;
  color += vec3(0.03, 0.10, 0.28) * horizGlow;

  /* seamline softener: blend sky into water across 2px */
  if (isWater) {
    float seam = smoothstep(0.0, 0.008, uv.y - HORIZON);
    color = mix(computeSky(vec2(uv.x, HORIZON - 0.002), t), color, seam);
  }

  /* vignette (aspect-corrected) */
  vec2 vUV = (uv * 2.0 - 1.0) * vec2(aspect, 1.0);
  float vig = 1.0 - dot(vUV, vUV) * 0.20;
  vig = clamp(vig, 0.0, 1.0);
  vig = vig * vig * (3.0 - 2.0 * vig);
  color *= vig;

  /* film grain */
  float grain = (hash21(uv + fract(t * 0.07)) - 0.5) * 0.010;
  color += grain;

  /* subtle gamma / exposure */
  color = pow(max(color, 0.0), vec3(0.88));

  gl_FragColor = vec4(color, 1.0);
}
`

/* ─────────────────────────────────────────────────────────────────────────────
   REACT COMPONENT
───────────────────────────────────────────────────────────────────────────── */
const MAX_RIPPLES = 8

const WaterScene = forwardRef(function WaterScene({ onReady }, ref) {
  const mountRef  = useRef(null)
  const stateRef  = useRef({
    renderer: null, scene: null, camera: null, material: null,
    ripples: [], mouse: { x: 0.5, y: 0.5 }, animId: null, clock: null
  })

  /* expose addRipple so parent (Home) can fire one on nav-click */
  const addRipple = useCallback((x, y) => {
    const s = stateRef.current
    if (s.ripples.length >= MAX_RIPPLES) s.ripples.shift()
    s.ripples.push({ x, y, age: 0 })
  }, [])

  useImperativeHandle(ref, () => ({ addRipple }), [addRipple])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    const s = stateRef.current

    /* renderer */
    const dpr = Math.min(window.devicePixelRatio, 2)
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    renderer.setPixelRatio(dpr)
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    Object.assign(renderer.domElement.style, { position:'absolute', inset:0, width:'100%', height:'100%' })
    mount.appendChild(renderer.domElement)
    s.renderer = renderer

    /* scene */
    const scene  = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    s.scene = scene; s.camera = camera
    s.clock = new THREE.Clock()

    /* fullscreen quad */
    const geo = new THREE.PlaneGeometry(2, 2)
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uTime:        { value: 0 },
        uResolution:  { value: new THREE.Vector2(mount.clientWidth, mount.clientHeight) },
        uMouse:       { value: new THREE.Vector2(0.5, 0.5) },
        uRipples:     { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector3()) },
        uRippleCount: { value: 0 }
      }
    })
    s.material = mat
    scene.add(new THREE.Mesh(geo, mat))

    /* animation loop */
    const animate = () => {
      s.animId = requestAnimationFrame(animate)
      mat.uniforms.uTime.value = s.clock.getElapsedTime()
      mat.uniforms.uMouse.value.set(s.mouse.x, s.mouse.y)

      /* age and prune ripples */
      s.ripples = s.ripples.filter(r => r.age < 1.0)
      s.ripples.forEach(r => { r.age += 0.006 })   /* ~2.8 s lifetime at 60fps */

      mat.uniforms.uRippleCount.value = Math.min(s.ripples.length, MAX_RIPPLES)
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const r = s.ripples[i]
        mat.uniforms.uRipples.value[i].set(r ? r.x : 0, r ? r.y : 0, r ? r.age : 0)
      }
      renderer.render(scene, camera)
    }
    animate()

    /* resize */
    const onResize = () => {
      renderer.setSize(mount.clientWidth, mount.clientHeight)
      mat.uniforms.uResolution.value.set(mount.clientWidth, mount.clientHeight)
    }
    window.addEventListener('resize', onResize)

    /* pointer / touch */
    const getUV = (clientX, clientY) => {
      const r = mount.getBoundingClientRect()
      return { x: (clientX - r.left) / r.width, y: 1 - (clientY - r.top) / r.height }
    }
    const onMove  = e => { const {x,y} = getUV(e.clientX, e.clientY); s.mouse.x=x; s.mouse.y=y }
    const onClick = e => { const {x,y} = getUV(e.clientX, e.clientY); addRipple(x, y) }
    const onTMove = e => { const t0=e.touches[0]; const {x,y}=getUV(t0.clientX,t0.clientY); s.mouse.x=x; s.mouse.y=y }
    const onTStart= e => { const t0=e.touches[0]; const {x,y}=getUV(t0.clientX,t0.clientY); addRipple(x,y) }

    mount.addEventListener('mousemove', onMove)
    mount.addEventListener('mousedown', onClick)
    mount.addEventListener('touchmove',  onTMove,  { passive: true })
    mount.addEventListener('touchstart', onTStart, { passive: true })

    if (onReady) setTimeout(onReady, 60)

    return () => {
      cancelAnimationFrame(s.animId)
      window.removeEventListener('resize', onResize)
      mount.removeEventListener('mousemove', onMove)
      mount.removeEventListener('mousedown', onClick)
      mount.removeEventListener('touchmove',  onTMove)
      mount.removeEventListener('touchstart', onTStart)
      renderer.dispose(); geo.dispose(); mat.dispose()
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement)
    }
  }, [onReady, addRipple])

  return (
    <div ref={mountRef}
      style={{ position:'absolute', inset:0, width:'100%', height:'100%' }}
      aria-hidden="true"
    />
  )
})

export default WaterScene
