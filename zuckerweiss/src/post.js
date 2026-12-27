// Bildaufbau: HDR-Szene -> Kontaktschatten -> Bloom -> AgX, Koerner, Krankheit, Schaerfentiefe
import * as THREE from 'three';
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', mk = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...o }), px = () => ({ value: new THREE.Vector2() });
export class Post {
  constructor(r, Q) {
    this.r = r; this.Q = Q; this.s = new THREE.Scene(); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s.add(this.q);
    this.down = mk('uniform sampler2D t;uniform vec2 px;uniform float th;varying vec2 v;vec3 g(vec2 o){vec3 c=texture2D(t,v+o*px).rgb;float m=max(c.r,max(c.g,c.b));if(!(m<6e4))return vec3(0.);return c*(9./max(9.,m));}void main(){vec3 c=g(vec2(0))*.25+(g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1)))*.125+(g(vec2(-2,0))+g(vec2(2,0))+g(vec2(0,-2))+g(vec2(0,2)))*.0625;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th*.5,th*3.,l);}gl_FragColor=vec4(c,1.);}', { t: { value: null }, px: px(), th: { value: 0 } });
    this.up = mk('uniform sampler2D t;uniform vec2 px;varying vec2 v;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,v+vec2(x,y)*px).rgb*w;}gl_FragColor=vec4(c/16.*.85,1.);}', { t: { value: null }, px: px() }, { blending: THREE.AdditiveBlending, transparent: true });
    this.ao = mk(`uniform sampler2D d;uniform vec2 px;uniform mat4 ip;varying vec2 v;vec3 P(vec2 u){float z=texture2D(d,u).r;vec4 p=ip*vec4(vec3(u,z)*2.-1.,1.);return p.xyz/p.w;}
void main(){vec3 p=P(v);vec3 a1=P(v+vec2(px.x,0.))-p,a2=p-P(v-vec2(px.x,0.)),b1=P(v+vec2(0.,px.y))-p,b2=p-P(v-vec2(0.,px.y));vec3 n=normalize(cross(abs(a1.z)<abs(a2.z)?a1:a2,abs(b1.z)<abs(b2.z)?b1:b2));float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,an=a+float(i)*2.4;float rr=.16;vec2 s=vec2(cos(an),sin(an))*sqrt(f)*rr/max(.3,-p.z)*vec2(px.x/px.y,1.)*.75;vec3 q=P(v+s)-p;float l=length(q);o+=max(0.,dot(q/max(l,.0005),n)-.10)*smoothstep(rr*1.8,0.,l);}gl_FragColor=vec4(vec3(clamp(1.-o/12.*2.,0.,1.)),1.);}`, { d: { value: null }, px: px(), ip: { value: new THREE.Matrix4() } });
    this.comp = mk(`uniform sampler2D t,b,a,d;uniform vec2 px;uniform float uT,krank,fade,gray,aoK,dof,foc,bel,flash,erinn;uniform vec3 ton;uniform mat4 ip;varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 agx(vec3 c){c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*c;c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x=c*c,y=x*x;c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;
float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),pow(max(c,0.),vec3(1.12)),1.16);c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;return clamp(c,0.,1.);}
vec3 S(vec2 u){return min(texture2D(t,u).rgb,vec3(40.));}
void main(){vec2 u=v;float K=krank;u+=K*vec2(sin(v.y*7.+uT*1.7),cos(v.x*6.+uT*1.3))*.006;vec2 q=u-.5;vec3 c;
if(dof>.01){float z=texture2D(d,u).r;vec4 p=ip*vec4(vec3(u,z)*2.-1.,1.);float e=-p.z/p.w,k=clamp((e-foc)/foc-.25,0.,1.)*dof;c=vec3(0.);float w=0.;for(int i=0;i<22;i++){float f=float(i),r=sqrt((f+.5)/22.)*k*15.;vec2 o=vec2(cos(f*2.4),sin(f*2.4))*r*px;c+=S(u+o);w+=1.;}c/=w;}
else{float ca=.0009+K*.004;c=vec3(S(.5+q*(1.+ca)).r,S(u).g,S(.5+q*(1.-ca)).b);if(K>.02){vec2 o=vec2(.012,.004)*K*(1.+.5*sin(uT*.9));c=mix(c,(S(u+o)+S(u-o))*.5,.55*min(1.,K*1.5));}}
#ifdef AO
float o=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)o+=texture2D(a,u+vec2(x,y)*px*2.).r;c*=mix(1.,o/9.,aoK*(1.-dof));
#endif
c+=texture2D(b,u).rgb*.34;c*=bel*ton;c=agx(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(c,vec3(l),gray);float vg=dot(v-.5,v-.5);
c=mix(c,vec3(l)*vec3(1.06,1.02,.94)*1.12+.03,erinn);c=mix(c,vec3(.93,.91,.86),erinn*smoothstep(.10,.42,vg));
c*=1.-vg*(.62+K*.9*(1.+.25*sin(uT*4.6)))*(1.-erinn);c+=(h(v*917.+fract(uT))-.5)*(.022+.03*(1.-l)*.5);c=mix(c,vec3(1.),flash);c*=fade;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, b: { value: null }, a: { value: null }, d: { value: null }, px: px(), uT: { value: 0 }, krank: { value: 0 }, fade: { value: 0 }, gray: { value: 0 }, aoK: { value: .85 }, dof: { value: 0 }, foc: { value: .5 }, bel: { value: 3 }, flash: { value: 0 }, erinn: { value: 0 }, ton: { value: new THREE.Vector3(1, 1, 1) }, ip: { value: new THREE.Matrix4() } });
    if (Q.ao) this.comp.defines = { AO: 1 }; this.u = this.comp.uniforms;
  }
  size(w, h) {
    this.dispose(); const P = this.r.getPixelRatio(), W = Math.max(2, w * P | 0), H = Math.max(2, h * P | 0), o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.W = W; this.H = H; this.main = new THREE.WebGLRenderTarget(W, H, { ...o, samples: this.Q.msaa, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); this.m = []; let a = W, b = H;
    for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.m.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); } if (this.Q.ao) this.aoT = new THREE.WebGLRenderTarget(W >> 1, H >> 1, { ...o, type: THREE.UnsignedByteType, depthBuffer: false });
  }
  dispose() { this.main?.depthTexture?.dispose(); this.main?.dispose(); this.m?.forEach(x => x.dispose()); this.aoT?.dispose(); }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.s, this.c); }
  render(scene, cam, dt) {
    const r = this.r, U = this.u; r.autoClear = true; r.setRenderTarget(this.main); r.render(scene, cam); this.rufe = r.info.render.calls; r.autoClear = false; U.uT.value += dt;
    if (this.aoT) { const u = this.ao.uniforms; u.d.value = this.main.depthTexture; u.px.value.set(1 / this.W, 1 / this.H); u.ip.value.copy(cam.projectionMatrixInverse); this.pass(this.ao, this.aoT); }
    let src = this.main; const D = this.down.uniforms, B = this.up.uniforms; this.m.forEach((t, i) => { D.t.value = src.texture; D.px.value.set(1 / src.width, 1 / src.height); D.th.value = i ? 0 : 1.4 / U.bel.value; this.pass(this.down, t); src = t; });
    for (let i = this.m.length - 1; i > 0; i--) { const s = this.m[i]; B.t.value = s.texture; B.px.value.set(1 / s.width, 1 / s.height); this.pass(this.up, this.m[i - 1]); }
    U.t.value = this.main.texture; U.b.value = this.m[0].texture; U.a.value = this.aoT?.texture || null; U.d.value = this.main.depthTexture; U.px.value.set(1 / this.W, 1 / this.H); U.ip.value.copy(cam.projectionMatrixInverse); this.pass(this.comp, null); r.autoClear = true;
  }
}
