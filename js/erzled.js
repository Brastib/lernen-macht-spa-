// Erzbomber – Leuchtschriften (ab 5.2): alle Texte liegen in einer kleinen Textur, eine Zeile je Schild. Gewechselt wird alle paar Sekunden.
export function createLed(gl, prog, { m4 }) {
  const BW = 128, BH = 16, UB = ['u1n', 'u1e', 'u1s', 'u1w', 'u2n', 'u2b'], Z = ['bus', 'kino', 'apo', 'halt', 'amt', ...UB], TX = {
    bus: ['1 ZENTRUM', '1 ÜBER MARKT', '1 HAUPTBAHNHOF', 'BITTE FESTHALTEN'], kino: ['HEUTE: DAS LOCH', '20:15 BOMBENSTIMMUNG', 'DAS LOCH 2: TIEFER', 'POPCORN MIT ERZ', 'MITTWOCH KINOTAG'],
    halt: ['LINIE 1: ZENTRUM', 'NICHT DRÄNGELN', 'MÜLL IN DEN EIMER'], amt: ['SCHON BEZAHLT?', 'WIR SEHEN DICH', 'BELEGE BEREIT!', 'NACHTRUHE GILT'] };
  const cv = document.createElement('canvas'); cv.width = BW; cv.height = BH * Z.length; const c = cv.getContext('2d', { willReadFrequently: true }); let P = null, tex = null, alt = '';
  const farbe = { bus: [255, 178, 40], kino: [255, 232, 150], apo: [90, 255, 130], halt: [255, 178, 40], amt: [255, 74, 46] }; for (const k of UB) farbe[k] = [255, 178, 40];
  function male(o) {
    const n = Math.floor(o.zeit / 3.6), h = (o.p * 24 + 6) % 24, uhr = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor(h * 60 % 60 / 10) * 10).padStart(2, '0'), T = Z.map((k, i) => (UB.includes(k) ? (o.bahn && o.bahn[k]) || '' : k === 'apo' ? [uhr, o.zu ? 'GESCHLOSSEN' : 'GEÖFFNET', 'GUTE BESSERUNG'][n % 3] : n % 5 === 4 && k !== 'kino' && k !== 'amt' ? uhr : TX[k][(n + i) % TX[k].length])), s = T.join('|'); if (s === alt) return; alt = s;
    c.fillStyle = '#000'; c.fillRect(0, 0, BW, cv.height); c.textAlign = 'center'; c.textBaseline = 'middle'; T.forEach((t, i) => { let g = 15; do { c.font = g + 'px "Jersey 15", "Arial Narrow", sans-serif'; g--; } while (c.measureText(t).width > BW - 6 && g > 7); c.fillStyle = '#fff'; c.fillText(t, BW / 2, i * BH + BH / 2 + 1); });
    const im = c.getImageData(0, 0, BW, cv.height), d = im.data; for (let y = 0; y < cv.height; y++) for (let x = 0; x < BW; x++) { const q = (y * BW + x) * 4, on = d[q] > 95, f = farbe[Z[Math.floor(y / BH)]]; for (let k = 0; k < 3; k++) d[q + k] = on ? f[k] : 14 + f[k] * 0.045; d[q + 3] = 255; }
    c.putImageData(im, 0, 0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D);
  }
  return { texte: () => alt, draw(L, o) {
    if (!L.length) return; if (!P) {
      P = prog(gl, `#version 300 es
uniform mat4 uVP; uniform mat4 uM; uniform vec4 uS; out vec2 vT; out vec2 vQ; out vec3 vW;
void main(){ vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1)); vQ=q; vT=vec2(q.x,uS.z+(1.-q.y)*uS.w); vec4 w=uM*vec4((q.x-.5)*uS.x,(q.y-.5)*uS.y,0.,1.); vW=w.xyz; gl_Position=uVP*w; }`, `#version 300 es
precision highp float; in vec2 vT; in vec2 vQ; in vec3 vW; uniform sampler2D uT; uniform vec3 uEye; uniform vec3 uFog; uniform vec2 uFogR; uniform vec2 uN; out vec4 o;
void main(){ vec3 c=texture(uT,vT).rgb; vec2 g=fract(vQ*uN)-.5; float fw=max(fwidth(vQ.x*uN.x),fwidth(vQ.y*uN.y)), p=mix(1.,1.-smoothstep(.36,.5,length(g)),1.-smoothstep(.25,.7,fw)); c*=.35+.75*p; float f=clamp((distance(vW,uEye)-uFogR.x)/(uFogR.y-uFogR.x),0.,1.); o=vec4(mix(c,uFog,f*f*.6),1.); }`);
      P.vao = gl.createVertexArray(); tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [['MIN_FILTER', 'LINEAR_MIPMAP_LINEAR'], ['MAG_FILTER', 'NEAREST'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    }
    const u = P.u; gl.useProgram(P.p); gl.activeTexture(gl.TEXTURE0); male(o); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.uT, 0); gl.uniformMatrix4fv(u.uVP, false, o.vp); gl.uniform3fv(u.uEye, o.eye); gl.uniform3fv(u.uFog, o.fog); gl.uniform2fv(u.uFogR, o.fogR); gl.uniform2f(u.uN, BW, BH); gl.bindVertexArray(P.vao);
    for (const [M, w, h, k] of L) { gl.uniformMatrix4fv(u.uM, false, M); gl.uniform4f(u.uS, w, h, Z.indexOf(k) / Z.length, 1 / Z.length); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, null);
  } };
}
