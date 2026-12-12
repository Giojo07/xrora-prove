/* XRORA — prova di concept.
 * Cielo con aurora in WebGL che reagisce a mouse e inclinazione del telefono,
 * montagne su più piani, notte che diventa alba con lo scorrimento. */
(() => {
  const root = document.documentElement;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---------------- Cielo WebGL ---------------- */
  const canvas = document.getElementById("sky");
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  let uni = null;
  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  if (gl) {
    const vs = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
    const fs = `precision mediump float;
uniform vec2 r;uniform float t;uniform float dawn;uniform vec2 m;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
vec3 curtain(vec2 uv,float off,float sp,vec3 col,float hgt){
 float x=uv.x*1.3+off+t*sp*.6;
 float wave=(fbm(vec2(x*1.1,t*sp))-.5)*.5+(m.x-.5)*.16*(1.-uv.y);
 float d=uv.y-(hgt+wave);
 float edge=exp(-d*d*140.);
 float rays=pow(fbm(vec2(x*14.,t*sp*2.2)),3.)*2.6;
 float tall=smoothstep(-.01,.04,d)*exp(-max(d,0.)*5.5);
 float fold=.55+.45*sin(x*6.+fbm(vec2(x*2.,t*.05))*6.);
 return col*(edge*.55+tall*rays)*fold;
}
void main(){
 vec2 uv=gl_FragCoord.xy/r; float asp=r.x/r.y; vec2 q=vec2(uv.x*asp,uv.y);
 vec3 nightTop=vec3(.012,.02,.045), nightLow=vec3(.02,.06,.08);
 vec3 dawnTop=vec3(.07,.12,.28), dawnLow=vec3(.98,.62,.42);
 vec3 sky=mix(mix(nightLow,nightTop,smoothstep(.2,1.,uv.y)), mix(dawnLow,dawnTop,smoothstep(.25,.95,uv.y)), dawn);
 vec2 cell=floor(q*420.);
 float st=step(.9965,h(cell))*smoothstep(.35,.9,uv.y);
 st*=.6+.4*sin(t*2.+h(cell)*40.);
 sky+=st*(1.-dawn)*.9;
 vec3 a=vec3(0.);
 a+=curtain(q,0.,.05,vec3(.30,1.,.70),.52);
 a+=curtain(q,3.7,.035,vec3(.25,.85,1.),.60)*.7;
 a+=curtain(q,8.1,.028,vec3(.62,.48,1.),.70)*.6;
 a*=(1.-dawn*.85)*smoothstep(.32,.5,uv.y)*smoothstep(1.05,.78,uv.y);
 vec3 col=sky+a*.7;
 col+=vec3(.1,.35,.3)*exp(-pow((uv.y-.34)*7.,2.))*(.35+dawn*.6);
 col=1.-exp(-col*1.35);
 gl_FragColor=vec4(col,1.);
}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      uni = { r: gl.getUniformLocation(prog, "r"), t: gl.getUniformLocation(prog, "t"), dawn: gl.getUniformLocation(prog, "dawn"), m: gl.getUniformLocation(prog, "m") };
    }
  }
  if (!uni) canvas.style.background = "radial-gradient(80% 60% at 50% 30%, #0e3b36, #04060b 70%)";

  const resize = () => {
    const scale = Math.min(devicePixelRatio || 1, 1.5) * (innerWidth < 760 ? 0.5 : 0.6);
    canvas.width = Math.round(innerWidth * scale);
    canvas.height = Math.round(innerHeight * scale);
    if (uni) { gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(uni.r, canvas.width, canvas.height); }
  };
  resize();
  addEventListener("resize", resize);

  addEventListener("pointermove", (e) => { pointer.tx = e.clientX / innerWidth; pointer.ty = e.clientY / innerHeight; }, { passive: true });
  addEventListener("deviceorientation", (e) => {
    if (e.gamma == null) return;
    pointer.tx = clamp(0.5 + e.gamma / 60); pointer.ty = clamp(0.5 + (e.beta - 45) / 90);
  }, { passive: true });

  /* ---------------- Montagne ---------------- */
  const ridges = document.querySelector(".ridges");
  const layers = [
    { amp: 0.5, base: 0.42, fill: "#0a1a22", stroke: "rgba(100,255,191,.35)", depth: 0.15, seed: 3 },
    { amp: 0.45, base: 0.55, fill: "#07121a", stroke: "rgba(77,225,255,.25)", depth: 0.3, seed: 7 },
    { amp: 0.4, base: 0.68, fill: "#050c12", stroke: "rgba(169,139,255,.22)", depth: 0.55, seed: 11 },
    { amp: 0.3, base: 0.82, fill: "#03070b", stroke: "rgba(238,243,241,.12)", depth: 0.9, seed: 19 },
  ];
  const rand = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const ridgeEls = layers.map((L) => {
    const r = rand(L.seed * 977);
    let y = L.base * 100;
    let d = "M0 100 L0 " + y.toFixed(1);
    for (let x = 0; x <= 100; x += 2.5 + r() * 4) {
      y = clamp(y + (r() - 0.5) * 34 * L.amp, (L.base - L.amp * 0.6) * 100, (L.base + 0.1) * 100);
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    d += " L100 " + y.toFixed(1) + " L100 100 Z";
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.innerHTML = `<path d="${d}" fill="${L.fill}" stroke="${L.stroke}" stroke-width=".25" vector-effect="non-scaling-stroke"/>`;
    ridges.append(svg);
    return { svg, L };
  });

  /* ---------------- Scorrimento ---------------- */
  const track = document.querySelector("[data-track]");
  const aree = document.getElementById("aree");
  const valli = [...document.querySelectorAll(".valle")];
  const trail = document.getElementById("metodo");
  const trailPath = document.querySelector("[data-trail]");
  const stops = [...document.querySelectorAll(".stops li")];
  let p = 0, dawn = 0;

  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    p = clamp(scrollY / max);
    dawn = smooth(0.8, 0.99, p);
    root.style.setProperty("--p", p.toFixed(4));
    root.style.setProperty("--dawn", dawn.toFixed(4));

    if (innerWidth > 760) {
      const ra = aree.getBoundingClientRect();
      const k = clamp(-ra.top / (ra.height - innerHeight));
      const dist = track.scrollWidth - innerWidth;
      track.style.transform = `translate3d(${-k * dist}px,0,0)`;
      valli.forEach((v) => {
        const b = v.getBoundingClientRect();
        const c = 1 - Math.abs((b.left + b.width / 2) / innerWidth - 0.5) * 1.6;
        v.style.setProperty("--v", clamp(c).toFixed(3));
      });
    }
    const rt = trail.getBoundingClientRect();
    const tk = clamp((innerHeight * 0.75 - rt.top) / (rt.height * 0.75));
    trailPath.style.setProperty("--t", tk.toFixed(3));
    stops.forEach((s, i) => {
      const on = innerWidth <= 760 ? s.getBoundingClientRect().top < innerHeight * 0.85 : tk > i / stops.length + 0.08;
      s.classList.toggle("on", on);
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  /* Il manifesto entra con una tendina quando arriva sullo schermo. */
  const say = document.querySelector("[data-say]");
  new IntersectionObserver((es, io) => es.forEach((e) => { if (e.isIntersecting) { say.classList.add("on"); io.disconnect(); } }), { threshold: 0.3 }).observe(say.parentElement);

  /* Pulsanti magnetici. */
  if (matchMedia("(pointer: fine)").matches && !reduce) {
    document.querySelectorAll("[data-magnet]").forEach((b) => {
      b.addEventListener("pointermove", (e) => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`; });
      b.addEventListener("pointerleave", () => { b.style.transform = ""; });
    });
  }

  /* ---------------- Ciclo ---------------- */
  let visible = true;
  document.addEventListener("visibilitychange", () => { visible = !document.hidden; if (visible) requestAnimationFrame(frame); });
  const t0 = performance.now();
  function frame(now) {
    if (!visible) return;
    pointer.x += (pointer.tx - pointer.x) * 0.05;
    pointer.y += (pointer.ty - pointer.y) * 0.05;
    const t = reduce ? 20 : (now - t0) / 1000;
    if (uni) { gl.uniform1f(uni.t, t); gl.uniform1f(uni.dawn, dawn); gl.uniform2f(uni.m, pointer.x, pointer.y); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    ridgeEls.forEach(({ svg, L }) => {
      const mx = (pointer.x - 0.5) * -40 * L.depth;
      const sy = p * 120 * L.depth - dawn * 40 * L.depth;
      svg.style.transform = `translate3d(${mx}px,${sy}px,0)`;
    });
    if (!reduce) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
