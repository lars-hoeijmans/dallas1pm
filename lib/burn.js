// The hero dissolving into the page: fire on mobile, a bank of smoke on desktop.
// It has its own small WebGL context and draws straight to the screen, so nothing else on the page can hold it up.
const VS = '#version 300 es\nin vec2 a;out vec2 v;void main(){v=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0,1);}';
const FS = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform float uT,uAsp,uP,uDir,uS;uniform sampler2D uN;
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 q=(i.xy+vec2(37.,239.)*i.z)+f.xy;vec2 r=textureLod(uN,(q+.5)/256.,0.).yx;return mix(r.x,r.y,f.z);}
float fb(vec3 p){float s=n3(p)*.5;p=p*2.03+vec3(3.1,1.7,.4);s+=n3(p)*.27;p=p*2.07+vec3(1.3,7.2,.9);s+=n3(p)*.145;p=p*2.11;return s+n3(p)*.085;}
float fb2(vec3 p){return n3(p)*.62+n3(p*2.1+4.)*.38;}
void main(){vec2 p=vec2(v.x*uAsp,v.y);float T=uT;
 vec3 page=vec3(7.,7.,8.)/255.;float y=1.-v.y,on=smoothstep(0.,.07,uP);
 if(uDir<0.){ // soft: a deep bank of lit smoke rolls up and leaves the page colour behind
  float F=-.38+uP*2.;if(F-y>.75){o=vec4(page,1.);return;}
  vec3 s=vec3(p*vec2(1.5,2.1)+vec2(-T*.03,uP*.7+T*.05),T*.07);float w=fb2(s*.7+5.);s.xy+=vec2(w,-w*.8)*1.1;float n=fb(s),nl=fb(s+vec3(.2,-.26,.1));
  float d=F-y+(n-.5)*.95,a=smoothstep(-.3,.34,d)*on;float li=clamp((n-nl)*3.+.4,0.,1.),rim=4.*a*(1.-a);
  vec3 c=page+(vec3(.62,.05,.075)*(.4+.8*exp(-pow((v.x-.3)*1.9,2.)))+vec3(.34,.36,.42)*.55*exp(-pow((v.x-.82)*2.6,2.)))*li*rim*.8;o=vec4(c*a,a);return;}
 // fire: the picture burns away from the bottom up
 float F=-.2+uP*1.6-.17*smoothstep(.35,.8,uP);if(F-y>.55){o=vec4(page,1.);return;}if(F-y<-.8){o=vec4(0);return;}
 float n=fb(vec3(p*vec2(3.4,3.),3.+T*.05)),fine=n3(vec3(p*34.,T*.3));
 float d=F-y+(n-.5)*.54+(fine-.5)*.022;
 // scorched before it goes
 float a=max(smoothstep(-.004,.008,d)*on,exp(min(d,0.)*15.)*.86*on);vec3 c=page*a;
 // the glowing edge
 float q=abs(d),hot=exp(-q*150.),mid=exp(-q*46./(1.+uS*1.3)),wide=exp(-q*13./(1.+uS*.6));float fl=.75+.5*n3(vec3(p*7.,T*2.2));
 vec3 e=(vec3(1.,.86,.58)*hot*1.25+vec3(1.,.3,.07)*mid*.85+vec3(.75,.05,.04)*wide*.42)*fl;
 // embers still alive in the ash
 float cr=1.-abs(n3(vec3(p*19.,T*.12))-.5)*2.,cr2=1.-abs(n3(vec3(p*41.+9.,T*.16))-.5)*2.;
 e+=vec3(1.,.2,.05)*(pow(cr,9.)*.75+pow(cr2,12.)*.4)*smoothstep(0.,.02,d)*exp(-max(d,0.)*13.)*(.4+.9*n3(vec3(p*3.,T*.9)));
 // flames licking up from the edge
 float up=max(-d,0.);if(up<.3){vec2 fp=vec2(p.x*8.+(n3(vec3(p*5.,T*1.3))-.5)*1.5,p.y*4.6+T*2.5);float t=fb(vec3(fp,T*.75));float f=smoothstep(.0,.3,t-.27-up*2.5/(1.+uS*.8))*step(d,.01);
  e+=mix(vec3(1.,.16,.04),vec3(1.,.74,.32),smoothstep(.12,.62,f-up*1.8))*f*(.95-up*2.4);}
 // smoke and sparks thrown ahead
 if(d<0.){float sm=smoothstep(.4,.75,fb(vec3(p.x*2.4,p.y*2.6+T*.5,T*.2)))*exp(d*4.5)*.62*on;c=c*(1.-sm*.5)+vec3(.12,.045,.045)*sm;a=a+(1.-a)*sm;
  for(int j=0;j<3;j++){float z=float(j);vec2 g=p*(11.+z*7.)+vec2(sin(T*.8+p.y*7.+z*2.)*.5,T*(2.7+z*.9)+z*31.);vec2 id=floor(g),k=fract(g)-.5;float r=textureLod(uN,(id+.5)/256.,0.).x,r2=textureLod(uN,(id+vec2(91.,17.)+.5)/256.,0.).x;
   float b=step(.86,r)*exp(-dot(k-(vec2(r2,fract(r*37.))-.5)*.6,k-(vec2(r2,fract(r*37.))-.5)*.6)*150.)*(.5+.5*sin(T*9.+r2*40.));e+=vec3(1.,.5,.2)*b*2.2*exp(d*4.2);}}
 e*=on;o=vec4(c+e,clamp(a+dot(e,vec3(.3)),0.,1.));return;}`;

export class Burn {
  constructor(canvas) { this.c = canvas; this.soft = canvas.dataset.burn === 'soft'; this.long = this.soft ? 400 : 740; this.sum = 0; this.n = 0; }
  // The context stays with its canvas, so mounting again can pick it up
  start() {
    if (this.failed) return false; const c = this.c; if (c.burnGl && !c.burnGl.gl.isContextLost()) { this.gl = c.burnGl.gl; this.u = c.burnGl.u; return true; }
    const gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl || gl.isContextLost()) { this.failed = !gl; return false; }
    const S = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(x)); return x; };
    const P = gl.createProgram(); gl.attachShader(P, S(gl.VERTEX_SHADER, VS)); gl.attachShader(P, S(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { this.failed = true; return false; } gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const a = gl.getAttribLocation(P, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    noiseTexture(gl); this.u = {}; ['uT', 'uAsp', 'uP', 'uDir', 'uS'].forEach((n) => { this.u[n] = gl.getUniformLocation(P, n); });
    c.addEventListener('webglcontextrestored', () => { c.burnGl = null; }); c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.gl = null; });
    this.gl = gl; c.burnGl = { gl, u: this.u }; return true;
  }
  /** Compile and draw once ahead of time, so the first scroll does not wait for it. */
  warm() { if (this.start()) this.draw(0, 0, 0, 0); }
  draw(p, speed, T, ms) {
    if (!this.gl && !this.start()) return false; const gl = this.gl, u = this.u, c = this.c, box = c.parentElement, w = box.offsetWidth, h = box.offsetHeight;
    // Only change sharpness between burns: doing it halfway would show as a hitch
    if (ms > 0 && ms < 120) { this.sum += ms; this.n++; } if ((p <= 0 || p >= 1) && this.n > 20) { if (this.sum / this.n > 21) this.long = Math.max(this.soft ? 260 : 560, this.long * .85); this.sum = this.n = 0; }
    const k = this.long / Math.max(w, h), W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    gl.viewport(0, 0, W, H); gl.uniform1f(u.uT, T); gl.uniform1f(u.uAsp, w / h); gl.uniform1f(u.uP, p); gl.uniform1f(u.uDir, this.soft ? -1 : 1); gl.uniform1f(u.uS, speed); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); return true;
  }
}

// One noise picture holds a whole 3D volume: each channel is a neighbouring slice
export function noiseTexture(gl) {
  const N = 256, G = new Uint8Array(N * N), D = new Uint8Array(N * N * 4); let h = 7; for (let i = 0; i < N * N; i++) { h = (h * 1664525 + 1013904223) >>> 0; G[i] = h >>> 24; } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; D[i * 4 + 1] = G[i]; D[i * 4] = G[((y + 239) % N) * N + (x + 37) % N]; D[i * 4 + 3] = 255; }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, D); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]].forEach((x) => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]));
}
