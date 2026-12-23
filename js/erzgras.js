// Erzbomber – Grasbüschel (ab 4.0): ein Zeichenaufruf, Halme entstehen im Shader aus der Eckennummer. Wind und Ausweichen rechnet die Grafikkarte.
export const grasProg = (gl, prog, sh) => prog(gl, `#version 300 es
layout(location=0) in vec4 aB; layout(location=1) in vec4 aF; uniform mat4 uVP; uniform float uTime; uniform vec2 uP[12]; uniform sampler2D uGh; uniform vec4 uGr; out vec3 vC; out vec3 vW;
void main(){ int b=gl_VertexID/3, k=gl_VertexID%3; float r=aB.w*6.283+float(b)*2.4, q=fract(aB.w*17.+float(b)*.37), gh=textureLod(uGh,(aB.xz-uGr.xy)*uGr.zw,0.).r, h=aF.w*(.6+.6*q)*(.22+1.35*gh)*step(.002,gh); vec2 d=vec2(cos(r),sin(r));
 vec3 p=vec3(aB.x,aB.y,aB.z)+vec3(d.x,0.,d.y)*(.05+.13*q); float y=k==2?1.:0.; p.xz+=vec2(-d.y,d.x)*(k==0?-.05:k==1?.05:0.); p.y+=y*h;
 float bo=max(0.,sin(uTime*.23+aB.x*.02))*.8+.2, w=(sin(uTime*1.9+aB.x*.35+aB.z*.22)+.4*sin(uTime*4.1+aB.w*30.))*.09*bo; p.x+=y*(w+d.x*.1); p.z+=y*(w*.6+d.y*.1);
 for(int i=0;i<12;i++){ vec2 v=aB.xz-uP[i]; float l=length(v); if(l<1.1) { float f=(1.1-l)/1.1; p.xz+=y*v/max(l,.05)*f*.42; p.y-=y*h*f*.55; } }
 vC=aF.rgb*(.86+.3*y)*mix(vec3(1.16,1.12,1.),vec3(1.),gh); vW=p; gl_Position=uVP*vec4(p,1.); }`, `#version 300 es
precision highp float; in vec3 vC; in vec3 vW; ${sh}
uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uEye; uniform sampler2D uLm; uniform vec4 uLr; uniform float uNi; out vec4 o;
void main(){ vec3 l=uNi>0.?texture(uLm,(vW.xz-uLr.xy)*uLr.z).rgb*2.*uNi:vec3(0.); vec3 c=grade(vC,lightOf(.8,uSt>.01?shadowAt(vW+vec3(0.,.1,0.)):0.,.62))+vC*l; float f=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); o=vec4(mix(c,uFog,f*f*.92),1.); }`);

export function grasBau(gl, G, o) {   // nur auf echter Wiese, nie unter Häusern, Wegen oder Möbeln; am Rand etwas höher
  const { W, D, foot, corn, rnd } = o, A = new Float32Array(o.n * 8); let n = 0; const solid = foot.filter((f) => !/^(tree|bush|flower|lamp|cloud)/.test(f.k));
  const cells = new Map(), key = (x, z) => Math.floor(x / 12) + ',' + Math.floor(z / 12); for (const f of solid) { if (f.x1 < -60 || f.x0 > W + 60 || f.z1 < -60 || f.z0 > D + 60) continue; for (let x = Math.floor((f.x0 - 1) / 12); x <= Math.floor((f.x1 + 1) / 12); x++) for (let z = Math.floor((f.z0 - 1) / 12); z <= Math.floor((f.z1 + 1) / 12); z++) { const k = x + ',' + z; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(f); } }
  const free = (x, z) => o.surf(W, D, x, z) === 'grass' && !(cells.get(key(x, z)) || []).some((f) => x > f.x0 - 0.25 && x < f.x1 + 0.25 && z > f.z0 - 0.25 && z < f.z1 + 0.25) && !corn.some((c, i) => Math.abs(x - c[0]) < (i === 0 || i === 3 ? 5.4 : 9.2) && Math.abs(z - c[1]) < (i === 0 || i === 3 ? 5.4 : c[2] + 0.2)) && !(z > D + 59.5 && z < D + 69);
  for (let i = 0; n < o.n && i < o.n * 4; i += 1) {
    const cx = -62 + rnd(i * 1.13) * (W + 124), cz = -62 + rnd(i * 2.37) * (D + 124); if (!free(cx, cz)) continue; const m = 2 + Math.floor(rnd(i * 4.1) * 5);   // kleine Gruppen statt gleichmäßiger Teppich
    for (let k = 0; k < m && n < o.n; k++) { const x = cx + (rnd(i + k * 7.7) - 0.5) * 2.2, z = cz + (rnd(i + k * 9.1) - 0.5) * 2.2; if (!free(x, z)) continue; const q = rnd(i * 3.3 + k), e = free(x + 0.8, z) && free(x - 0.8, z) && free(x, z + 0.8) && free(x, z - 0.8) ? 0 : 0.12; A.set([x, o.G - 0.02, z, rnd(i * 5.9 + k * 1.7), 0.36 + q * 0.12, 0.62 + q * 0.14, 0.24 + q * 0.06, 0.16 + q * 0.16 + e], n++ * 8); }
  }
  if (!G.vao) { G.vao = gl.createVertexArray(); G.vb = gl.createBuffer(); } gl.bindVertexArray(G.vao); gl.bindBuffer(gl.ARRAY_BUFFER, G.vb); gl.bufferData(gl.ARRAY_BUFFER, A.subarray(0, n * 8), gl.STATIC_DRAW);
  for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); G.n = n;
}
