/**
 * WaterScene.jsx
 * Full-screen Three.js water shader scene.
 * Handles mouse/touch ripples, interactive water distortion.
 */

import { useEffect, useRef, useCallback, forwardRef, useImperativeHandle } from 'react'
import * as THREE from 'three'

// Inline shader strings to avoid vite-plugin-glsl dependency issues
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
uniform vec2 uResolution;
uniform vec2 uMouse;
uniform float uRippleStrength;
uniform vec3 uRipples[8];
uniform int uRippleCount;

varying vec2 vUv;

vec3 mod289v3(vec3 x){ return x - floor(x*(1./289.))*289.; }
vec2 mod289v2(vec2 x){ return x - floor(x*(1./289.))*289.; }
vec3 permute3(vec3 x){ return mod289v3(((x*34.)+1.)*x); }

float snoise(vec2 v){
  const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
  vec2 i=floor(v+dot(v,C.yy));
  vec2 x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.,0.):vec2(0.,1.);
  vec4 x12=x0.xyxy+C.xxzz;
  x12.xy-=i1;
  i=mod289v2(i);
  vec3 p=permute3(permute3(i.y+vec3(0.,i1.y,1.))+i.x+vec3(0.,i1.x,1.));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.);
  m=m*m; m=m*m;
  vec3 x=2.*fract(p*C.www)-1.;
  vec3 h=abs(x)-.5;
  vec3 ox=floor(x+.5);
  vec3 a0=x-ox;
  m*=1.79284291400159-.85373472095314*(a0*a0+h*h);
  vec3 g;
  g.x=a0.x*x0.x+h.x*x0.y;
  g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.*dot(m,g);
}

float fbm(vec2 p,float t){
  float v=0.; float a=.5;
  mat2 rot=mat2(cos(.5),sin(.5),-sin(.5),cos(.5));
  for(int i=0;i<5;i++){
    v+=a*snoise(p);
    p=rot*p*2.+vec2(100.)+vec2(t*.08,0.);
    a*=.5;
  }
  return v;
}

float starField(vec2 uv){
  float b=snoise(uv*90.);
  float t=.0; float threshold=.91;
  if(b>threshold) t=pow((b-threshold)/(1.-threshold),3.);
  return t;
}

float rippleAt(vec2 uv,vec2 center,float age){
  float dist=length(uv-center);
  float wave=sin(dist*55.-age*11.)*exp(-dist*7.)*exp(-age*2.2);
  return wave*(1.-age);
}

void main(){
  vec2 uv=vUv;
  float aspect=uResolution.x/uResolution.y;
  vec2 uvA=vec2(uv.x*aspect,uv.y);

  float horizonY=.50;
  float isWater=step(horizonY,uv.y);

  // --- Water displacement ---
  float wDisp=0.;
  float waveNoise=fbm(uvA*2.5+vec2(0.,uTime*.04),uTime);
  wDisp+=waveNoise*.018;

  vec2 mUv=vec2(uMouse.x*aspect,uMouse.y);
  float mDist=length(uvA-mUv);
  float mRipple=sin(mDist*38.-uTime*5.)*exp(-mDist*5.)*.5;
  wDisp+=mRipple*.008*uRippleStrength;

  for(int i=0;i<8;i++){
    if(i>=uRippleCount) break;
    vec2 rPos=vec2(uRipples[i].x*aspect,uRipples[i].y);
    wDisp+=rippleAt(uvA,rPos,uRipples[i].z)*.024;
  }

  vec2 dispOff=vec2(wDisp,wDisp*.6);
  vec2 reflUv=vec2(uv.x,1.-uv.y)+dispOff*isWater;
  reflUv=clamp(reflUv,0.,1.);

  // --- Sky color ---
  float skyY=1.-reflUv.y;
  skyY=clamp(skyY,0.,1.);
  vec3 skyDeep=vec3(.002,.006,.025);
  vec3 skyMid=vec3(.004,.018,.060);
  vec3 skyHorizon=vec3(.008,.042,.115);
  vec3 skyColor=mix(skyDeep,mix(skyMid,skyHorizon,skyY*2.),skyY);

  // Moon
  vec2 moonCenter=vec2(.38*aspect,.18);
  float mD=length(vec2(reflUv.x*aspect,reflUv.y)-moonCenter);
  float moonGlow=exp(-mD*mD*12.)*.20;
  float moonCore=smoothstep(.028,.018,mD)*.75;
  skyColor+=vec3(moonGlow*.5,moonGlow*.6,moonGlow*.85);
  skyColor+=vec3(moonCore*.85,moonCore*.9,moonCore);

  // Stars
  float twinkle=snoise(vec2(reflUv*120.)+vec2(uTime*.35,uTime*.28));
  float starB=starField(reflUv)*(0.7+0.3*twinkle);
  float starHue=snoise(reflUv*200.);
  vec3 starCol=mix(vec3(.9,.95,1.),vec3(1.,.92,.8),starHue*.5+.5);
  skyColor+=starCol*starB*.95;

  // Mountain silhouette
  float mx=reflUv.x;
  float mLine=.68
    +.09*snoise(vec2(mx*3.+10.,0.))
    +.04*snoise(vec2(mx*8.+5.,0.))
    +.02*snoise(vec2(mx*20.,0.));
  mLine=clamp(mLine,.55,.86);
  float isMtn=smoothstep(.009,.0,reflUv.y-mLine);
  skyColor=mix(skyColor,vec3(.003,.008,.02),isMtn);

  // --- Water color ---
  vec3 wDeep=vec3(.002,.010,.035);
  float wDepth=smoothstep(horizonY,1.,uv.y);
  vec3 wRefl=skyColor*(.50+.30*waveNoise);
  float spec=pow(max(0.,snoise(uvA*12.+vec2(uTime*.3,uTime*.22))),3.)*.45;
  vec3 wColor=mix(wRefl,wDeep,wDepth*.65);
  wColor+=vec3(spec*.2,spec*.25,spec*.3);

  // Horizon mist
  float mistD=abs(uv.y-horizonY);
  float mist=exp(-mistD*mistD*180.)*.55;
  vec3 mistCol=vec3(.04,.12,.26);

  vec3 color=isWater>.5?wColor:skyColor;
  color=mix(color,mistCol,mist);

  // Vignette
  vec2 vUV=uv*2.-1.;
  float vig=1.-dot(vUV,vUV)*.58;
  color*=clamp(vig,0.,1.);

  // Water glimmer particles
  float glim=snoise(uvA*200.+vec2(uTime*.7,uTime*.5));
  glim=max(0.,glim-.87)/.13;
  glim=pow(glim,2.);
  color+=vec3(.55,.68,.9)*glim*.45*isWater;

  // Film grain
  color+=snoise(uvA*600.+vec2(uTime*3.1))*.010;

  gl_FragColor=vec4(clamp(color,0.,1.),1.);
}
`

const MAX_RIPPLES = 8

const WaterScene = forwardRef(function WaterScene({ onReady }, ref) {
  const mountRef = useRef(null)
  const stateRef = useRef({
    renderer: null,
    scene: null,
    camera: null,
    material: null,
    ripples: [],     // { x, y, age }
    mouse: { x: 0.5, y: 0.5 },
    rippleStrength: 0,
    animId: null,
    clock: null
  })

  const addRipple = useCallback((x, y) => {
    const s = stateRef.current
    // x,y are normalized 0-1 screen coords
    if (s.ripples.length >= MAX_RIPPLES) s.ripples.shift()
    s.ripples.push({ x, y, age: 0 })
  }, [])

  useImperativeHandle(ref, () => ({ addRipple }), [addRipple])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    const s = stateRef.current

    // Renderer
    const dpr = Math.min(window.devicePixelRatio, 2)
    const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
    renderer.setPixelRatio(dpr)
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    renderer.domElement.style.position = 'absolute'
    renderer.domElement.style.inset = '0'
    renderer.domElement.style.width = '100%'
    renderer.domElement.style.height = '100%'
    mount.appendChild(renderer.domElement)
    s.renderer = renderer

    // Scene / Camera
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    s.scene = scene
    s.camera = camera
    s.clock = new THREE.Clock()

    // Fullscreen quad
    const geo = new THREE.PlaneGeometry(2, 2)
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(mount.clientWidth, mount.clientHeight) },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uRippleStrength: { value: 1.0 },
        uRipples: { value: Array(MAX_RIPPLES).fill(null).map(() => new THREE.Vector3()) },
        uRippleCount: { value: 0 }
      }
    })
    s.material = mat
    scene.add(new THREE.Mesh(geo, mat))

    // Animate
    const animate = () => {
      s.animId = requestAnimationFrame(animate)
      const t = s.clock.getElapsedTime()
      mat.uniforms.uTime.value = t
      mat.uniforms.uMouse.value.set(s.mouse.x, s.mouse.y)

      // Age ripples
      s.ripples = s.ripples.filter(r => r.age < 1)
      s.ripples.forEach(r => { r.age += 0.007 })

      // Update uniform arrays
      mat.uniforms.uRippleCount.value = Math.min(s.ripples.length, MAX_RIPPLES)
      for (let i = 0; i < MAX_RIPPLES; i++) {
        const r = s.ripples[i]
        if (r) {
          mat.uniforms.uRipples.value[i].set(r.x, r.y, r.age)
        }
      }

      renderer.render(scene, camera)
    }
    animate()

    // Resize
    const onResize = () => {
      const w = mount.clientWidth, h = mount.clientHeight
      renderer.setSize(w, h)
      mat.uniforms.uResolution.value.set(w, h)
    }
    window.addEventListener('resize', onResize)

    // Mouse
    const onMouseMove = (e) => {
      const rect = mount.getBoundingClientRect()
      s.mouse.x = (e.clientX - rect.left) / rect.width
      s.mouse.y = 1 - (e.clientY - rect.top) / rect.height
    }
    const onMouseDown = (e) => {
      const rect = mount.getBoundingClientRect()
      addRipple(
        (e.clientX - rect.left) / rect.width,
        1 - (e.clientY - rect.top) / rect.height
      )
    }
    const onTouchMove = (e) => {
      const rect = mount.getBoundingClientRect()
      const t = e.touches[0]
      s.mouse.x = (t.clientX - rect.left) / rect.width
      s.mouse.y = 1 - (t.clientY - rect.top) / rect.height
    }
    const onTouchStart = (e) => {
      const rect = mount.getBoundingClientRect()
      const t = e.touches[0]
      addRipple(
        (t.clientX - rect.left) / rect.width,
        1 - (t.clientY - rect.top) / rect.height
      )
    }

    mount.addEventListener('mousemove', onMouseMove)
    mount.addEventListener('mousedown', onMouseDown)
    mount.addEventListener('touchmove', onTouchMove, { passive: true })
    mount.addEventListener('touchstart', onTouchStart, { passive: true })

    if (onReady) setTimeout(onReady, 100)

    return () => {
      cancelAnimationFrame(s.animId)
      window.removeEventListener('resize', onResize)
      mount.removeEventListener('mousemove', onMouseMove)
      mount.removeEventListener('mousedown', onMouseDown)
      mount.removeEventListener('touchmove', onTouchMove)
      mount.removeEventListener('touchstart', onTouchStart)
      renderer.dispose()
      geo.dispose()
      mat.dispose()
      if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement)
    }
  }, [onReady])

  return (
    <div
      ref={mountRef}
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      aria-hidden="true"
    />
  )
})

export default WaterScene
