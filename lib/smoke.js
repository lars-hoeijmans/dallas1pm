import { Metal } from './metal';

// Layered volumetric smoke. Drawn small (smoke is soft) and scaled up, so it stays cheap.
// It streams around whatever stands in the scene: the band, the logo, the buttons and the pointer.
export class Smoke {
  constructor(root, scroll, opt) {
    this.root = root; this.scroll = scroll; this.o = opt; this.q = 1; this.px = .5; this.py = -1; this.pv = [0, 0]; this.pe = 0; this.tick = 0; this.slow = 0; this.t0 = Math.random() * 40; this.born = performance.now();
    this.cv = Array.from(root.querySelectorAll('canvas[data-smk]')); this.vis = new Set(); this.w = this.cv.find((c) => c.dataset.smk === 'wipe');
    this.io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) this.vis.add(e.target); else this.vis.delete(e.target); }); this.wake(); }); this.cv.forEach((c) => { if (c !== this.w) this.io.observe(c); });
    this.mk = document.createElement('canvas'); this.mk.width = 160; this.mk.height = 160; this.mc = this.mk.getContext('2d', { alpha: false }); this.tmp = document.createElement('canvas'); this.tmp.width = this.tmp.height = 160; this.tc = this.tmp.getContext('2d');
    if (!opt.brief) this.wake();
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.io.disconnect(); if (this.gl) { const x = this.gl.getExtension('WEBGL_lose_context'); this.gl = null; if (x) x.loseContext(); } }
  wake() { if (!this.dead && !this.raf && (!this.o.brief || this.used)) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  move(x, y) { const r = this.scroll.getBoundingClientRect(), a = (x - r.left) / r.width, b = (y - r.top) / r.height; this.pv = [(a - this.px) * .5 + this.pv[0] * .5, (b - this.py) * .5 + this.pv[1] * .5]; this.px = a; this.py = b; this.pe = 1; this.used = true; this.wake(); }
  loop(t) {
    this.raf = 0; if (this.dead) return; const live = this.vis.size > 0, dt = t - (this.lt || t); this.lt = t; this.tick++;
    if ((live || this.lv > 0) && dt > 26 && dt < 200) { if (++this.slow > 45) { this.slow = 0; this.q = Math.max(.45, this.q * .75); } } else this.slow = Math.max(0, this.slow - .5);
    this.pe *= .965; this.pv[0] *= .93; this.pv[1] *= .93;
    if (this.wp) this.wipeStep(t);
    // The dissolve keeps flickering while it is on screen, even when the finger is still
    const burning = this.bp > 0 && this.bp < 1; if (burning) { if (this.fresh) this.fresh = false; else this.burnPaint(t); }
    if (live && !document.hidden && (burning ? this.tick % 4 === 0 : this.tick % 2 === 0 || this.pe > .5) && !this.o.still) this.scenes(t / 1000 + this.t0);
    else if (live && this.o.still && !this.once) { this.once = true; this.scenes(this.t0); }
    const over = this.lv > 0 && !document.hidden; if (over && (this.tick % 2 === 1 || !this.aired)) this.airPaint(t); if (over && !this.o.still) this.ashStep(Math.min(.05, dt / 1000));
    if (((live || over) && !this.o.still) || this.wp) this.raf = requestAnimationFrame((x) => this.loop(x));
  }
  start() {
    if (this.gl) return true; if (this.failed) return false; const c = this.g = document.createElement('canvas'), gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false }); if (!gl) { this.failed = true; return false; }
    const vs = '#version 300 es\nin vec2 a;out vec2 v;void main(){v=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0,1);}';
    const fs = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform float uT,uAsp,uM,uP,uDir,uE,uJ;uniform vec2 uPt,uPv;uniform sampler2D uN,uK;
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 q=(i.xy+vec2(37.,239.)*i.z)+f.xy;vec2 r=textureLod(uN,(q+.5)/256.,0.).yx;return mix(r.x,r.y,f.z);}
float fb(vec3 p){float s=n3(p)*.5;p=p*2.03+vec3(3.1,1.7,.4);s+=n3(p)*.27;p=p*2.07+vec3(1.3,7.2,.9);s+=n3(p)*.145;p=p*2.11;return s+n3(p)*.085;}
float fb2(vec3 p){return n3(p)*.62+n3(p*2.1+4.)*.38;}
void main(){vec2 p=vec2(v.x*uAsp,v.y);float T=uT;
if(uM>3.5){ // over the burned ground: thin smoke going straight up, lit from the coals below. uP: how far the page moved
 vec2 q=vec2(p.x,p.y+uP);float w=fb2(vec3(q*vec2(1.3,1.),T*.05));vec3 s=vec3(q.x*2.7+(w-.5)*1.7,q.y*1.05+T*.13,T*.045);float n=fb(s),nl=fb(s+vec3(.16,-.2,.06));
 float strand=fb(vec3(q.x*6.5+(w-.5)*4.2,q.y*.75+T*.2,T*.06+4.));float base=.30+.5*smoothstep(.1,1.,v.y)+.18*pow(abs(v.x-.5)*2.,2.);
 float d=smoothstep(.50,.82,n+base*.24)*.62+smoothstep(.55,.8,strand+base*.12)*.5*smoothstep(.36,.6,n);
 float li=clamp((n-nl)*3.+.42,0.,1.),coal=smoothstep(.5,.78,n3(vec3(q*vec2(1.1,.9)+3.,T*.03)));
 vec3 c=mix(vec3(.085,.078,.08),vec3(.47,.44,.44),li)+vec3(.5,.09,.04)*coal*coal*(.2+li)*.42;float a=clamp(d*base*.92,0.,.5);o=vec4(c*a,a);return;}
if(uM>2.5){ // the hero dissolving into the page behind it. uP: how far, 0 to 1
 vec3 page=vec3(7.,7.,8.)/255.;float y=1.-v.y,on=smoothstep(0.,.07,uP);
 if(uDir<0.){ // soft: a deep bank of lit smoke rolls up and leaves the page colour behind
  float F=-.38+uP*2.;if(F-y>.75){o=vec4(page,1.);return;}
  vec3 s=vec3(p*vec2(1.5,2.1)+vec2(-T*.03,uP*.7+T*.05),T*.07);float w=fb2(s*.7+5.);s.xy+=vec2(w,-w*.8)*1.1;float n=fb(s),nl=fb(s+vec3(.2,-.26,.1));
  float d=F-y+(n-.5)*.95,a=smoothstep(-.3,.34,d)*on;float li=clamp((n-nl)*3.+.4,0.,1.),rim=4.*a*(1.-a);
  vec3 c=page+(vec3(.62,.05,.075)*(.4+.8*exp(-pow((v.x-.3)*1.9,2.)))+vec3(.34,.36,.42)*.55*exp(-pow((v.x-.82)*2.6,2.)))*li*rim*.8;o=vec4(c*a,a);return;}
 // fire: the picture burns away from the bottom up
 float F=-.2+uP*1.6;if(F-y>.55){o=vec4(page,1.);return;}
 float n=fb(vec3(p*vec2(3.4,3.),3.+T*.05)),fine=n3(vec3(p*34.,T*.3));
 float d=F-y+(n-.5)*.62+(fine-.5)*.022;
 // scorched before it goes
 float a=max(smoothstep(-.004,.008,d)*on,exp(min(d,0.)*15.)*.86*on);vec3 c=page*a;
 // the glowing edge
 float q=abs(d),hot=exp(-q*150.),mid=exp(-q*46.),wide=exp(-q*13.);float fl=.75+.5*n3(vec3(p*7.,T*2.2));
 vec3 e=(vec3(1.,.86,.58)*hot*1.25+vec3(1.,.3,.07)*mid*.85+vec3(.75,.05,.04)*wide*.42)*fl;
 // embers still alive in the ash
 float cr=1.-abs(n3(vec3(p*19.,T*.12))-.5)*2.,cr2=1.-abs(n3(vec3(p*41.+9.,T*.16))-.5)*2.;
 e+=vec3(1.,.2,.05)*(pow(cr,9.)*.75+pow(cr2,12.)*.4)*smoothstep(0.,.02,d)*exp(-max(d,0.)*13.)*(.4+.9*n3(vec3(p*3.,T*.9)));
 // flames licking up from the edge
 float up=max(-d,0.);if(up<.3){vec2 fp=vec2(p.x*8.+(n3(vec3(p*5.,T*1.3))-.5)*1.5,p.y*4.6+T*2.5);float t=fb(vec3(fp,T*.75));float f=smoothstep(.0,.3,t-.27-up*2.5)*step(d,.01);
  e+=mix(vec3(1.,.16,.04),vec3(1.,.74,.32),smoothstep(.12,.62,f-up*1.8))*f*(.95-up*2.4);}
 // smoke and sparks thrown ahead
 if(d<0.){float sm=smoothstep(.4,.75,fb(vec3(p.x*2.4,p.y*2.6+T*.5,T*.2)))*exp(d*4.5)*.62*on;c=c*(1.-sm*.5)+vec3(.12,.045,.045)*sm;a=a+(1.-a)*sm;
  for(int j=0;j<3;j++){float z=float(j);vec2 g=p*(11.+z*7.)+vec2(sin(T*.8+p.y*7.+z*2.)*.5,T*(2.7+z*.9)+z*31.);vec2 id=floor(g),k=fract(g)-.5;float r=textureLod(uN,(id+.5)/256.,0.).x,r2=textureLod(uN,(id+vec2(91.,17.)+.5)/256.,0.).x;
   float b=step(.86,r)*exp(-dot(k-(vec2(r2,fract(r*37.))-.5)*.6,k-(vec2(r2,fract(r*37.))-.5)*.6)*150.)*(.5+.5*sin(T*9.+r2*40.));e+=vec3(1.,.5,.2)*b*2.2*exp(d*4.2);}}
 e*=on;o=vec4(c+e,clamp(a+dot(e,vec3(.3)),0.,1.));return;}
if(uM>1.5){ // the roll-over between sections
 float y=uDir>0.?1.-v.y:v.y;vec3 s=vec3(p*vec2(2.1,2.4)+vec2(0,uDir*uP*1.5),T*.5);float w=fb2(s*.6+7.);vec3 s2=s+vec3(w*1.3,w*.9,0);float n=fb(s2),nl=fb(s2+vec3(.16,-.2,.1));
 float a=uP<1.?smoothstep(0.,.42,uP*2.05-y*1.05-.05+(n-.5)*1.3):smoothstep(0.,.5,y*.95+1.02-(uP-1.)*2.6+(n-.5)*1.3);
 float li=clamp((n-nl)*3.2+.42,0.,1.);vec3 c=vec3(.035,.022,.026)+vec3(.62,.05,.075)*li*(.35+.85*exp(-pow((v.x-.28)*2.1,2.)))+vec3(.42,.45,.52)*pow(li,2.2)*.6*exp(-pow((v.x-.8)*2.4,2.));c+=vec3(.9,.18,.14)*pow(clamp(1.-abs(a-.5)*2.,0.,1.),2.)*.18;o=vec4(c*a,a);return;}
vec4 k=textureLod(uK,v,2.);vec2 e=vec2(.022,0);float lo=3.;
vec2 gb=vec2(textureLod(uK,v+e.xy,lo).r-textureLod(uK,v-e.xy,lo).r,textureLod(uK,v+e.yx,lo).r-textureLod(uK,v-e.yx,lo).r);
vec2 gu=vec2(textureLod(uK,v+e.xy,lo).g-textureLod(uK,v-e.xy,lo).g,textureLod(uK,v+e.yx,lo).g-textureLod(uK,v-e.yx,lo).g);
vec2 g=uM<.5?gb+gu*.7:gb*.55+gu;float gm=length(g);vec2 wind=vec2(.30+.12*sin(T*.13+p.y*2.),-.13);
vec2 tn=vec2(-g.y,g.x);tn*=sign(dot(tn,wind)+1e-4);vec2 fl=mix(wind,tn/(gm+1e-3)*.5,smoothstep(.02,.45,gm))-g*.35;
vec2 dp=(v-uPt)*vec2(uAsp,1.);float r2=dot(dp,dp);float pw=exp(-r2*26.)*uE;fl+=dp*7.*pw+uPv*9.*exp(-r2*16.)+vec2(-dp.y,dp.x)*6.*pw;
float a0=fract(T*.21),a1=fract(a0+.5),mx=abs(a0-.5)*2.;vec2 dr=vec2(-T*.085,T*.07);
// stage lights sweeping through the smoke: red, white, red
vec3 beam=vec3(0);for(int j=0;j<3;j++){float f=float(j);vec2 src=vec2((.12+f*.38)*uAsp,-.25);vec2 q=p-src;float ang=atan(q.x,q.y);float aim=sin(T*(.31+f*.09)+f*2.3)*.55;float d=(ang-aim)*(9.+f*2.);float s=exp(-d*d)*smoothstep(1.55,.15,length(q));beam+=s*(j==1?vec3(.8,.88,1.):vec3(1.,.13,.16));}
float A=0.;vec3 C=vec3(0);float fr=step(.5,uM);
float base=uM<.5?smoothstep(.02,.95,v.y)*.72+.16:smoothstep(.34,.97,v.y)*1.2+gm*.75*smoothstep(.05,.4,v.y)+.1;
for(int i=0;i<5;i++){float z=float(i);vec2 par=(uPt-.5)*vec2(-.05,-.03)*(fr>.5?1.+z*.35:.5+z*.12);vec2 q=(p-vec2(uAsp*.5,.6))*(1.+z*.07)+par;vec3 s=vec3(q*vec2(2.15,3.1)+dr*(1.+z*.16)+z*3.7,z*.37+T*.09);
 float w=fb2(s*.7+11.);s.xy+=vec2(w,-w*.8)*1.25;
 // thin wisps curling off the big billows
 s.xy+=(vec2(n3(s*2.6+vec3(0,0,T*.12)),n3(s*2.6+vec3(19.,7.,T*.12)))-.5)*.42;float n=mix(fb(s-vec3(fl*(a0-.5)*1.5,0)),fb(s-vec3(fl*(a1-.5)*1.5,0)+vec3(0,0,.31)),mx);
 float d=clamp((n-.555+base*.17)*7.4,0.,1.);d*=d*(3.-2.*d)*min(base*1.15,1.);d*=1.-pw*.85;if(d<.004)continue;
 float l=clamp((n-n3(s+vec3(.22,-.3,.1))*.62-.17)*3.6+.36,0.,1.);
 vec3 lc=vec3(.86,.075,.1)*(.22+.85*exp(-pow((v.x-.36)*2.4,2.))+.6*exp(-pow((v.x-.98)*3.,2.)))+vec3(.62,.68,.8)*(.16+.9*exp(-pow((v.x-.04)*3.6,2.))+.62*exp(-pow((v.x-.62)*4.2,2.)));
 vec3 c=vec3(.03,.018,.022)+lc*l*(.35+.65*l);c+=vec3(1.,.55,.5)*pw*.25;
 // backlit edges, and whatever beam is passing
 c+=vec3(1.,.42,.38)*d*(1.-d)*l*.55+beam*(.18+l)*.8;float al=d*(fr>.5?.36:.4);C+=(1.-A)*al*c;A+=(1.-A)*al;}
// faint haze so the shafts of light read even between clouds
float haze=(uM<.5?.16:.07)*(1.-A);C+=beam*haze;A+=dot(beam,vec3(.34))*haze;
// keep words and buttons clear: smoke gathers at their edge and only now and then crosses
float pass=smoothstep(.56,.8,fb2(vec3(p*1.3-dr*2.,T*.09)));float keep=uM<.5?1.:1.-smoothstep(.12,.6,k.g)*mix(.95,.45,pass)-smoothstep(.2,.8,k.r)*(1.-smoothstep(.62,.98,v.y))*mix(.93,.35,pass);
float f=max(keep,0.)*(uM<.5?1.:smoothstep(0.,.14,v.y));f*=1.-smoothstep(.985,1.,1.-v.y);o=vec4(C*f,A*f)*(uM<.5?1.15:1.);
// stage smoke cannons: two jets that blast up from the sides
if(uM>.5&&uJ<3.4){for(int j=0;j<2;j++){float side=j==0?1.:-1.;float h=1.-v.y;float cx=(j==0?.07:.93)+side*(.05*h+.16*h*h);float reach=.92*(1.-exp(-uJ*3.2));
 float n=fb(vec3((v.x-cx)*uAsp*7.,v.y*6.+uJ*3.6,uJ*.9+float(j)*5.));float wd=.032+h*.19+uJ*.022;float dx=(v.x-cx)*min(uAsp*1.6,1.6)+(n-.5)*(.05+h*.22);
 float a=exp(-dx*dx/(wd*wd))*smoothstep(reach+.04,reach-.3,h)*smoothstep(.2,.62,n+.2-h*.1)*smoothstep(3.4,1.1,uJ)*smoothstep(0.,.09,uJ)*mix(1.,max(keep,0.),.65);
 vec3 jc=mix(vec3(1.,.34,.3),vec3(.98,.98,1.),smoothstep(.01,.36,h))*(.5+.95*smoothstep(.25,.8,n));o=vec4(jc*a,a)+o*(1.-a);}}}`;
    const S = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); gl.attachShader(P, S(gl.VERTEX_SHADER, vs)); gl.attachShader(P, S(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { this.failed = true; return false; } gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    // One noise picture holds a whole 3D volume: each channel is a neighbouring slice
    const N = 256, G = new Uint8Array(N * N), D = new Uint8Array(N * N * 4); let h = 7; for (let i = 0; i < N * N; i++) { h = (h * 1664525 + 1013904223) >>> 0; G[i] = h >>> 24; } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; D[i * 4 + 1] = G[i]; D[i * 4] = G[((y + 239) % N) * N + (x + 37) % N]; D[i * 4 + 3] = 255; }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, D); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]].forEach((x) => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach((x) => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1])); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mk); gl.generateMipmap(gl.TEXTURE_2D);
    this.u = {}; ['uT', 'uAsp', 'uM', 'uP', 'uDir', 'uE', 'uJ', 'uPt', 'uPv', 'uN', 'uK'].forEach((n) => { this.u[n] = gl.getUniformLocation(P, n); }); gl.uniform1i(this.u.uN, 1); gl.uniform1i(this.u.uK, 0);
    c.addEventListener('webglcontextlost', () => { if (this.gl === gl) this.gl = null; }); this.gl = gl; return true;
  }
  // Who is standing in the smoke: people in red, words and buttons in green
  mask(R, sec) {
    const m = this.mc, t = this.tc, X = 160 / R.width, Y = 160 / R.height, put = (sel, col, pad) => {
      t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, 160, 160); t.setTransform(X, 0, 0, Y, -R.left * X, -R.top * Y);
      const found = [...sec.querySelectorAll(sel)];
      // On mobile the hero logo lives outside the scroller, so it can fly into the top bar
      if (sec.hasAttribute('data-hero') && col === '#0f0') found.push(...this.root.querySelectorAll('[data-full] img'));
      found.forEach((e) => { const r = e.getBoundingClientRect(), im = e.tagName === 'IMG' && Metal.load(e.src).b; if (im) t.drawImage(im, r.left, r.top, r.width, r.height); else if (e.tagName !== 'IMG') { t.fillStyle = '#fff'; t.fillRect(r.left - pad, r.top - pad, r.width + pad * 2, r.height + pad * 2); } });
      t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = col; t.fillRect(0, 0, 160, 160); m.globalCompositeOperation = 'lighter'; m.drawImage(this.tmp, 0, 0);
    };
    m.globalCompositeOperation = 'source-over'; m.fillStyle = '#000'; m.fillRect(0, 0, 160, 160); put('[data-band] img', '#f00', 0); put('[data-tilt] img,h1>img,.btn:not(.hfoot .btn),.bcard,.ln>span', '#0f0', 4);
    const gl = this.gl; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mk); gl.generateMipmap(gl.TEXTURE_2D);
  }
  paint(c, mode, T, w, h, P, dir) {
    const gl = this.gl, u = this.u, long = (mode === 3 && dir > 0 ? 780 : mode === 2 ? 300 : mode === 4 ? 340 : 400) * (mode === 3 ? Math.max(.6, this.q) : this.q), k = long / Math.max(w, h), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)); if (this.g.width < W || this.g.height < H) { this.g.width = Math.max(W, this.g.width); this.g.height = Math.max(H, this.g.height); }
    const R = this.scroll.getBoundingClientRect(), r = c.getBoundingClientRect(); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(u.uT, T); gl.uniform1f(u.uAsp, w / h); gl.uniform1f(u.uM, mode); gl.uniform1f(u.uP, P || 0); gl.uniform1f(u.uDir, dir || 1); gl.uniform1f(u.uE, this.pe);
    // Seconds since the last cannon shot: one as the page opens, then every 8s. None with reduced motion.
    const age = (performance.now() - this.born) / 1000 - 1.1; gl.uniform1f(u.uJ, this.o.still || age < 0 ? 99 : age % 8); gl.uniform2f(u.uPt, (this.px * R.width + R.left - r.left) / r.width, (this.py * R.height + R.top - r.top) / r.height); gl.uniform2f(u.uPv, this.pv[0], this.pv[1]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } const x = c.x2 || (c.x2 = c.getContext('2d')); x.globalCompositeOperation = 'copy'; x.drawImage(this.g, 0, this.g.height - H, W, H, 0, 0, W, H);
  }
  scenes(T) {
    if (!this.start()) return; let sec = null; for (const c of this.cv) { if (!this.vis.has(c) || (this.bp > .8 && c.parentElement.hasAttribute('data-hero'))) continue; const w = c.offsetWidth, h = c.offsetHeight; if (!w || !h) continue; if (sec !== c.parentElement) { sec = c.parentElement; this.mask(c.getBoundingClientRect(), sec); } this.paint(c, c.dataset.smk === 'front' ? 1 : 0, T, w, h); if (!c.on) { c.on = true; c.style.opacity = 1; } }
  }
  // ---- the burned ground: smoke and ash behind everything after the hero
  air(p, y) {
    const lv = Math.max(0, Math.min(1, (p - .4) / .45)); this.sy = y; if (lv !== this.lv) { const was = this.lv; this.lv = lv; const b = this.ab || (this.ab = this.root.querySelector('.air')); b.style.opacity = lv; b.style.visibility = lv ? 'visible' : 'hidden'; if (lv && !was) this.wake(); }
  }
  airPaint(t) {
    if (!this.start()) return; const c = this.ac || (this.ac = this.root.querySelector('[data-air]')); this.aired = true;
    this.paint(c, 4, this.o.still ? this.t0 : t / 1000 + this.t0, c.offsetWidth, c.offsetHeight, this.sy * .55 / c.offsetHeight);
  }
  // Flakes of ash. Scrolling stirs them up; a few are still glowing.
  ashStep(dt) {
    const c = this.hc || (this.hc = this.root.querySelector('[data-ash]')), k = Math.min(1.5, window.devicePixelRatio || 1), w = c.offsetWidth, h = c.offsetHeight; if (!w || !h) return; const W = Math.round(w * k), H = Math.round(h * k); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const R = Math.random; if (!this.fl) this.fl = Array.from({ length: w < 700 ? 30 : 58 }, () => { const z = .35 + R() * .65; return { x: R(), y: R(), z, s: (.7 + R() * R() * 2.6) * (.6 + z * .6), r: R() * 6.3, vr: (R() - .5) * 2.2, f: R() * 6.3, vf: .6 + R() * 1.8, hot: R() < .16, n: .35 + R() * .65 }; });
    const dy = this.sy - (this.ay === undefined ? this.sy : this.ay); this.ay = this.sy; this.gust = (this.gust || 0) * .95 + Math.max(-60, Math.min(60, dy)) * .05; const x = c.getContext('2d'), T = performance.now() / 1000; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H);
    for (const p of this.fl) {
      p.f += p.vf * dt; p.r += (p.vr + this.gust * .25) * dt; p.x += ((Math.sin(p.f * .7 + p.z * 9) * 13 + 5 + this.gust * 16 * Math.sin(p.f * 2 + p.n * 20)) * p.z * dt) / w; p.y += ((p.hot ? -22 : 13 + 9 * Math.sin(p.f)) * p.z * dt - dy * p.z * .6) / h; p.x -= Math.floor(p.x); p.y = (p.y + .04) % 1.08; if (p.y < 0) p.y += 1.08; p.y -= .04;
      const X = p.x * w * k, Y = p.y * h * k, s = p.s * k; x.setTransform(1, 0, 0, 1, X, Y);
      if (p.hot) { const g = .55 + .45 * Math.sin(T * 3.1 + p.n * 40); x.globalAlpha = .13 * g; x.fillStyle = '#ff4a1c'; x.beginPath(); x.arc(0, 0, s * 3.6, 0, 6.3); x.fill(); x.globalAlpha = .9 * g; x.fillStyle = '#ffa060'; x.beginPath(); x.arc(0, 0, s * .62, 0, 6.3); x.fill(); }
      else { x.rotate(p.r); x.scale(1, .25 + .75 * Math.abs(Math.cos(p.f))); x.globalAlpha = p.n * .5 * p.z; x.fillStyle = '#a89f9c'; x.beginPath(); x.moveTo(-s, -s * .3); x.lineTo(-s * .2, -s * .9); x.lineTo(s, -s * .2); x.lineTo(s * .5, s * .8); x.lineTo(-s * .6, s * .6); x.fill(); }
    } x.globalAlpha = 1;
  }
  // ---- the hero dissolving into the next section. False when it cannot be drawn.
  burn(p) {
    if (!this.start()) return false; const was = this.bp; this.bp = p; if (p === was) return true;
    this.burnPaint(performance.now()); this.fresh = true; this.used = true; this.wake(); return true;
  }
  burnPaint(t) {
    const c = this.bc || (this.bc = this.root.querySelector('[data-burn]')), h = c.parentElement; if (!this.start()) return;
    this.paint(c, 3, t / 1000 + this.t0, h.offsetWidth, h.offsetHeight, this.bp, c.dataset.burn === 'soft' ? -1 : 1);
  }
  // ---- roll over the page, swap underneath, clear
  wipe(dir, swap) {
    this.used = true; if (!this.start()) return false; if (this.wp) { if (this.wp.done) return false; this.wp.swap = swap; this.wp.dir = dir; return true; }
    this.wp = { t: 0, swap, dir }; this.w.style.visibility = 'visible'; this.wake(); return true;
  }
  wipeStep(t) {
    const w = this.wp; if (!w.t) w.t = t; const e = t - w.t; let P;
    if (!w.done) { P = Math.min(1, e / 340); P = 1 - Math.pow(1 - P, 1.7); if (e >= 340) { w.done = true; w.t2 = t; w.swap(); P = 1; } }
    else { const f = Math.min(1, (t - w.t2) / 620); P = 1 + f * f * (3 - 2 * f); if (f >= 1) { this.wp = null; this.w.style.visibility = 'hidden'; return; } }
    if (!this.start()) { if (!w.done) w.swap(); this.wp = null; this.w.style.visibility = 'hidden'; return; } this.paint(this.w, 2, t / 1000 + this.t0, this.root.offsetWidth, this.root.offsetHeight, P, w.dir);
  }
}
