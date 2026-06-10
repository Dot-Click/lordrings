/**
 * WaterScene.jsx
 *
 * Target: animated version of the starry lake reference image.
 * - Milky Way galaxy arc is the hero element of the sky
 * - Mountain silhouettes frame left and right
 * - Water is a near-perfect mirror of the sky above
 * - Lake occupies the bottom ~55% of the screen
 * - Waves are barely there — a still, calm night
 * - Galaxy arc reflects in the water creating a column of light
 *
 * Color palette: deep midnight blue, teal/cyan galaxy, dark mountain silhouettes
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

/* ════════════════════════════
   UTILITIES
════════════════════════════ */

float hash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 17.5);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i),           hash(i + vec2(1,0)), u.x),
    mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0, a = 0.55;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p  = rot * p * 2.0 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

/* ════════════════════════════
   STARS
   Grid-based so each star is a real point, not noise.
════════════════════════════ */
float starField(vec2 uv, float scale, float t) {
  vec2 cell = floor(uv * scale);
  vec2 f    = fract(uv * scale);
  float acc = 0.0;
  for (int gy = -1; gy <= 1; gy++) {
    for (int gx = -1; gx <= 1; gx++) {
      vec2 n = vec2(float(gx), float(gy));
      vec2 c = cell + n;
      float rnd  = hash(c);
      vec2  pos  = vec2(hash(c + 0.3), hash(c + 0.7));
      float b    = pow(rnd, 5.5);
      float twk  = 0.78 + 0.22 * sin(t * (0.7 + rnd * 2.2) + rnd * 6.28);
      b *= twk;
      float sz   = mix(0.012, 0.075, b);
      float d    = length(f - pos - n);
      acc += smoothstep(sz, sz * 0.05, d) * b;
    }
  }
  return acc;
}

/* ════════════════════════════
   MILKY WAY / GALAXY
   This is the hero visual. A bright, structured arch.
   It must be immediately readable as a galaxy arc.
════════════════════════════ */
vec3 milkyWay(vec2 skyUV, float t) {
  /* Arch: peaks at (0.38, 0.80) in sky UV, falls off to edges.
     Formula: archY = peakY - curvature * (x - peakX)^2 */
  float peakX = 0.38;
  float peakY = 0.80;
  float curve = 0.90;
  float archY = peakY - curve * (skyUV.x - peakX) * (skyUV.x - peakX);

  float distY  = skyUV.y - archY;
  float halfW  = 0.20;          /* half-width of galaxy band */
  float band   = exp(-distY * distY / (halfW * halfW));

  /* FBM cloud structure — the "milky" part */
  vec2 tc1 = skyUV * vec2(3.5, 2.5) + vec2(t * 0.004, 0.0);
  float dens1 = fbm(tc1);
  dens1 = smoothstep(0.20, 0.70, dens1);

  vec2 tc2 = skyUV * vec2(6.0, 4.5) + vec2(3.0, t * 0.007);
  float dens2 = fbm(tc2);
  dens2 = smoothstep(0.30, 0.75, dens2);

  /* Bright core along the arch center line */
  float coreDist = abs(distY);
  float core  = exp(-coreDist * coreDist / (0.025 * 0.025));
  float glow  = exp(-coreDist * coreDist / (0.075 * 0.075)) * 0.55;
  float halo  = exp(-coreDist * coreDist / (0.18  * 0.18))  * 0.20;

  /* Colors — deep blue outer, cyan mid, blue-white core */
  vec3 outerCol = vec3(0.025, 0.12, 0.42);
  vec3 midCol   = vec3(0.08,  0.30, 0.72);
  vec3 innerCol = vec3(0.20,  0.58, 0.95);
  vec3 coreCol  = vec3(0.60,  0.82, 1.00);

  float nebulaMix = band * (dens1 * 0.7 + dens2 * 0.5);
  vec3  nebulaColor = mix(outerCol, mix(midCol, innerCol, dens1), nebulaMix);
  nebulaColor += coreCol * (core + glow + halo);

  /* Fade galaxy near the very bottom of sky (horizon) */
  float horizFade = smoothstep(0.0, 0.25, skyUV.y);

  float totalBright = max(nebulaMix * 0.9, core + glow * 0.6);
  return nebulaColor * totalBright * horizFade;
}

/* ════════════════════════════
   MOUNTAIN SILHOUETTES
   Left range, right range, jagged treeline at base.
   Matches reference: mountains frame both sides, open center.
════════════════════════════ */
float mountainHeight(float x) {
  /* Left range — large mountain mass on left third */
  float lMask = smoothstep(0.36, 0.0, x);
  float lH = lMask * (
      0.32 + 0.16 * noise(vec2(x * 3.2,        0.5))
           + 0.07 * noise(vec2(x * 8.5 + 1.0,  0.5))
  );

  /* Right range — slightly lower, right third */
  float rMask = smoothstep(0.64, 1.0, x);
  float rH = rMask * (
      0.28 + 0.14 * noise(vec2(x * 3.2 + 8.0,  0.5))
           + 0.06 * noise(vec2(x * 8.5 + 13.0, 0.5))
  );

  /* Treeline jaggedness at the foot of both ranges */
  float trees = (lMask + rMask) * (
      0.045 * noise(vec2(x * 32.0, 0.8))
    + 0.025 * noise(vec2(x * 68.0, 0.8))
  );

  return max(lH, rH) + trees;
}

/* ════════════════════════════
   SKY FUNCTION
   Called for sky pixels AND for reflection sampling.
════════════════════════════ */
vec3 computeSky(vec2 skyUV, float t) {
  skyUV = clamp(skyUV, 0.0, 1.0);

  /* Sky gradient: near-black at top, deep blue near horizon */
  float y = skyUV.y;
  vec3 topCol   = vec3(0.000, 0.003, 0.015);
  vec3 midCol   = vec3(0.002, 0.009, 0.038);
  vec3 horizCol = vec3(0.005, 0.020, 0.070);
  float gT = pow(1.0 - y, 0.65);
  vec3 sky = mix(topCol, mix(midCol, horizCol, gT), gT);

  /* Galaxy — the hero */
  sky += milkyWay(skyUV, t);

  /* Stars — two density layers */
  float s1 = starField(skyUV,               58.0, t);
  float s2 = starField(skyUV * 1.15 + 0.1,  24.0, t);
  sky += vec3(0.78, 0.87, 1.00) * s1 * 0.28;
  sky += vec3(1.00, 0.93, 0.82) * s2 * 0.52;

  /* Soft atmospheric brightness along the base of the sky */
  sky += vec3(0.008, 0.030, 0.090) * exp(-y * y * 5.0) * 0.5;

  return sky;
}

/* ════════════════════════════
   WAVES — very gentle, calm lake
════════════════════════════ */
vec2 waveDisp(vec2 p, float t, float depth) {
  vec2 d = vec2(0.0);

  /* Slow swell */
  d.x += sin(p.x * 1.6 + t * 0.12) * cos(p.y * 0.9 + t * 0.08) * 0.0045;
  d.y += cos(p.x * 1.4 + t * 0.10) * sin(p.y * 1.1 + t * 0.07) * 0.0035;

  /* Surface texture */
  d.x += sin(p.x * 4.5 + t * 0.22 + p.y * 1.1) * 0.0018;
  d.y += cos(p.x * 4.0 - t * 0.18 + p.y * 0.9) * 0.0014;

  /* Fine micro-ripples */
  d.x += sin(p.x * 11.0 + t * 0.45 + p.y * 2.2) * 0.0007;
  d.y += cos(p.x * 10.0 - t * 0.38 + p.y * 1.8) * 0.0005;

  d *= (0.45 + depth * 0.65);
  return d;
}

/* ════════════════════════════
   CLICK RIPPLE
   Single clean expanding ring
════════════════════════════ */
vec2 rippleDisp(vec2 p, vec2 center, float age) {
  vec2 toP = p - center;
  float dist = length(toP);
  if (dist < 0.001) return vec2(0.0);
  vec2 dir = toP / dist;

  float radius   = age * 0.28;
  float env      = exp(-age * 1.8) * exp(-dist * 3.8);
  float ringWave = cos((dist - radius) * 36.0)
                 * exp(-pow(dist - radius, 2.0) * 90.0);

  /* secondary smaller ring */
  float radius2  = age * 0.18;
  float ring2    = cos((dist - radius2) * 40.0)
                 * exp(-pow(dist - radius2, 2.0) * 120.0) * 0.4;

  return dir * (ringWave + ring2) * env * 0.014;
}

/* ════════════════════════════
   MAIN
════════════════════════════ */
void main() {
  vec2  uv     = vUv;           /* (0,0)=bottom-left  (1,1)=top-right */
  float t      = uTime;
  float aspect = uResolution.x / uResolution.y;

  /* Horizon: sky = top 45%   water = bottom 55%
     In vUv: y > 0.55 = sky,  y < 0.55 = water      */
  const float HORIZON    = 0.55;
  const float SKY_HEIGHT = 1.0 - HORIZON;   /* 0.45 */

  bool  isWater = uv.y < HORIZON;
  float depth   = isWater ? (HORIZON - uv.y) / HORIZON : 0.0;

  vec3 color;

  /* ─────────── SKY ─────────── */
  if (!isWater) {

    vec2 skyUV = vec2(uv.x, (uv.y - HORIZON) / SKY_HEIGHT);
    color = computeSky(skyUV, t);

    /* Mountain silhouette */
    float mH  = mountainHeight(uv.x);
    float mT  = smoothstep(mH + 0.006, mH, skyUV.y);
    color = mix(color, vec3(0.001, 0.003, 0.010), mT);

  /* ─────────── WATER ─────────── */
  } else {

    vec2 ap = vec2(uv.x * aspect, uv.y);

    /* Ambient wave displacement */
    vec2 wd = waveDisp(ap, t, depth);

    /* Mouse — very soft following distortion */
    vec2 mAP   = vec2(uMouse.x * aspect, uMouse.y);
    float mD   = length(ap - mAP);
    vec2  mDir = mD > 0.001 ? (ap - mAP) / mD : vec2(0.0);
    float mW   = sin(mD * 14.0 - t * 2.0) * exp(-mD * 5.5) * 0.22;
    wd += mDir * mW * 0.0018;

    /* Click ripples */
    for (int i = 0; i < 8; i++) {
      if (i >= uRippleCount) break;
      vec2 rC = vec2(uRipples[i].x * aspect, uRipples[i].y);
      wd += rippleDisp(ap, rC, uRipples[i].z);
    }

    /* Mirror UV: pixel at y reflects sky at (2*HORIZON - y) */
    float mirrorY = 2.0 * HORIZON - uv.y;
    vec2 reflUV = vec2(
      clamp(uv.x + wd.x, 0.001, 0.999),
      clamp((mirrorY + wd.y - HORIZON) / SKY_HEIGHT, 0.001, 0.999)
    );

    /* Sample reflected sky */
    vec3 refl = computeSky(reflUV, t);

    /* Reflected mountain silhouette */
    float rMH = mountainHeight(uv.x + wd.x * 0.5);
    float rMT = smoothstep(rMH + 0.006, rMH, reflUV.y);
    refl = mix(refl, vec3(0.001, 0.003, 0.010), rMT);

    /* Depth blur — deeper water slightly softens the reflection */
    float blurAmt = depth * 0.0055;
    float bn      = noise(ap * 7.0 + vec2(t * 0.12, t * 0.09)) * 2.0 - 1.0;
    vec2  blurOff = vec2(bn * blurAmt, bn * blurAmt * 0.28);
    vec3  refl2   = computeSky(clamp(reflUV + blurOff, 0.001, 0.999), t);
    refl = mix(refl, refl2, min(depth * 0.55, 0.22));

    /* Water base — darkened deep blue */
    vec3 waterBase = mix(
      vec3(0.003, 0.013, 0.048),
      vec3(0.001, 0.004, 0.016),
      depth
    );

    /* Fresnel: near-perfect mirror at surface, fades at depth */
    float fresnel = mix(0.95, 0.28, smoothstep(0.0, 0.85, depth));
    color = mix(waterBase, refl, fresnel);

    /* Occasional shimmer — star-light glinting on micro-ripples */
    float sH = noise(ap * 22.0 + vec2(t * 0.30, t * 0.20));
    float shimmer = pow(max(0.0, sH - 0.91) / 0.09, 2.5);
    shimmer *= (1.0 - smoothstep(0.0, 0.30, depth));
    color += vec3(0.28, 0.45, 0.75) * shimmer * 0.10;

    /* Horizon seam — seamless connection with sky base */
    float seam = smoothstep(0.0, 0.014, HORIZON - uv.y);
    vec3 seamSky = computeSky(vec2(uv.x, 0.005), t);
    color = mix(seamSky * 0.60, color, seam);
  }

  /* ─────────── SHARED ─────────── */

  /* Soft atmospheric haze at the horizon — a barely-there mist */
  float horizHaze = exp(-pow((uv.y - HORIZON) * 28.0, 2.0)) * 0.09;
  color += vec3(0.012, 0.045, 0.14) * horizHaze;

  /* Cinematic vignette — dark edges, bright center corridor */
  vec2  vc   = uv * 2.0 - 1.0;
  float vigX = 1.0 - vc.x * vc.x * 0.60;
  float vigY = 1.0 - vc.y * vc.y * 0.50;
  float vig  = clamp(vigX * vigY, 0.0, 1.0);
  vig = vig * vig;
  color *= vig;

  /* Minimal film grain */
  float grain = (hash(uv * 900.0 + fract(t * 0.09)) - 0.5) * 0.005;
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

    /* cap pixel ratio for performance on mobile */
    const dpr = Math.min(window.devicePixelRatio, 1.5)

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance'
    })
    renderer.setPixelRatio(dpr)
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    Object.assign(renderer.domElement.style, {
      position: 'absolute', inset: 0, width: '100%', height: '100%'
    })
    mount.appendChild(renderer.domElement)
    s.renderer = renderer

    const scene  = new THREE.Scene()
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
      mat.uniforms.uTime.value     = s.clock.getElapsedTime()
      mat.uniforms.uMouse.value.set(s.mouse.x, s.mouse.y)

      s.ripples = s.ripples.filter(r => r.age < 1.0)
      s.ripples.forEach(r => { r.age += 0.0045 })   /* ~3.7s lifetime */

      mat.uniforms.uRippleCount.value = Math.min(s.ripples.length, MAX_RIPPLES)
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const r = s.ripples[i]
        mat.uniforms.uRipples.value[i].set(
          r ? r.x : 0,
          r ? r.y : 0,
          r ? r.age : 0
        )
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
      return {
        x: (cx - r.left) / r.width,
        y: 1.0 - (cy - r.top) / r.height
      }
    }
    const onMove   = e => { const p = getUV(e.clientX, e.clientY); s.mouse.x = p.x; s.mouse.y = p.y }
    const onClick  = e => { const p = getUV(e.clientX, e.clientY); addRipple(p.x, p.y) }
    const onTMove  = e => { const t0 = e.touches[0]; const p = getUV(t0.clientX, t0.clientY); s.mouse.x = p.x; s.mouse.y = p.y }
    const onTStart = e => { const t0 = e.touches[0]; const p = getUV(t0.clientX, t0.clientY); addRipple(p.x, p.y) }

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
    <div
      ref={mountRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      aria-hidden="true"
    />
  )
})

export default WaterScene
