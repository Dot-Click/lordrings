/**
 * WaterScene.jsx
 *
 * A calm night lake. The sky occupies the top ~27% of the screen.
 * Everything below is water that mirrors the sky with gentle displacement.
 * Mountains sit on the horizon as dark silhouettes.
 *
 * Art direction: Interstellar / LOTR title sequence — elegant, quiet, vast.
 * NOT a game menu. Reduce effects. Increase realism.
 */

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react'
import * as THREE from 'three'

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const FRAG = `
precision highp float;

uniform float uTime;
uniform vec2  uResolution;
uniform vec2  uMouse;
uniform vec3  uRipples[8];
uniform int   uRippleCount;

varying vec2 vUv;

/* ── noise ── */

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), u.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = r * p * 2.0;
    a *= 0.5;
  }
  return v;
}

/* ── stars: simple, natural ── */

float stars(vec2 uv, float density, float t) {
  vec2 cell = floor(uv * density);
  vec2 f = fract(uv * density);
  float brightness = 0.0;

  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 neighbor = vec2(float(x), float(y));
      vec2 c = cell + neighbor;
      float rnd = hash(c);
      vec2 pos = vec2(hash(c + 0.1), hash(c + 0.7));
      float b = pow(rnd, 6.0);
      float twinkle = 0.8 + 0.2 * sin(t * (1.0 + rnd * 3.0) + rnd * 6.28);
      b *= twinkle;
      float sz = mix(0.015, 0.060, b);
      float d = length(f - pos - neighbor);
      brightness += smoothstep(sz, sz * 0.08, d) * b;
    }
  }
  return brightness;
}

/* ══════════════════════════════════════════
   computeSky — called for sky AND reflection
══════════════════════════════════════════ */
vec3 computeSky(vec2 uv, float t) {
  uv = clamp(uv, 0.0, 1.0);

  float y = uv.y;
  vec3 deep   = vec3(0.001, 0.004, 0.018);
  vec3 mid    = vec3(0.003, 0.012, 0.042);
  vec3 bright = vec3(0.006, 0.025, 0.075);

  float f = pow(y, 0.55);
  vec3 sky = mix(deep, mix(mid, bright, f), f);

  /* nebula haze — very faint, no milky way band */
  float haze = fbm(uv * 2.5 + vec2(t * 0.003, 0.0));
  haze = max(0.0, haze - 0.42);
  sky += vec3(0.010, 0.018, 0.050) * haze * 0.6;

  /* stars — two layers for depth */
  float s1 = stars(uv, 55.0, t);
  float s2 = stars(uv + 0.5, 22.0, t);
  sky += vec3(0.85, 0.90, 1.00) * s1 * 0.35;
  sky += vec3(0.95, 0.92, 0.88) * s2 * 0.65;

  /* moon — soft, natural glow — no hard core */
  vec2 moonPos = vec2(0.30, 0.22);
  float md = length(uv - moonPos);
  float glow1 = exp(-md * md * 100.0) * 0.22;
  float glow2 = exp(-md * md * 25.0)  * 0.09;
  float glow3 = exp(-md * md * 8.0)   * 0.035;
  sky += vec3(0.45, 0.55, 0.80) * glow1;
  sky += vec3(0.30, 0.40, 0.65) * glow2;
  sky += vec3(0.15, 0.22, 0.45) * glow3;

  return sky;
}

/* ── mountain silhouette ── */
float mountainLine(float x) {
  return 0.72
    + 0.10 * noise(vec2(x * 2.0 + 10.0, 0.5))
    + 0.05 * noise(vec2(x * 5.0 + 3.0, 0.5))
    + 0.025 * noise(vec2(x * 12.0, 0.5));
}

/* ── gentle wave displacement ── */
vec2 waveDisp(vec2 p, float t, float depth) {
  vec2 d = vec2(0.0);

  /* slow breathing swell */
  d.x += sin(p.x * 2.5 + t * 0.25) * cos(p.y * 1.0 + t * 0.15) * 0.008;
  d.y += cos(p.x * 2.0 + t * 0.18) * sin(p.y * 1.5 + t * 0.12) * 0.006;

  /* medium texture */
  d.x += sin(p.x * 6.0 - t * 0.40 + p.y * 1.5) * 0.004;
  d.y += cos(p.x * 5.0 + t * 0.35 - p.y * 1.2) * 0.003;

  /* fine surface detail */
  d.x += sin(p.x * 14.0 + t * 0.70 + p.y * 3.0) * 0.0015;
  d.y += cos(p.x * 12.0 - t * 0.55 + p.y * 2.5) * 0.0010;

  d *= (0.4 + depth * 0.8);
  return d;
}

/* ── click ripple ── */
vec2 rippleDisp(vec2 p, vec2 center, float age) {
  vec2 toP = p - center;
  float dist = length(toP);
  if (dist < 0.001) return vec2(0.0);
  vec2 dir = toP / dist;

  float radius = age * 0.35;
  float envelope = exp(-age * 2.0) * exp(-dist * 3.5);
  float wave = cos((dist - radius) * 42.0) * exp(-pow(dist - radius, 2.0) * 120.0);

  return dir * wave * envelope * 0.018;
}

/* ══════════════════
   MAIN
══════════════════ */
void main() {
  vec2 uv = vUv;
  float t = uTime;
  float aspect = uResolution.x / uResolution.y;

  /* horizon at 27% from top (73% in UV-from-bottom space)
     UV y=0 is bottom, y=1 is top in our shader
     But vUv.y=0 is bottom of screen, =1 is top.
     We want sky to be the top 27%, water the bottom 73%.
     So horizon is at vUv.y = 0.73 — above that is sky, below is water. */
  const float HORIZON = 0.73;

  bool isWater = uv.y < HORIZON;
  float depth = isWater ? (HORIZON - uv.y) / HORIZON : 0.0;

  /* remap sky UV: sky exists in uv.y [HORIZON..1.0] → skyUV [0..1] */
  float skyRange = 1.0 - HORIZON;

  vec3 color;

  if (!isWater) {
    /* ── SKY ── */
    vec2 skyUV = vec2(uv.x, (uv.y - HORIZON) / skyRange);
    color = computeSky(skyUV, t);

    /* mountain silhouette */
    float mLine = mountainLine(uv.x);
    /* mLine is ~0.72-0.9 in raw space, remap to sky UV */
    float mY = (mLine - HORIZON) / skyRange;
    float mtn = smoothstep(0.005, 0.0, skyUV.y - clamp(mY, 0.0, 1.0));
    vec3 mtnColor = vec3(0.002, 0.005, 0.014);
    color = mix(color, mtnColor, mtn);

  } else {
    /* ── WATER ── */
    vec2 ap = vec2(uv.x * aspect, uv.y);

    /* ambient wave displacement */
    vec2 wd = waveDisp(ap, t, depth);

    /* mouse — subtle distortion that follows the cursor */
    vec2 mAP = vec2(uMouse.x * aspect, uMouse.y);
    float mDist = length(ap - mAP);
    vec2 mDir = mDist > 0.001 ? (ap - mAP) / mDist : vec2(0.0);
    float mWave = sin(mDist * 18.0 - t * 2.0) * exp(-mDist * 3.5) * 0.3;
    wd += mDir * mWave * 0.003;

    /* click ripples */
    for (int i = 0; i < 8; i++) {
      if (i >= uRippleCount) break;
      vec2 rC = vec2(uRipples[i].x * aspect, uRipples[i].y);
      wd += rippleDisp(ap, rC, uRipples[i].z);
    }

    /* mirror: reflect UV about the horizon, apply displacement */
    /* distance from horizon = HORIZON - uv.y
       mirrored sky position = HORIZON + (HORIZON - uv.y) = 2*HORIZON - uv.y
       remap into sky UV space */
    float mirrorY = 2.0 * HORIZON - uv.y;
    vec2 reflUV = vec2(
      clamp(uv.x + wd.x, 0.001, 0.999),
      clamp((mirrorY + wd.y - HORIZON) / skyRange, 0.001, 0.999)
    );

    /* sample sky at mirrored position */
    vec3 refl = computeSky(reflUV, t);

    /* reflected mountain silhouette */
    float rMLine = mountainLine(reflUV.x * skyRange + HORIZON > 1.0 ? uv.x : uv.x + wd.x * 0.3);
    float rMY = (rMLine - HORIZON) / skyRange;
    float rMtn = smoothstep(0.005, 0.0, reflUV.y - clamp(rMY, 0.0, 1.0));
    refl = mix(refl, vec3(0.002, 0.005, 0.014), rMtn);

    /* blur: depth-based softening via second offset sample */
    float blurAmt = depth * 0.008;
    float bn = noise(ap * 10.0 + vec2(t * 0.2, t * 0.15)) * 2.0 - 1.0;
    vec2 blurOff = vec2(bn * blurAmt, bn * blurAmt * 0.4);
    vec3 refl2 = computeSky(clamp(reflUV + blurOff, 0.001, 0.999), t);
    refl = mix(refl, refl2, min(depth * 0.7, 0.35));

    /* water depth color */
    vec3 waterDeep = mix(
      vec3(0.003, 0.012, 0.040),
      vec3(0.001, 0.004, 0.015),
      depth
    );

    /* fresnel: near horizon = strong reflection, deeper = darker */
    float fresnel = mix(0.92, 0.35, smoothstep(0.0, 0.85, depth));
    color = mix(waterDeep, refl, fresnel);

    /* occasional shimmer — very sparse, only near horizon */
    float shimmer = noise(ap * 25.0 + vec2(t * 0.5, t * 0.3));
    shimmer = pow(max(0.0, shimmer - 0.88) / 0.12, 3.0);
    shimmer *= (1.0 - smoothstep(0.0, 0.4, depth));
    color += vec3(0.35, 0.45, 0.65) * shimmer * 0.15;

    /* horizon brightness seam */
    float seam = smoothstep(0.0, 0.015, HORIZON - uv.y);
    color = mix(computeSky(vec2(uv.x, 0.01), t) * 0.7, color, seam);
  }

  /* atmospheric glow at horizon — soft, not neon */
  float horizGlow = exp(-pow((uv.y - HORIZON) * 28.0, 2.0)) * 0.12;
  color += vec3(0.015, 0.04, 0.10) * horizGlow;

  /* vignette — gentle, cinematic */
  vec2 vc = uv - 0.5;
  float vig = 1.0 - dot(vc, vc) * 1.4;
  vig = clamp(vig, 0.0, 1.0);
  vig = smoothstep(0.0, 1.0, vig);
  color *= vig;

  /* subtle film grain */
  float grain = (hash(uv * 1000.0 + fract(t * 0.1)) - 0.5) * 0.006;
  color += grain;

  gl_FragColor = vec4(max(color, 0.0), 1.0);
}
`

const MAX_RIPPLES = 8

const WaterScene = forwardRef(function WaterScene({ onReady }, ref) {
  const mountRef = useRef(null)
  const stateRef = useRef({
    renderer: null, scene: null, camera: null, material: null,
    ripples: [], mouse: { x: 0.5, y: 0.5 }, animId: null, clock: null
  })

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

    const dpr = Math.min(window.devicePixelRatio, 1.5)
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    renderer.setPixelRatio(dpr)
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    Object.assign(renderer.domElement.style, { position: 'absolute', inset: 0, width: '100%', height: '100%' })
    mount.appendChild(renderer.domElement)
    s.renderer = renderer

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    s.scene = scene; s.camera = camera
    s.clock = new THREE.Clock()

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

    const animate = () => {
      s.animId = requestAnimationFrame(animate)
      mat.uniforms.uTime.value = s.clock.getElapsedTime()
      mat.uniforms.uMouse.value.set(s.mouse.x, s.mouse.y)

      s.ripples = s.ripples.filter(r => r.age < 1.0)
      s.ripples.forEach(r => { r.age += 0.005 })

      mat.uniforms.uRippleCount.value = Math.min(s.ripples.length, MAX_RIPPLES)
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const r = s.ripples[i]
        mat.uniforms.uRipples.value[i].set(r ? r.x : 0, r ? r.y : 0, r ? r.age : 0)
      }
      renderer.render(scene, camera)
    }
    animate()

    const onResize = () => {
      renderer.setSize(mount.clientWidth, mount.clientHeight)
      mat.uniforms.uResolution.value.set(mount.clientWidth, mount.clientHeight)
    }
    window.addEventListener('resize', onResize)

    const getUV = (cx, cy) => {
      const r = mount.getBoundingClientRect()
      return { x: (cx - r.left) / r.width, y: (cy - r.top) / r.height }
    }
    const onMove  = e => { const p = getUV(e.clientX, e.clientY); s.mouse.x = p.x; s.mouse.y = 1.0 - p.y }
    const onClick = e => { const p = getUV(e.clientX, e.clientY); addRipple(p.x, 1.0 - p.y) }
    const onTM    = e => { const t = e.touches[0]; const p = getUV(t.clientX, t.clientY); s.mouse.x = p.x; s.mouse.y = 1.0 - p.y }
    const onTS    = e => { const t = e.touches[0]; const p = getUV(t.clientX, t.clientY); addRipple(p.x, 1.0 - p.y) }

    mount.addEventListener('mousemove', onMove)
    mount.addEventListener('mousedown', onClick)
    mount.addEventListener('touchmove', onTM, { passive: true })
    mount.addEventListener('touchstart', onTS, { passive: true })

    if (onReady) setTimeout(onReady, 60)

    return () => {
      cancelAnimationFrame(s.animId)
      window.removeEventListener('resize', onResize)
      mount.removeEventListener('mousemove', onMove)
      mount.removeEventListener('mousedown', onClick)
      mount.removeEventListener('touchmove', onTM)
      mount.removeEventListener('touchstart', onTS)
      renderer.dispose(); geo.dispose(); mat.dispose()
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement)
    }
  }, [onReady, addRipple])

  return (
    <div ref={mountRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      aria-hidden="true"
    />
  )
})

export default WaterScene
