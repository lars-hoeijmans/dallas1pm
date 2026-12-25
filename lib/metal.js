// Real-time metal. One WebGL context draws every visible metal part into an atlas, then each part gets its copy.
// Each pixel bounces one ray off a bevelled, brushed surface into a small live picture of the page.
export class Metal {
  constructor(root, scroll, opt) {
    this.root = root; this.scroll = scroll; this.o = opt; this.until = 0; this.px = -999; this.py = -999; this.on = 0; this.flash = 0; this.dead = false; this.tick = 0;
    this.env = document.createElement('canvas'); this.env.width = 512; this.env.height = 256; this.c2 = this.env.getContext('2d', { alpha: false });
    this.vis = new Set(); this.io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) this.vis.add(e.target); else this.vis.delete(e.target); }); this.kick(300); }, { rootMargin: '60px' });
    this.known = new WeakMap(); this.collect();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { this.collect(); this.kick(400); });
    this.kick(1500);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.io.disconnect(); this.release(); }
  release() { if (this.gl) { const x = this.gl.getExtension('WEBGL_lose_context'); this.gl = null; if (x) x.loseContext(); } }
  kick(ms) { if (this.dead) return; this.until = Math.max(this.until, performance.now() + (ms || 260)); if (!this.raf) this.raf = requestAnimationFrame((t) => this.loop(t)); }
  loop(t) {
    this.raf = 0; if (this.dead) return;
    const live = this.o.ambient(), busy = t < this.until; this.tick++;
    if (this.o.quiet && this.o.quiet() ? this.tick % 3 === 0 : busy || (live && this.tick % 2 === 0)) this.draw(t);
    if (busy || live) this.raf = requestAnimationFrame((x) => this.loop(x));
    else if (this.o.brief) this.release();
  }
  // ---- what the metal can see
  static load(src) {
    const M = Metal.maps || (Metal.maps = new Map()); if (M.has(src)) return M.get(src); const e = { b: null }; M.set(src, e);
    fetch(src, { headers: { Accept: 'image/webp,image/*' } }).then((r) => r.blob()).then((b) => createImageBitmap(b).then((f) => { const k = Math.min(1, 480 / f.width), c = document.createElement('canvas'); c.width = Math.max(1, f.width * k); c.height = Math.max(1, f.height * k); c.getContext('2d').drawImage(f, 0, 0, c.width, c.height); f.close && f.close(); e.b = c; (Metal.wait || []).forEach((m) => m.kick(300)); })).catch(() => {});
    return e;
  }
  collect() {
    if (this.dead) return; Metal.wait = (Metal.wait || []).filter((m) => !m.dead && m !== this); Metal.wait.push(this);
    this.parts = Array.from(this.root.querySelectorAll('canvas[data-mt]')); this.parts.forEach((c) => { if (!this.known.has(c)) { this.known.set(c, { hov: 0 }); this.io.observe(c); } });
    const S = []; const bg = (el) => (getComputedStyle(el).backgroundImage.match(/url\(["']?(.*?)["']?\)/) || [])[1];
    [...this.root.querySelectorAll('[data-flyer] img'), ...this.scroll.querySelectorAll('.hbg,.beam,canvas.smk:not(.wipe),.scene .bg,img,h2,.tile b,.redfill,.seg i,.cal [aria-pressed=true]')].forEach((el) => {
      if (el.matches('.hbg,.bg')) { const u = bg(el); if (u) S.push({ k: 'img', el, im: Metal.load(u), fit: 'cover', a: .9 }); }
      else if (el.tagName === 'CANVAS') S.push({ k: 'cv', el });
      else if (el.matches('.beam')) S.push({ k: 'beam', el, cool: /220, ?230, ?255/.test(el.getAttribute('style') || '') });
      else if (el.tagName === 'IMG') { if (el.src) S.push({ k: 'img', el, fade: el.closest('[data-crest],[data-full]'), im: Metal.load(el.src), fit: getComputedStyle(el).objectFit, a: 1 }); }
      else if (el.matches('h2,b')) { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const s = n.nodeValue.trim(); if (!s) continue; const r = document.createRange(); r.selectNodeContents(n); const cs = getComputedStyle(n.parentElement); S.push({ k: 'txt', el: r, fade: el.closest('[data-crest]'), s: cs.textTransform === 'uppercase' ? s.toUpperCase() : s, f: cs.fontStyle + ' ' + cs.fontWeight + ' ', z: parseFloat(cs.fontSize), ff: cs.fontFamily }); } }
      else S.push({ k: 'red', el });
    });
    this.things = S; if (this.hero === undefined) this.hero = 1;
  }
  look(W, H, ox, oy) {
    const c = this.c2, k = 512 / W, ky = 256 / (H * 1.5); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#110e0f'; c.fillRect(0, 0, 512, 256);
    c.setTransform(k, 0, 0, ky, -ox * k, (H * .25 - oy) * ky);
    for (const t of this.things) {
      const gone = t.hero === undefined ? (t.hero = !!(t.el.closest && t.el.closest('[data-hero]'))) : t.hero; if (gone && this.hero < .03) continue;
      const r = t.el.getBoundingClientRect(); if (r.width < 2 || r.bottom < oy - H * .25 || r.top > oy + H * 1.25 || r.right < ox || r.left > ox + W) continue;
      if (t.k === 'img') { const b = t.im.b; if (!b) continue; const own = t.el.closest('.am'); c.globalAlpha = own && !own.classList.contains('on') ? .4 : t.a * (gone ? this.hero : 1) * (t.fade ? +(t.fade.style.opacity || 1) : 1); const s = t.fit === 'cover' ? Math.max(r.width / b.width, r.height / b.height) : t.fit === 'contain' ? Math.min(r.width / b.width, r.height / b.height) : 0;
        if (s && t.fit === 'cover') { const sw = r.width / s, sh = r.height / s; c.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, r.left, r.top, r.width, r.height); }
        else if (s) c.drawImage(b, r.left + (r.width - b.width * s) / 2, r.top + (r.height - b.height * s) / 2, b.width * s, b.height * s); else c.drawImage(b, r.left, r.top, r.width, r.height); c.globalAlpha = 1; }
      else if (t.k === 'txt') { c.globalAlpha = .5 * (t.fade ? +(t.fade.style.opacity || 1) : 1); c.fillStyle = '#f4f5f6'; c.textBaseline = 'middle'; c.font = t.f + t.z + 'px ' + t.ff; c.fillText(t.s, r.left, (r.top + r.bottom) / 2, r.width); c.globalAlpha = 1; }
      else if (t.k === 'cv') { if (t.el.on) c.drawImage(t.el, r.left, r.top, r.width, r.height); }
      else if (t.k === 'red') { c.fillStyle = '#d3121d'; c.fillRect(r.left, r.top, r.width, r.height); }
      else { const p = t.el.parentElement.getBoundingClientRect(), an = t.el.getAnimations ? t.el.getAnimations()[0] : null; let f = .5; if (an && an.effect) { const q = an.effect.getComputedTiming().progress; if (q != null) f = q * q * (3 - 2 * q); }
        if (!t.a0) { const cs = getComputedStyle(t.el); t.a0 = parseFloat(cs.getPropertyValue('--a')); t.b0 = parseFloat(cs.getPropertyValue('--b')); }
        const g = (t.a0 + (t.b0 - t.a0) * f) * Math.PI / 180, L = t.el.offsetHeight, w = t.el.offsetWidth; c.save(); c.translate(p.left + t.el.offsetLeft + w / 2, p.top + t.el.offsetTop); c.rotate(g); c.globalCompositeOperation = 'lighter'; const G = c.createLinearGradient(0, 0, 0, L); G.addColorStop(0, t.cool ? 'rgba(220,232,255,.95)' : 'rgba(255,60,66,.95)'); G.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = G; c.beginPath(); c.moveTo(-w * .06, 0); c.lineTo(w * .06, 0); c.lineTo(w * .5, L); c.lineTo(-w * .5, L); c.fill(); c.restore(); }
    }
    if (this.flash > .01) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,70,76,' + this.flash * .5 + ')'; c.fillRect(0, 0, 512, 256); }
  }
  // ---- drawing
  start() {
    if (this.failed) return false; const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); if (!gl) { this.failed = true; return false; }
    const vs = '#version 300 es\nin vec2 a;uniform vec4 uBox;uniform vec2 uAtlas;out vec2 vP;uniform vec2 uSize;void main(){vP=a*uSize;vec2 q=(uBox.xy+a*uBox.zw)/uAtlas*2.-1.;gl_Position=vec4(q.x,-q.y,0,1);}';
    const fs = `#version 300 es
precision highp float;in vec2 vP;out vec4 o;
uniform vec2 uSize,uPos,uView,uPtr,uV[8];uniform int uN;uniform float uDpr,uMat,uHov,uOn,uBev,uT;uniform sampler2D uEnv;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float ns(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
// A lit room around the page, for rays that miss it
vec3 room(vec3 r){float y=-r.y;float top=smoothstep(.12,.5,y)*(1.-smoothstep(.86,1.,y));float low=smoothstep(-.35,-.75,r.y*-1.)*.28;float side=smoothstep(.55,.9,abs(r.x))*.5;return vec3(.93,.96,1.)*top*1.25+vec3(.9,.2,.2)*low+vec3(.75,.82,.95)*side+.035;}
// One bounce: where does the ray land on the page?
vec3 trace(vec2 w,vec3 n,float rough,float D){vec3 r=vec3(2.*n.z*n.xy,2.*n.z*n.z-1.);vec3 bg=room(r);if(r.z<.06)return bg;
vec2 q=w+r.xy/r.z*D;vec2 uv=vec2(q.x/uView.x,(q.y+uView.y*.25)/(uView.y*1.5));vec2 e=vec2(smoothstep(-.7,-.1,uv.x)*smoothstep(1.7,1.1,uv.x),smoothstep(-.02,.1,uv.y)*smoothstep(1.02,.9,uv.y));
vec3 c=vec3(0);float dy=.0035+rough*.012;for(int i=-2;i<=2;i++)c+=textureLod(uEnv,uv+vec2(0,float(i)*dy),rough*3.).rgb;c/=5.;c*=1.75+c*.9;return mix(bg,c+bg*.14,e.x*e.y);}
void main(){vec2 p=vP;float d=-1e5,d2=-1e5;vec2 nn=vec2(0);
for(int i=0;i<8;i++){if(i>=uN)break;vec2 a=uV[i],b=uV[i+1==uN?0:i+1],t=normalize(b-a),n=vec2(t.y,-t.x);float s=dot(p-a,n);if(s>d){d2=d;d=s;nn=n;}else d2=max(d2,s);}
float al=clamp(.5-d*uDpr,0.,1.);if(al<=0.){o=vec4(0);return;}
vec2 w=uPos+p;float in_=-d;float bev=uBev;
// brushed grain runs along the part
float gr=(ns(p.y*2.1+ns(p.x*.011)*1.6)-.5)*.5+(ns(p.y*6.1+ns(p.x*.03+9.)*2.)-.5)*.5+(h1(floor(p.y*uDpr)+floor(p.x*.035+h1(floor(p.y*uDpr))*9.)*17.)-.5)*.5;
float yy=(p.y/uSize.y-.5)*2.,xx=(p.x/uSize.x-.5)*2.;
vec3 fN=normalize(vec3(xx*xx*xx*.1,yy*.36+yy*yy*yy*.26+gr*.012,1.));
float ring=1.-smoothstep(bev-.6/uDpr,bev+.6/uDpr,in_);float groove=smoothstep(bev-.2,bev+.5,in_)*(1.-smoothstep(bev+.7,bev+2.2,in_));
float tt=clamp(in_/bev,0.,1.);vec3 bN=normalize(vec3(nn*mix(1.25,.38,tt),.85));
// face
vec3 tint=uMat<.5?vec3(.46,.475,.5):uMat<1.5?vec3(1.,.13,.16):vec3(.4,.41,.43);vec3 base=uMat<.5?vec3(.112,.117,.127):uMat<1.5?vec3(.52,.028,.05):vec3(.075,.078,.086);
float shade=.6-fN.y*1.25+.35*exp(-pow((yy+.62)*4.2,2.));vec3 rf=trace(w,fN,uMat<1.5&&uMat>.5?.3:.2,300.);float lu=dot(rf,vec3(.3,.55,.15));
vec3 face=base*(.55+shade)+rf*tint*(1.+uHov*.55)+(uMat>.5&&uMat<1.5?vec3(1.,.55,.5)*lu*.34:vec3(0));face*=1.+gr*(uMat>.5&&uMat<1.5?.2:.42);
// chrome rim
vec3 er=trace(w,bN,.12,240.);vec3 rim=er*vec3(.98,1.,1.04)*1.15+vec3(.13,.137,.15)*(1.15-nn.y);rim+=pow(max(0.,1.-abs(tt-.5)*2.),3.)*.12;
// lights: the pointer, and a slow key light
vec3 L=normalize(vec3(uPtr-w,130.));vec3 Hh=normalize(L+vec3(0,0,1));float fall=uOn/(1.+dot(uPtr-w,uPtr-w)/26000.);
float an=dot(fN,Hh);float sf=pow(max(0.,1.-abs(L.x)*.72),2.)*pow(max(an,0.),26.);face+=(uMat>.5&&uMat<1.5?vec3(1.,.42,.38):vec3(.95,.93,1.))*sf*fall*.36;
rim+=vec3(1.,.95,.92)*(pow(max(dot(bN,Hh),0.),14.)*1.9+.25)*fall;
float kx=fract(uT*.045)*1.6-.3;float key=exp(-pow((w.x/uView.x-kx-yy*.012)*16.,2.));face+=vec3(1.,.98,.95)*key*.1;rim+=key*.75;
float cap=uMat>.5&&uMat<1.5?.86:.46;face=cap*(1.-exp(-face/cap));
vec3 c=mix(face,rim,ring);c*=1.-groove*.72;c=mix(c,c*1.18+.02,smoothstep(bev+4.5,bev+2.2,in_)*(1.-ring)*step(nn.y,-.2));
c+=(h1(dot(gl_FragCoord.xy,vec2(1.3,7.7)))-.5)/255.;o=vec4(clamp(c,0.,1.)*al,al);}`;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); gl.attachShader(P, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(P, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { this.failed = true; return false; }
    gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach((x) => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]));
    this.u = {}; ['uBox', 'uAtlas', 'uSize', 'uPos', 'uView', 'uPtr', 'uV', 'uN', 'uDpr', 'uMat', 'uHov', 'uOn', 'uBev', 'uT'].forEach((n) => { this.u[n] = gl.getUniformLocation(P, n); });
    cv.addEventListener('webglcontextlost', () => { if (this.gl === gl) this.gl = null; }); this.gl = gl; this.cv = cv; cv.width = 4; cv.height = 4; return true;
  }
  // Reads the part's outline from the CSS shape it replaces
  shape(c, w, h) {
    const m = getComputedStyle(c.parentElement.querySelector('.edge')).clipPath.match(/polygon\((.*)\)$/); if (!m) return null; const v = [];
    m[1].split(/,(?![^(]*\))/).forEach((pt) => { const xy = pt.trim().match(/calc\([^)]*\)|\S+/g).map((s, i) => { let t = 0; const q = s.replace(/calc\(|\)/g, '').replace(/([+-]) /g, '$1'); (q.match(/[+-]?[\d.]+(%|px)?/g) || []).forEach((x) => { t += x.endsWith('%') ? parseFloat(x) / 100 * (i ? h : w) : parseFloat(x); }); return t; }); v.push(xy[0], xy[1]); });
    return v.length <= 16 ? v : null;
  }
  draw(t) {
    if (document.hidden) return; const R = this.scroll.getBoundingClientRect(), W = R.width, H = R.height; if (!W || !H) return; if (!this.gl && !this.start()) return;
    const gl = this.gl, u = this.u, dpr = Math.min(2, window.devicePixelRatio || 1), list = []; let aw = 0, ah = 0;
    for (const c of this.parts) { if (!this.vis.has(c) || !c.isConnected) continue; const w = c.offsetWidth, h = c.offsetHeight; if (!w || !h) continue; const r = c.getBoundingClientRect(); if (r.bottom < R.top - 4 || r.top > R.bottom + 4) continue; const k = this.known.get(c), key = w + 'x' + h; if (k.key !== key) { k.key = key; k.v = this.shape(c, w, h); } if (!k.v) continue;
      const hv = this.o.hover && c.parentElement.matches(':hover') ? 1 : 0; k.hov += (hv - k.hov) * .22; if (Math.abs(hv - k.hov) > .01) this.until = Math.max(this.until, t + 60);
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr); list.push({ c, r, w, h, pw, ph, y: ah, k }); aw = Math.max(aw, pw); ah += ph + 2; }
    if (!list.length) return; if (this.cv.width < aw || this.cv.height < ah) { this.cv.width = Math.max(aw, this.cv.width); this.cv.height = Math.max(ah, this.cv.height); }
    this.look(W, H, R.left, R.top); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.env); gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.uniform2f(u.uAtlas, this.cv.width, this.cv.height); gl.uniform2f(u.uView, W, H); gl.uniform2f(u.uPtr, this.px - R.left, this.py - R.top); gl.uniform1f(u.uOn, this.on); gl.uniform1f(u.uDpr, dpr); gl.uniform1f(u.uT, this.o.still ? 6 : t / 1000);
    for (const i of list) { gl.uniform4f(u.uBox, 0, i.y, i.pw, i.ph); gl.uniform2f(u.uSize, i.w, i.h); gl.uniform2f(u.uPos, i.r.left - R.left, i.r.top - R.top); const v = new Float32Array(16); v.set(i.k.v); gl.uniform2fv(u.uV, v); gl.uniform1i(u.uN, i.k.v.length / 2); gl.uniform1f(u.uMat, +i.c.dataset.mt); gl.uniform1f(u.uHov, i.k.hov); gl.uniform1f(u.uBev, i.h > 66 ? 3.6 : 3); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    for (const i of list) { if (i.c.width !== i.pw || i.c.height !== i.ph) { i.c.width = i.pw; i.c.height = i.ph; } const x = i.k.x || (i.k.x = i.c.getContext('2d')); x.globalCompositeOperation = 'copy'; x.drawImage(this.cv, 0, i.y, i.pw, i.ph, 0, 0, i.pw, i.ph); }
  }
}
