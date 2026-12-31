/* The cloudy fire round the whole solar system, moving. As the system flies on, a solar wind meets it at the
   right, presses the fire back round its sides and carries it off behind.
   The picture (Solarium's tools/logo.py) is drawn along that wind: each spot shows what was a little upstream. Before
   it has gone too far another copy, half a round behind, fades in for it, so it streams on without an end.
   Without WebGL the picture itself stays. colors([main, secondary, accent]) gives it others, and colors(null) its own. */
function moveFire(img, awake = () => true){
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches; // then it's drawn once, and stands
  let tint = null, stale = true;
  const c = document.createElement("canvas"), box = img.parentNode, KEEP = {alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: "low-power"};
  c.setAttribute("aria-hidden", "true");
  const code = `precision highp float; varying vec2 uv; uniform sampler2D fire; uniform float t, own; uniform vec3 main_, second, accent;
    const float R = .74, W = .92;
    float hash(vec2 p){ p = fract(p * vec2(127.34, 311.71)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    vec2 wind(vec2 p){ // parts in front, runs along the sides, closes behind; the same as in Solarium's tools/logo.py
      float r = max(length(p), .001), q = min(R * R / (max(r, R) * max(r, R)), 1.); vec2 n = p / r;
      vec2 w = -W * (1. - q) * n.x * n + W * (1. + q) * n.y * vec2(-n.y, n.x); float lee = .5 * (1. - smoothstep(-.7, .05, n.x));
      return w * (1. - lee) - vec2(W * lee, 0) + n * .16 * exp(-max(r - R, 0.) * 4.5);
    }
    vec2 from(vec2 p, vec2 w, float s){ // where the fire here was a moment ago: round the bend, not straight across it
      float r = max(length(p), .001); vec2 n = p / r; float turn = -dot(w, vec2(-n.y, n.x)) / r * s, c = cos(turn), d = sin(turn);
      return (vec2(c * n.x - d * n.y, d * n.x + c * n.y) * (r - dot(w, n) * s) + vec2(1.03, 1)) * .5;
    }
    void main(){
      vec2 p = uv * 2. - 1. - vec2(.03, 0), w = wind(p); w = wind(p - w * .05); // bent along its way
      float at = t * .17 + noise(p * 2.6) * .8, a = fract(at), b = fract(at + .5), m = abs(2. * a - 1.);
      vec2 lick = (vec2(noise(p * 8. - w * t * .5), noise(p * 8. + 40. - w * t * .5)) - .5) * .016; // flames never lie still
      vec4 one = texture2D(fire, lick + from(p, w, (a - .5) * .23)), two = texture2D(fire, lick + from(p, w, (b - .5) * .23));
      float gust = mix(noise((p - w * a * .55) * 6.5 + floor(at) * 7.), noise((p - w * b * .55) * 6.5 + floor(at + .5) * 7. + 3.5), m);
      float fine = mix(noise((p - w * a * .45) * 17.), noise((p - w * b * .45) * 17. + 9.), m);
      vec4 c = mix(one, two, m) * (.42 + .95 * gust + .28 * fine);
      if (own > .5) { // the same fire in other colors: what is dark blue in the picture, what burns light blue, and what is purple
        float l = max(c.r, max(c.g, c.b)); vec3 h = c.rgb / max(l, .001);
        float purple = max(smoothstep(-.02, .28, h.r - h.g), .8 * smoothstep(.60, .82, noise(p * 2.7 + 11. - w * t * .05)));
        c.rgb = mix(mix(main_, second, smoothstep(.27, .74, h.g) * smoothstep(.05, .42, l)), accent, purple) * l;
      }
      gl_FragColor = c / max(1., max(c.a, max(c.r, max(c.g, c.b)))); // bright, but still blue
    }`;
  let g, u, on = false, last = 0, seen = true, began = performance.now();
  function make(){
    g = c.getContext("webgl", KEEP); if (!g) return false;
    const p = g.createProgram(), add = (type, s) => { const x = g.createShader(type); g.shaderSource(x, s); g.compileShader(x); g.attachShader(p, x); };
    add(g.VERTEX_SHADER, "attribute vec2 v; varying vec2 uv; void main(){ uv = vec2(v.x, 1. - v.y); gl_Position = vec4(v * 2. - 1., 0, 1); }"); add(g.FRAGMENT_SHADER, code); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) return false;
    g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    const v = g.getAttribLocation(p, "v"); g.enableVertexAttribArray(v); g.vertexAttribPointer(v, 2, g.FLOAT, false, 0, 0);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
    for (const [k, x] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, x);
    u = Object.fromEntries(["t", "own", "main_", "second", "accent"].map(n => [n, g.getUniformLocation(p, n)])); stale = true; return true;
  }
  function fit(){ // soft as smoke is, it needs only part of the screen's dots
    const w = img.offsetWidth || parseFloat(img.style.width), h = img.offsetHeight || parseFloat(img.style.height); if (!w || !h) return;
    c.style.width = img.style.width; c.style.height = img.style.height; const k = Math.min(1, 1100 / Math.max(w, h)); c.width = Math.round(w * k); c.height = Math.round(h * k); stale = true;
  }
  function draw(now){
    if (!on) return; requestAnimationFrame(draw);
    if (now - last < 32 || document.hidden || !seen || !awake() || still && !stale) return; // thirty times a second, and only while it's looked at
    last = now; g.viewport(0, 0, c.width, c.height); g.uniform1f(u.t, still ? 23.7 : (now - began) / 1000 % 3600); g.uniform1f(u.own, tint ? 1 : 0);
    if (tint) ["main_", "second", "accent"].forEach((n, i) => g.uniform3f(u[n], ...[1, 3, 5].map(k => parseInt(tint[i].slice(k, k + 2), 16) / 255))); stale = false; g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
  const start = () => { if (!make()) return; fit(); if (!c.isConnected) img.after(c); on = true; img.style.visibility = "hidden"; requestAnimationFrame(draw); };
  c.addEventListener("webglcontextlost", e => { e.preventDefault(); on = false; img.style.visibility = ""; });
  c.addEventListener("webglcontextrestored", start);
  new IntersectionObserver(e => seen = e[e.length - 1].isIntersecting).observe(box.parentNode);
  new MutationObserver(fit).observe(img, {attributes: true, attributeFilter: ["style"]});
  img.decode().then(start, () => {});
  return {colors: list => { tint = list; stale = true; }};
}
