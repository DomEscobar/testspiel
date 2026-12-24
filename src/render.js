// Renderer, geteilter Licht-Shader und Post-Processing
import * as THREE from 'three';
import { CELL, WALLH } from './world.js';

const blank = new THREE.DataTexture(new Uint8Array([90, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
export const U = { // von allen Weltmaterialien geteilt
  uLM: { value: blank }, uCells: { value: blank }, uSize: { value: 1 }, uFl: { value: new THREE.Vector3(1, 1, 1) }, uLamp: { value: new THREE.Color(1, .93, .72) }, uAmb: { value: new THREE.Color(.01, .01, .008) },
  uFog: { value: new THREE.Color(.1, .09, .05) }, uFogD: { value: .035 }, uDark: { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)] }, uTime: { value: 0 }, uAlarm: { value: 0 },
};
const GL = `
uniform sampler2D uLM,uCells;uniform float uSize,uFogD,uTime,uAlarm;uniform vec3 uFl,uLamp,uAmb,uFog;uniform vec4 uDark[2];
varying vec3 vW;varying vec3 vWN;
float lmL(vec2 p){vec3 s=texture2D(uLM,p/uSize).rgb;return dot(s*s,uFl)*2.2;}
float darkK(vec2 p){float k=1.;for(int i=0;i<2;i++)k*=1.-uDark[i].w*smoothstep(uDark[i].z,uDark[i].z*.25,distance(p,uDark[i].xy));return k;}
`;
const fl = v => { const n = Number(v); return Number.isInteger(n) ? n + '.' : String(n); };
export function patch(mat, o = {}) {
  mat.fog = false; const key = JSON.stringify(o); mat.customProgramCacheKey = () => 'dl' + key;
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); if (o.u) Object.assign(sh.uniforms, mat.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;').replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nvW=(modelMatrix*wp).xyz;vWN=inverseTransformDirection(normalize(transformedNormal),viewMatrix);}`);
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GL + (o.hue ? 'uniform vec3 uTint;' : '') + (o.gore ? 'uniform float uGore;' : ''));
    if (o.hue) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      {float y=smoothstep(.12,.34,min(diffuseColor.r,diffuseColor.g)-diffuseColor.b);float l=dot(diffuseColor.rgb,vec3(.4,.5,.1));diffuseColor.rgb=mix(diffuseColor.rgb,uTint*l*1.75,y);}`);
    if (o.gore) f = f.replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.42,.1,.08),uGore*smoothstep(.35,.6,fract(sin(floor(vW.y*3.))*.5)+diffuseColor.r*.5));`);
    if (o.wet) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      float pud=smoothstep(.52,.6,sin(vW.x*.7+sin(vW.z*.9)*1.3)*.25+sin(vW.z*.61+vW.x*.33)*.25+.42+diffuseColor.r*.1)*step(.9,vWN.y);roughnessFactor=mix(roughnessFactor,.04,pud);diffuseColor.rgb*=1.-pud*.6;`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,normalize(vNormal),pud));');
    if (o.water) f = f.replace('#include <normal_fragment_maps>', `
      {vec2 p=vW.xz;float t=uTime;vec2 g=vec2(0.);g+=vec2(cos(p.x*2.1+t*.9+sin(p.y*1.7)),cos(p.y*2.4-t*.8+sin(p.x*1.3)))*.035;g+=vec2(cos(p.x*6.3-t*1.7+p.y*3.),cos(p.y*7.1+t*1.5+p.x*2.))*.016;g+=vec2(cos(p.x*17.+t*3.1),cos(p.y*15.-t*2.7))*.006;vec3 wnn=normalize(vec3(g.x,1.,g.y));normal=normalize((viewMatrix*vec4(wnn,0.)).xyz);}`);
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {
        vec3 wn=inverseTransformDirection(normal,viewMatrix);vec3 gn=normalize(vWN);vec2 p=vW.xz+gn.xz*${fl(o.off ?? .3)};
        vec4 L=texture2D(uLM,p/uSize);float l=dot(L.rgb*L.rgb,uFl)*2.2;float e=.45;vec2 gr=vec2(lmL(p+vec2(e,0.))-lmL(p-vec2(e,0.)),lmL(p+vec2(0.,e))-lmL(p-vec2(0.,e)));
        vec3 ld=normalize(vec3(gr.x*2.2,.55*l+.04,gr.y*2.2));float dk=darkK(vW.xz);l*=dk;
        float dif=smoothstep(-1.05,1.,dot(wn,ld));dif=mix(.16,1.,dif*dif);
        float h=clamp(vW.y/${WALLH.toFixed(2)},0.,1.);float ao=${o.char ? `mix(.55,1.,smoothstep(0.,.5,h))` : `mix(1.,mix(.6,1.,smoothstep(0.,.16,h))*mix(.72,1.,smoothstep(1.,.86,h)),1.-abs(gn.y))*mix(1.,L.a,step(.5,abs(gn.y)))`};
        vec3 lc=mix(uLamp,vec3(1.,.07,.03)*1.5,uAlarm);vec3 E=lc*l*dif*ao+uAmb*(.6+.4*wn.y)*ao*mix(.25,1.,dk);
        reflectedLight.indirectDiffuse+=E*diffuseColor.rgb*(1.-metalnessFactor*.75);
        vec3 vd=normalize(cameraPosition-vW);float gl=1.-roughnessFactor;vec3 hv=normalize(ld+vd);float nh=max(dot(wn,hv),0.);
        reflectedLight.indirectSpecular+=lc*l*ao*pow(nh,mix(6.,90.,gl))*gl*${fl(o.spec ?? .35)}*mix(vec3(1.),diffuseColor.rgb*2.,metalnessFactor);
        ${o.refl ? `vec3 R=reflect(-vd,wn);float fr=.04+.96*pow(1.-max(dot(wn,vd),0.),5.);
        if(R.y>.02&&roughnessFactor<.6){float tt=(${WALLH.toFixed(2)}-vW.y)/R.y;vec2 q=vW.xz+R.xz*tt;vec2 c=floor(q/${CELL}.)+.5;vec2 dd=abs(q-c*${CELL}.);float bl=.02+roughnessFactor*tt*.5;
          vec4 cs=texture2D(uCells,c*${CELL}./uSize);float on=dot(cs.rgb,uFl);float m=smoothstep(.6+bl,.6-bl,dd.x)*smoothstep(.3+bl,.3-bl,dd.y)/(1.+bl*2.5);
          vec3 sky=lc*lmL(q)*.10*smoothstep(26.,6.,tt);reflectedLight.indirectSpecular+=(lc*m*on*5.*darkK(q)*smoothstep(30.,8.,tt)+sky)*fr*(1.-roughnessFactor)*${fl(o.refl)};}` : ''}
      }`);
    f = f.replace('#include <fog_fragment>', `{float d=distance(cameraPosition,vW);float k=1.-exp(-pow(d*uFogD,1.5));vec2 mp=mix(cameraPosition.xz,vW.xz,.6);vec3 fc=uFog*(.18+lmL(mp)*1.25*darkK(mp));fc=mix(fc,vec3(fc.r+fc.g,.0,.0)*.7,uAlarm);gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,k${o.add ? ');gl_FragColor.a*=1.-k*.8' : ')'};}`);
    sh.fragmentShader = f; mat.userData.sh = sh;
  };
  return mat;
}
// Leuchtstoffpanel
export const lampMat = () => new THREE.ShaderMaterial({ uniforms: U, vertexShader: `attribute vec4 aG;varying vec4 vG;varying vec3 vP;varying vec2 vU;void main(){vG=aG;vU=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `uniform float uTime,uAlarm,uFogD;uniform vec3 uFl,uLamp;uniform vec4 uDark[2];varying vec4 vG;varying vec3 vP;varying vec2 vU;void main(){float dk=1.;for(int i=0;i<2;i++)dk*=1.-uDark[i].w*smoothstep(uDark[i].z,uDark[i].z*.25,distance(vP.xz,uDark[i].xy));float on=dot(vG.rgb,uFl)*dk;
  float tube=.55+.45*(smoothstep(.16,.02,abs(vU.y-.27))+smoothstep(.16,.02,abs(vU.y-.73)));float ed=smoothstep(0.,.04,vU.x)*smoothstep(1.,.96,vU.x);vec3 c=mix(uLamp,vec3(1.,.06,.03),uAlarm)*on*5.6*tube*mix(.55,1.,ed)+vec3(.05,.05,.045);float d=distance(cameraPosition,vP);c*=mix(1.,.45,1.-exp(-pow(d*uFogD*.7,1.5)));gl_FragColor=vec4(c,1.);}` });

const FS = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class View {
  constructor(canvas, q) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.autoClear = false; r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.info.autoReset = false;
    this.q = q; this.scene = new THREE.Scene(); this.vm = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(74, 1, .06, 90); this.cam.rotation.order = 'YXZ'; this.vcam = new THREE.PerspectiveCamera(60, 1, .02, 6); this.cam.add(new THREE.Object3D()); this.scene.add(this.cam);
    r.shadowMap.enabled = q > 1; r.shadowMap.type = THREE.PCFShadowMap;
    this.fs = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.fs.frustumCulled = false; this.fsc = new THREE.Scene(); this.fsc.add(this.fs); this.oc = new THREE.Camera(); this.scale = 1; this.ft = 16; this.fc = 0;
    const T = THREE.HalfFloatType, mk = (s) => new THREE.WebGLRenderTarget(4, 4, { type: T, samples: s, depthBuffer: s >= 0 && s !== undefined, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.main = mk(q > 1 ? 4 : q ? 2 : 0); this.b1 = mk(); this.b2 = mk(); this.b3 = mk(); this.b4 = mk();
    const M = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.mDown = M(`varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(t,v+px*vec2(-1.,-1.)).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v+px*vec2(-1.,1.)).rgb+texture2D(t,v+px*vec2(1.,1.)).rgb;c*=.25;c=min(c,vec3(8.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th+.7,l);gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: .75 } });
    this.mBlur = M(`varying vec2 v;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,v).rgb*.227;c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316;c+=(texture2D(t,v+d*3.231).rgb+texture2D(t,v-d*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.fx = { t: { value: null }, b: { value: null }, b2: { value: null }, time: { value: 0 }, asp: { value: 1 }, hurt: { value: 0 }, gas: { value: 0 }, fear: { value: 0 }, fade: { value: 0 }, dead: { value: 0 }, exp: { value: 1.25 }, shock: { value: 0 } };
    this.mOut = M(`varying vec2 v;uniform sampler2D t,b,b2;uniform float time,asp,hurt,gas,fear,fade,dead,exp,shock;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 u=v,c=u-.5;float r=dot(c*vec2(min(asp,1.4),1.),c*vec2(min(asp,1.4),1.));
        float gl=step(.985-fear*.05,h(vec2(floor(u.y*46.),floor(time*13.))))*fear;u.x+=gl*(h(vec2(floor(time*20.),floor(u.y*46.)))-.5)*.045;
        u+=vec2(n(u*5.+time*.7)-.5,n(u*5.-time*.6)-.5)*gas*.028;u=(u-.5)*(1.-shock*.12*(1.-r*2.))+.5;
        float ca=(.0016+.007*fear+.012*hurt+.01*shock)*(r*3.+.1);vec2 d=c*ca;vec3 k=vec3(texture2D(t,u+d).r,texture2D(t,u).g,texture2D(t,u-d).b);
        vec3 bl=texture2D(b,u).rgb*.5+texture2D(b2,u).rgb*.62;k+=bl*.55;
        k=mix(k,vec3(.16,.24,.02)*(.35+n(u*3.+time*.25))+k*vec3(.75,1.05,.4),gas*.62*smoothstep(-.1,.5,r+.16+n(u*4.-time*.3)*.25));
        k*=exp;k=aces(k);float l=dot(k,vec3(.3,.59,.11));k=mix(k,vec3(l)*vec3(1.,.92,.85),dead*.85);
        k=mix(k,k*k*(3.-2.*k),.35);float vg=smoothstep(.95,.12,r*(1.15+fear*.8));k*=mix(.28,1.,vg);
        float ve=smoothstep(.12,.62,r+n(u*7.)*.12-(1.-hurt)*.38);k=mix(k,vec3(.24,.004,.0)*(.4+l),ve*min(1.,hurt*1.35));
        k=pow(max(k,0.),vec3(1./2.2));float gr=h(u*vec2(931.,717.)+fract(time)*61.)-.5;k+=gr*(.045+fear*.05)*(1.1-l);k*=1.-.035*sin(u.y*900.)*fear;
        gl_FragColor=vec4(k*(1.-fade),1.);}`, this.fx);
  }
  resize(w, h, dpr) { this.w = w; this.h = h; const p = this.pr = dpr * this.scale, W = Math.max(2, Math.round(w * p)), H = Math.max(2, Math.round(h * p)); this.r.setPixelRatio(1); this.r.setSize(Math.round(w * dpr), Math.round(h * dpr), false); this.main.setSize(W, H); const a = W >> 2, b = H >> 2; this.b1.setSize(a, b); this.b2.setSize(a, b); this.b3.setSize(a >> 1, b >> 1); this.b4.setSize(a >> 1, b >> 1); this.cam.aspect = this.vcam.aspect = w / h; const port = w < h; this.baseFov = port ? 84 : 72; this.vcam.fov = port ? 74 : 56; this.vcam.updateProjectionMatrix(); this.fx.asp.value = w / h; this.dpr = dpr; }
  pass(m, rt) { this.fs.material = m; this.r.setRenderTarget(rt); this.r.render(this.fsc, this.oc); }
  render(dt, time) {
    const r = this.r; r.info.reset(); r.setRenderTarget(this.main); r.setClearColor(0, 1); r.clear(); r.render(this.scene, this.cam); if (this.vm.visible) { r.clearDepth(); r.render(this.vm, this.vcam); }
    const a = this.b1, W = a.width, H = a.height; this.mDown.uniforms.t.value = this.main.texture; this.mDown.uniforms.px.value.set(1 / this.main.width, 1 / this.main.height); this.pass(this.mDown, this.b1);
    const bl = (s, tmp, w, h) => { this.mBlur.uniforms.t.value = s.texture; this.mBlur.uniforms.d.value.set(1 / w, 0); this.pass(this.mBlur, tmp); this.mBlur.uniforms.t.value = tmp.texture; this.mBlur.uniforms.d.value.set(0, 1 / h); this.pass(this.mBlur, s); };
    bl(this.b1, this.b2, W, H); this.mBlur.uniforms.t.value = this.b1.texture; this.mBlur.uniforms.d.value.set(1 / W, 1 / H); this.pass(this.mBlur, this.b3); bl(this.b3, this.b4, W >> 1, H >> 1); bl(this.b3, this.b4, W >> 2, H >> 2);
    this.fx.t.value = this.main.texture; this.fx.b.value = this.b1.texture; this.fx.b2.value = this.b3.texture; this.fx.time.value = time % 100; this.pass(this.mOut, null);
    // dynamische Aufloesung: haelt die Bildrate auf schwachen Handys
    this.ft += (Math.min(100, dt * 1000) - this.ft) * .05; if (++this.fc > 70 && this.auto !== false) { this.fc = 0; const o = this.scale; if (this.ft > 24) this.scale = Math.max(.5, this.scale - .12); else if (this.ft < 17.5) this.scale = Math.min(1, this.scale + .05); if (Math.abs(o - this.scale) > .01) this.resize(this.w, this.h, this.dpr); }
  }
}
