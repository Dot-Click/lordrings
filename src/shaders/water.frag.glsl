precision highp float;

uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uMouse;
uniform float uRippleStrength;
uniform vec3 uRipples[8];  // x,y = position, z = age (0-1)
uniform int uRippleCount;

varying vec2 vUv;

// ---- Noise helpers ----
vec3 mod289(vec3 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0/289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
  m = m*m; m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0*a0 + h*h);
  vec3 g;
  g.x  = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 p, float t) {
  float v = 0.0;
  float a = 0.5;
  vec2 shift = vec2(100.0);
  mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
  for (int i = 0; i < 5; i++) {
    v += a * snoise(p);
    p = rot * p * 2.0 + shift + vec2(t * 0.08, 0.0);
    a *= 0.5;
  }
  return v;
}

// ---- Star field ----
float star(vec2 uv, float threshold) {
  float b = snoise(uv * 80.0);
  return b > threshold ? pow((b - threshold) / (1.0 - threshold), 3.0) : 0.0;
}

// ---- Ripple from mouse/touch ----
float rippleAt(vec2 uv, vec2 center, float age) {
  float dist = length(uv - center);
  float wave = sin(dist * 60.0 - age * 12.0) * exp(-dist * 8.0) * exp(-age * 2.5);
  return wave * (1.0 - age);
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / uResolution.y;
  vec2 uvA = vec2(uv.x * aspect, uv.y);

  // Horizon: top half sky, bottom half water
  float horizonY = 0.5;
  float isWater = step(horizonY, uv.y);  // 1 below horizon

  // ---- Water displacement accumulation ----
  float waterDisp = 0.0;

  // Ambient wave noise
  float waveNoise = fbm(uvA * 2.5 + vec2(0.0, uTime * 0.04), uTime);
  waterDisp += waveNoise * 0.018;

  // Mouse ripple (soft persistent)
  vec2 mUv = vec2(uMouse.x * aspect, uMouse.y);
  float mouseDist = length(uvA - mUv);
  float mouseRipple = sin(mouseDist * 40.0 - uTime * 5.0) * exp(-mouseDist * 6.0) * 0.5;
  waterDisp += mouseRipple * 0.008 * uRippleStrength;

  // Click/tap ripples
  for (int i = 0; i < 8; i++) {
    if (i >= uRippleCount) break;
    vec2 rPos = vec2(uRipples[i].x * aspect, uRipples[i].y);
    float rAge = uRipples[i].z;
    waterDisp += rippleAt(uvA, rPos, rAge) * 0.022;
  }

  // ---- Build offset UV for reflection ----
  vec2 dispOffset = vec2(waterDisp, waterDisp * 0.6);
  vec2 reflUv = vec2(uv.x, 1.0 - uv.y);  // mirror vertically
  vec2 reflUvD = reflUv + dispOffset * isWater;

  // ---- Sky colors at various heights ----
  float skyY = 1.0 - reflUvD.y;
  skyY = clamp(skyY, 0.0, 1.0);

  // Deep space dark blue at top, misty horizon glow near center
  vec3 skyDeep   = vec3(0.002, 0.006, 0.025);
  vec3 skyMid    = vec3(0.004, 0.018, 0.060);
  vec3 skyHorizon= vec3(0.008, 0.040, 0.110);
  vec3 skyColor  = mix(skyDeep, mix(skyMid, skyHorizon, skyY * 2.0), skyY);

  // ---- Moon glow ----
  vec2 moonPos = vec2(0.38 * aspect, 0.18);
  float moonDist = length(vec2(reflUvD.x * aspect, reflUvD.y) - moonPos);
  float moonGlow = exp(-moonDist * moonDist * 14.0) * 0.18;
  float moonCore = smoothstep(0.025, 0.020, moonDist) * 0.7;
  skyColor += vec3(moonGlow * 0.5, moonGlow * 0.6, moonGlow * 0.8);
  skyColor += vec3(moonCore * 0.9, moonCore * 0.95, moonCore);

  // ---- Stars ----
  // Base stars using noise-based threshold
  float starBrightness = star(reflUvD, 0.92);
  // Twinkle via animated noise
  float twinkle = snoise(vec2(reflUvD * 120.0) + vec2(uTime * 0.4, uTime * 0.3));
  starBrightness *= 0.7 + 0.3 * twinkle;
  // Color variation: some stars are warm, some cool
  float starHue = snoise(reflUvD * 200.0);
  vec3 starColor = mix(vec3(0.9, 0.95, 1.0), vec3(1.0, 0.92, 0.8), starHue * 0.5 + 0.5);
  skyColor += starColor * starBrightness * 0.9;

  // ---- Mountain silhouette ----
  float mx = reflUvD.x;
  float mountainLine = 0.68
    + 0.08 * snoise(vec2(mx * 3.0 + 10.0, 0.0))
    + 0.04 * snoise(vec2(mx * 8.0 + 5.0, 0.0))
    + 0.02 * snoise(vec2(mx * 18.0, 0.0));
  mountainLine = clamp(mountainLine, 0.55, 0.85);
  float isMountain = smoothstep(0.008, 0.0, reflUvD.y - mountainLine);
  vec3 mountainColor = vec3(0.003, 0.008, 0.020);
  skyColor = mix(skyColor, mountainColor, isMountain);

  // ---- Water surface color ----
  // Water is a darkened distorted reflection + its own depth color
  vec3 waterDeepColor = vec3(0.002, 0.010, 0.035);
  float wDepth = smoothstep(horizonY, 1.0, uv.y);  // 0 at horizon, 1 at bottom
  vec3 waterReflection = skyColor * (0.5 + 0.3 * waveNoise);
  // Add specular shimmer on water
  float spec = max(0.0, snoise(uvA * 12.0 + vec2(uTime * 0.3, uTime * 0.2)));
  spec = pow(spec, 3.0) * 0.4;
  vec3 waterColor = mix(waterReflection, waterDeepColor, wDepth * 0.6);
  waterColor += vec3(spec * 0.2, spec * 0.25, spec * 0.3);

  // ---- Horizon mist ----
  float mistDist = abs(uv.y - horizonY);
  float mist = exp(-mistDist * mistDist * 200.0) * 0.5;
  vec3 mistColor = vec3(0.05, 0.12, 0.25);

  // ---- Compose ----
  vec3 color = isWater > 0.5 ? waterColor : skyColor;
  color = mix(color, mistColor, mist);

  // ---- Vignette ----
  vec2 vigUv = uv * 2.0 - 1.0;
  float vignette = 1.0 - dot(vigUv, vigUv) * 0.55;
  vignette = clamp(vignette, 0.0, 1.0);
  color *= vignette;

  // ---- Particles / fine glimmer ----
  float glimmer = snoise(uvA * 180.0 + vec2(uTime * 0.7, uTime * 0.5));
  glimmer = max(0.0, glimmer - 0.88) / 0.12;
  glimmer = pow(glimmer, 2.0);
  color += vec3(0.6, 0.7, 0.9) * glimmer * 0.4 * isWater;

  // Subtle film grain
  float grain = snoise(uvA * 500.0 + vec2(uTime * 3.1)) * 0.012;
  color += grain;

  gl_FragColor = vec4(clamp(color, 0.0, 1.0), 1.0);
}
