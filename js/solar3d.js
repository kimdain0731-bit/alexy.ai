/* =========================================
   Alexy 과학 탐구실 - 태양계 3D (Three.js r147)
   - 행성 무늬는 그림 파일 없이 코드로 직접 그려요.
   - 크기·거리는 보기 좋게 줄이고, 공전 빠르기 비율은 실제와 같아요.
   ========================================= */
(function () {
  'use strict';

  const box = document.getElementById('space3d');
  if (!box) return;
  const loading = document.getElementById('space-loading');

  function fail(msg) {
    loading.textContent = msg;
    loading.classList.add('error');
    loading.hidden = false;
  }

  if (typeof THREE === 'undefined' || !THREE.OrbitControls) {
    fail('3D 화면을 불러오지 못했어요. 인터넷에 연결되어 있는지 확인해 주세요.');
    return;
  }

  /* ---------- 1. 기본 준비: 화면, 카메라, 조작 ---------- */
  const canvas = document.getElementById('space-canvas');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  } catch (e) {
    fail('이 브라우저에서는 3D 화면을 볼 수 없어요. (WebGL 미지원)');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x020a07, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 6000);
  const HOME_POS = new THREE.Vector3(0, 120, 225);
  const ORIGIN = new THREE.Vector3(0, 0, 0);
  camera.position.copy(HOME_POS);

  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 1.5;
  controls.maxDistance = 700;

  // 빛 번짐(Bloom) 효과: 태양과 별이 은은하게 빛나요
  let composer = null;
  if (THREE.EffectComposer && THREE.RenderPass && THREE.UnrealBloomPass && THREE.ShaderPass) {
    composer = new THREE.EffectComposer(renderer);
    composer.addPass(new THREE.RenderPass(scene, camera));
    composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), 1.1, 0.55, 0.62));
  }

  /* ---------- 2. 그림 도구: 캔버스로 무늬 만들기 ---------- */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = maxAniso;
    return t;
  }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) {
    return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')';
  }
  // 가로로 이어지게(구에 감쌌을 때 이음새가 없게) 원 그리기
  function blob(g, x, y, rx, ry, w) {
    [x, x - w, x + w].forEach(function (px) {
      g.beginPath();
      g.ellipse(px, y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    });
  }

  // 암석 행성 무늬
  function rockyTex(base, shades, opts) {
    opts = opts || {};
    return canvasTex(1024, 512, function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        g.globalAlpha = rand(0.04, 0.2);
        g.fillStyle = shades[i % shades.length];
        const r = rand(2, 26);
        blob(g, rand(0, w), rand(0, h), r, r * rand(0.6, 1), w);
      }
      if (opts.craters) {
        for (let i = 0; i < 260; i++) {
          const x = rand(0, w), y = rand(h * 0.08, h * 0.92), r = rand(2, 12);
          g.globalAlpha = 0.35; g.fillStyle = 'rgba(0,0,0,0.5)'; blob(g, x, y, r, r, w);
          g.globalAlpha = 0.25; g.fillStyle = 'rgba(255,255,255,0.6)'; blob(g, x - r * 0.25, y - r * 0.25, r * 0.7, r * 0.7, w);
        }
      }
      if (opts.caps) {
        g.globalAlpha = 0.9;
        let grad = g.createLinearGradient(0, 0, 0, h * 0.12);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad; g.fillRect(0, 0, w, h * 0.12);
        grad = g.createLinearGradient(0, h, 0, h * 0.9);
        grad.addColorStop(0, '#ffffff'); grad.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = grad; g.fillRect(0, h * 0.9, w, h * 0.1);
      }
      g.globalAlpha = 1;
    });
  }

  // 지구 무늬: 바다 + 대륙 + 극지방 얼음
  function earthTex() {
    return canvasTex(1024, 512, function (g, w, h) {
      const ocean = g.createLinearGradient(0, 0, 0, h);
      ocean.addColorStop(0, '#1b3f73'); ocean.addColorStop(0.5, '#1f5f9e'); ocean.addColorStop(1, '#1b3f73');
      g.fillStyle = ocean; g.fillRect(0, 0, w, h);
      const land = ['#3f7d3a', '#5b8f3f', '#7a8a45', '#a08a55', '#2f6a35'];
      for (let c = 0; c < 16; c++) {
        const cx = rand(0, w), cy = rand(h * 0.18, h * 0.82), spread = rand(30, 110);
        for (let i = 0; i < 90; i++) {
          g.globalAlpha = rand(0.5, 0.95);
          g.fillStyle = land[i % land.length];
          const r = rand(6, 26);
          blob(g, cx + rand(-spread, spread), cy + rand(-spread, spread) * 0.6, r, r * 0.8, w);
        }
      }
      g.globalAlpha = 0.95; g.fillStyle = '#f2f7ff';
      g.fillRect(0, 0, w, h * 0.06); g.fillRect(0, h * 0.94, w, h * 0.06);
      g.globalAlpha = 1;
    });
  }

  // 지구 구름 (투명)
  function cloudTex() {
    return canvasTex(1024, 512, function (g, w, h) {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 1400; i++) {
        g.globalAlpha = rand(0.03, 0.12);
        const r = rand(6, 30);
        blob(g, rand(0, w), rand(h * 0.08, h * 0.92), r * 2.2, r * 0.7, w);
      }
      g.globalAlpha = 1;
    });
  }

  // 가스 행성 줄무늬
  function bandTex(colors, opts) {
    opts = opts || {};
    const rgb = colors.map(hexToRgb);
    return canvasTex(1024, 512, function (g, w, h) {
      const bands = opts.bands || 10;
      for (let y = 0; y < h; y++) {
        const t = y / h;
        const k = Math.sin(t * Math.PI * bands + Math.sin(t * 31) * 0.8) * 0.5 + 0.5;
        const f = k * (rgb.length - 1);
        const i = Math.min(rgb.length - 2, Math.floor(f));
        g.fillStyle = mix(rgb[i], rgb[i + 1], f - i);
        g.fillRect(0, y, w, 1);
      }
      // 흐르는 구름 결
      for (let i = 0; i < 900; i++) {
        g.globalAlpha = rand(0.03, opts.soft ? 0.06 : 0.12);
        g.fillStyle = colors[i % colors.length];
        const r = rand(4, 18);
        blob(g, rand(0, w), rand(0, h), r * rand(3, 7), r * 0.5, w);
      }
      if (opts.spot) {
        g.globalAlpha = 0.85; g.fillStyle = opts.spot;
        blob(g, w * 0.62, h * 0.64, 38, 20, w);
        g.globalAlpha = 0.5; g.fillStyle = '#ffffff';
        blob(g, w * 0.62, h * 0.64, 22, 10, w);
      }
      g.globalAlpha = 1;
    });
  }

  // 태양 표면
  function sunTex() {
    return canvasTex(1024, 512, function (g, w, h) {
      g.fillStyle = '#ffb02e'; g.fillRect(0, 0, w, h);
      const shades = ['#fff3b0', '#ff8a1a', '#ffd257', '#ff6a00'];
      for (let i = 0; i < 3500; i++) {
        g.globalAlpha = rand(0.05, 0.25);
        g.fillStyle = shades[i % shades.length];
        const r = rand(2, 14);
        blob(g, rand(0, w), rand(0, h), r, r, w);
      }
      g.globalAlpha = 1;
    });
  }

  // 고리 무늬 (가로 한 줄 = 안쪽 → 바깥쪽)
  function ringTex(color, gaps, strength) {
    const c = hexToRgb(color);
    return canvasTex(1024, 4, function (g, w, h) {
      for (let x = 0; x < w; x++) {
        const t = x / w;
        let a = (0.35 + 0.55 * Math.abs(Math.sin(t * 40) * Math.sin(t * 13 + 1))) * strength;
        gaps.forEach(function (gp) { if (Math.abs(t - gp[0]) < gp[1]) a *= 0.08; });
        if (t < 0.03 || t > 0.97) a *= 0.3;
        const shade = 0.75 + 0.25 * Math.sin(t * 70);
        g.fillStyle = 'rgba(' + c.map(function (v) { return Math.round(v * shade); }).join(',') + ',' + a.toFixed(3) + ')';
        g.fillRect(x, 0, 1, h);
      }
    });
  }

  // 둥근 빛 (별, 태양 빛무리, 성운)
  function glowTex(inner, outer) {
    return canvasTex(256, 256, function (g, w, h) {
      const grad = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      grad.addColorStop(0, inner || 'rgba(255,255,255,1)');
      grad.addColorStop(0.25, inner || 'rgba(255,255,255,0.6)');
      grad.addColorStop(1, outer || 'rgba(255,255,255,0)');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    });
  }
  const softDot = glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');

  /* ---------- 3. 우주 배경: 별, 은하수, 성운 ---------- */
  function gauss() { return (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; }

  function makeStars(count, rMin, rMax, size, band) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = [[1, 1, 1], [0.8, 0.9, 1], [1, 0.95, 0.8], [0.75, 1, 0.85]];
    for (let i = 0; i < count; i++) {
      const r = rand(rMin, rMax);
      let x, y, z;
      if (band) {
        const a = Math.random() * Math.PI * 2;
        x = Math.cos(a) * r; z = Math.sin(a) * r; y = gauss() * band;
      } else {
        const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
        x = s * Math.cos(a) * r; y = u * r; z = s * Math.sin(a) * r;
      }
      pos.set([x, y, z], i * 3);
      const p = palette[Math.floor(Math.random() * palette.length)];
      const b = rand(0.45, 1);
      col.set([p[0] * b, p[1] * b, p[2] * b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: size, map: softDot, vertexColors: true, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    });
    return new THREE.Points(geo, mat);
  }

  scene.add(makeStars(7000, 900, 1600, 4.2));                 // 흩어진 별
  scene.add(makeStars(1200, 900, 1600, 9));                   // 밝은 별
  const milkyWay = makeStars(14000, 1000, 1700, 3.6, 70);     // 은하수 띠
  milkyWay.rotation.set(1.05, 0, 0.35);
  scene.add(milkyWay);

  // 초록빛 성운
  const nebulaColors = ['rgba(34,197,94,0.9)', 'rgba(16,185,129,0.9)', 'rgba(20,160,160,0.9)', 'rgba(134,239,172,0.9)'];
  for (let i = 0; i < 9; i++) {
    const mat = new THREE.SpriteMaterial({
      map: glowTex(nebulaColors[i % nebulaColors.length], 'rgba(0,0,0,0)'),
      transparent: true, opacity: rand(0.05, 0.12), depthWrite: false, blending: THREE.AdditiveBlending
    });
    const s = new THREE.Sprite(mat);
    const u = rand(-0.5, 0.5), a = Math.random() * Math.PI * 2, d = 1300;
    s.position.set(Math.cos(a) * d * Math.sqrt(1 - u * u), u * d, Math.sin(a) * d * Math.sqrt(1 - u * u));
    s.scale.setScalar(rand(600, 1100));
    scene.add(s);
  }

  /* ---------- 4. 태양 ---------- */
  const SUN_R = 7;
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(SUN_R, 64, 32),
    new THREE.MeshBasicMaterial({ map: sunTex() })
  );
  sun.userData.key = 'sun';
  scene.add(sun);

  const sunGlow1 = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDot, color: 0xffc94d, transparent: true, opacity: 0.85,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  sunGlow1.scale.setScalar(SUN_R * 4.2);
  const sunGlow2 = new THREE.Sprite(new THREE.SpriteMaterial({
    map: softDot, color: 0xff8a1f, transparent: true, opacity: 0.35,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  sunGlow2.scale.setScalar(SUN_R * 9);
  scene.add(sunGlow1, sunGlow2);

  scene.add(new THREE.PointLight(0xfff4e0, 1.7, 0));          // 태양빛 (멀어도 약해지지 않게)
  scene.add(new THREE.AmbientLight(0x29433a, 0.35));          // 밤쪽도 살짝 보이게

  /* ---------- 5. 행성 정보 ---------- */
  const INFO = {
    sun: {
      name: '태양', type: '별 (항성)',
      desc: '태양계 한가운데에서 스스로 빛과 열을 내는 별이에요.',
      facts: [['지름', '지구의 약 109배'], ['표면 온도', '약 5,500°C'], ['질량', '태양계의 약 99.8%'], ['나이', '약 46억 년']]
    },
    mercury: { name: '수성', type: '지구형 행성', desc: '태양에 가장 가깝고 가장 작은 행성이에요.',
      facts: [['태양에서 거리', '약 0.4 AU'], ['공전 기간', '약 88일'], ['자전(하루)', '약 59일'], ['위성', '0개']] },
    venus: { name: '금성', type: '지구형 행성', desc: '두꺼운 구름이 열을 가둬서 가장 뜨거운 행성이에요. 거꾸로 자전해요.',
      facts: [['태양에서 거리', '약 0.7 AU'], ['공전 기간', '약 225일'], ['자전(하루)', '약 243일'], ['위성', '0개']] },
    earth: { name: '지구', type: '지구형 행성', desc: '물과 생명이 있는 우리 행성이에요. 달이 지구 둘레를 돌아요.',
      facts: [['태양에서 거리', '1 AU'], ['공전 기간', '약 365일'], ['자전(하루)', '약 24시간'], ['위성', '1개 (달)']] },
    mars: { name: '화성', type: '지구형 행성', desc: '흙 속 산화철(녹) 때문에 붉게 보이는 행성이에요.',
      facts: [['태양에서 거리', '약 1.5 AU'], ['공전 기간', '약 687일'], ['자전(하루)', '약 24.6시간'], ['위성', '2개']] },
    jupiter: { name: '목성', type: '목성형 행성', desc: '태양계에서 가장 큰 행성이에요. 거대한 폭풍 대적점이 있어요.',
      facts: [['태양에서 거리', '약 5.2 AU'], ['공전 기간', '약 12년'], ['자전(하루)', '약 10시간'], ['위성', '90개 이상']] },
    saturn: { name: '토성', type: '목성형 행성', desc: '얼음과 돌 조각으로 된 멋진 고리를 가진 행성이에요.',
      facts: [['태양에서 거리', '약 9.5 AU'], ['공전 기간', '약 29년'], ['자전(하루)', '약 11시간'], ['위성', '100개 이상']] },
    uranus: { name: '천왕성', type: '목성형 행성', desc: '자전축이 크게 기울어져 옆으로 누운 채 도는 행성이에요.',
      facts: [['태양에서 거리', '약 19 AU'], ['공전 기간', '약 84년'], ['자전(하루)', '약 17시간'], ['위성', '20개 이상']] },
    neptune: { name: '해왕성', type: '목성형 행성', desc: '태양에서 가장 먼 행성이에요. 태양계에서 바람이 가장 세요.',
      facts: [['태양에서 거리', '약 30 AU'], ['공전 기간', '약 165년'], ['자전(하루)', '약 16시간'], ['위성', '10개 이상']] }
  };

  // r: 크기, dist: 태양에서 거리, period: 공전(일), day: 자전(시간), tilt: 자전축 기울기(도)
  const PLANETS = [
    { key: 'mercury', r: 0.55, dist: 15, period: 88, day: 1408, tilt: 0.03,
      tex: function () { return rockyTex('#8e8782', ['#5f5955', '#b5aea8', '#6e6762'], { craters: true }); } },
    // 금성·천왕성은 자전축이 90°보다 크게 기울어져 있어서, 그것만으로 거꾸로 도는 모습이 돼요
    { key: 'venus', r: 0.95, dist: 21, period: 225, day: 5832, tilt: 177.4, atmo: 0xffd9a0,
      tex: function () { return bandTex(['#d9b26f', '#e8cf9a', '#c99a52', '#f0dcb0'], { bands: 6, soft: true }); } },
    { key: 'earth', r: 1.0, dist: 28, period: 365.25, day: 24, tilt: 23.4, atmo: 0x5aa9ff, clouds: true, moon: true,
      tex: earthTex },
    { key: 'mars', r: 0.68, dist: 36, period: 687, day: 24.6, tilt: 25.2, atmo: 0xff9f7a,
      tex: function () { return rockyTex('#b5532c', ['#8a3a1d', '#d27a4a', '#6e2e17', '#c9693b'], { caps: true, craters: true }); } },
    { key: 'jupiter', r: 3.6, dist: 56, period: 4333, day: 9.9, tilt: 3.1,
      tex: function () { return bandTex(['#e3d2b8', '#b08a64', '#efe3cf', '#9c6b48', '#d9b98f'], { bands: 16, spot: '#c4633c' }); } },
    { key: 'saturn', r: 3.0, dist: 76, period: 10759, day: 10.7, tilt: 26.7,
      ring: { inner: 1.3, outer: 2.35, color: '#e3cfa0', gaps: [[0.62, 0.025]], strength: 1 },
      tex: function () { return bandTex(['#ead8aa', '#c9ad7a', '#f4e8c8', '#b89a68'], { bands: 11, soft: true }); } },
    { key: 'uranus', r: 1.9, dist: 94, period: 30687, day: 17.2, tilt: 97.8, atmo: 0xa5f0f5,
      ring: { inner: 1.6, outer: 1.9, color: '#cfe9ee', gaps: [], strength: 0.35 },
      tex: function () { return bandTex(['#9fdde3', '#b9eff1', '#8fd2da'], { bands: 5, soft: true }); } },
    { key: 'neptune', r: 1.85, dist: 110, period: 60190, day: 16.1, tilt: 28.3, atmo: 0x6f9bff,
      tex: function () { return bandTex(['#3a63c9', '#5684e3', '#2b4fa8', '#4a74d6'], { bands: 7, spot: '#1c2f73' }); } }
  ];

  /* ---------- 6. 행성 만들기 ---------- */
  const pickables = [sun];

  // 가장자리가 빛나는 대기
  function atmosphere(r, color) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) } },
      vertexShader: [
        'varying vec3 vN; varying vec3 vV;',
        'void main(){',
        '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        '  vN = normalize(normalMatrix * normal);',
        '  vV = normalize(-mv.xyz);',
        '  gl_Position = projectionMatrix * mv;',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 color; varying vec3 vN; varying vec3 vV;',
        'void main(){',
        '  float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.5);',
        '  gl_FragColor = vec4(color, f * 0.85);',
        '}'
      ].join('\n'),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    return new THREE.Mesh(new THREE.SphereGeometry(r * 1.07, 48, 24), mat);
  }

  // 고리: 안쪽→바깥쪽으로 무늬가 이어지게 UV를 다시 정해요
  function makeRing(inner, outer, tex) {
    const geo = new THREE.RingGeometry(inner, outer, 160, 1);
    const pos = geo.attributes.position, uv = geo.attributes.uv, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      uv.setXY(i, (v.length() - inner) / (outer - inner), 0.5);
    }
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      map: tex, color: 0xd8d2c4, transparent: true, side: THREE.DoubleSide, depthWrite: false
    }));
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  // 궤도선
  function makeOrbit(r) {
    const pts = [];
    for (let i = 0; i <= 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
    }
    return new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.2 })
    );
  }

  const orbitGroup = new THREE.Group();
  scene.add(orbitGroup);

  PLANETS.forEach(function (p) {
    p.start = Math.random() * Math.PI * 2;

    p.pivot = new THREE.Object3D();          // 태양 둘레를 도는 팔
    scene.add(p.pivot);
    p.anchor = new THREE.Object3D();         // 팔 끝 = 행성 자리
    p.anchor.position.x = p.dist;
    p.pivot.add(p.anchor);
    p.tiltGroup = new THREE.Object3D();      // 자전축 기울기
    p.tiltGroup.rotation.z = THREE.MathUtils.degToRad(p.tilt);
    p.anchor.add(p.tiltGroup);

    p.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(p.r, 64, 32),
      new THREE.MeshStandardMaterial({ map: p.tex(), roughness: 0.92, metalness: 0 })
    );
    p.mesh.userData.key = p.key;
    p.tiltGroup.add(p.mesh);
    pickables.push(p.mesh);

    if (p.atmo) p.tiltGroup.add(atmosphere(p.r, p.atmo));

    if (p.clouds) {
      p.cloudMesh = new THREE.Mesh(
        new THREE.SphereGeometry(p.r * 1.02, 64, 32),
        new THREE.MeshStandardMaterial({ map: cloudTex(), transparent: true, depthWrite: false })
      );
      p.tiltGroup.add(p.cloudMesh);
    }

    if (p.ring) {
      p.tiltGroup.add(makeRing(p.r * p.ring.inner, p.r * p.ring.outer,
        ringTex(p.ring.color, p.ring.gaps, p.ring.strength)));
    }

    if (p.moon) {
      p.moonPivot = new THREE.Object3D();
      p.anchor.add(p.moonPivot);
      p.moonMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 32, 16),
        new THREE.MeshStandardMaterial({ map: rockyTex('#9a9a96', ['#6d6d6a', '#bdbdb8'], { craters: true }), roughness: 1 })
      );
      p.moonMesh.position.x = 2.3;
      p.moonPivot.add(p.moonMesh);
    }

    p.orbit = makeOrbit(p.dist);
    orbitGroup.add(p.orbit);
  });

  // 소행성대 (화성과 목성 사이)
  const belt = (function () {
    const n = 3000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(42, 49) + gauss() * 1.2;
      pos.set([Math.cos(a) * r, gauss() * 0.9, Math.sin(a) * r], i * 3);
      const b = rand(0.35, 0.75);
      col.set([b, b * 0.92, b * 0.8], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.45, map: softDot, vertexColors: true, transparent: true, depthWrite: false
    }));
  })();
  scene.add(belt);

  /* ---------- 7. 이름표 ---------- */
  const labelBox = document.getElementById('space-labels');
  const labels = [];
  function addLabel(key, obj, lift) {
    const b = document.createElement('button');
    b.className = 'space-label';
    b.textContent = INFO[key].name;
    b.addEventListener('click', function () { select(key); });
    labelBox.appendChild(b);
    labels.push({ key: key, obj: obj, lift: lift, el: b });
  }
  addLabel('sun', sun, SUN_R + 1.5);
  PLANETS.forEach(function (p) { addLabel(p.key, p.mesh, p.r + 0.8); });

  const tmpV = new THREE.Vector3();
  function updateLabels() {
    if (labelBox.hidden) return;
    const w = box.clientWidth, h = box.clientHeight;
    labels.forEach(function (L) {
      L.obj.getWorldPosition(tmpV);
      tmpV.y += L.lift;
      tmpV.project(camera);
      const show = tmpV.z > -1 && tmpV.z < 1 && Math.abs(tmpV.x) < 1.05 && Math.abs(tmpV.y) < 1.05;
      L.el.style.display = show ? '' : 'none';
      if (show) {
        const x = (tmpV.x * 0.5 + 0.5) * w, y = (-tmpV.y * 0.5 + 0.5) * h;
        L.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
      }
    });
  }

  /* ---------- 8. 선택 · 따라가기 · 정보창 ---------- */
  const infoBox = document.getElementById('space-info');
  const chips = document.querySelectorAll('[data-body]');
  let focusKey = null;
  let mode = 'idle';                         // idle | fly(날아가는 중) | follow(따라가는 중) | home(전체 보기로)
  const lastTarget = new THREE.Vector3();
  const focusPos = new THREE.Vector3();

  function bodyOf(key) {
    if (key === 'sun') return { mesh: sun, r: SUN_R };
    for (let i = 0; i < PLANETS.length; i++) if (PLANETS[i].key === key) return PLANETS[i];
    return null;
  }

  function showInfo(key) {
    const d = INFO[key];
    document.getElementById('info-name').textContent = d.name;
    document.getElementById('info-type').textContent = d.type;
    document.getElementById('info-desc').textContent = d.desc;
    const dl = document.getElementById('info-facts');
    dl.innerHTML = '';
    d.facts.forEach(function (f) {
      const dt = document.createElement('dt'); dt.textContent = f[0];
      const dd = document.createElement('dd'); dd.textContent = f[1];
      dl.append(dt, dd);
    });
    infoBox.hidden = false;
  }

  function markActive(key) {
    chips.forEach(function (c) { c.classList.toggle('active', c.dataset.body === key); });
    labels.forEach(function (L) { L.el.classList.toggle('active', L.key === key); });
    PLANETS.forEach(function (p) { p.orbit.material.opacity = p.key === key ? 0.75 : 0.2; });
  }

  function select(key) {
    if (!bodyOf(key)) return;
    focusKey = key;
    mode = 'fly';
    showInfo(key);
    markActive(key);
  }

  function resetView() {
    focusKey = null;
    mode = 'home';
    infoBox.hidden = true;
    markActive(null);
  }

  chips.forEach(function (c) { c.addEventListener('click', function () { select(c.dataset.body); }); });
  document.getElementById('info-close').addEventListener('click', resetView);
  document.getElementById('btn-reset').addEventListener('click', resetView);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') resetView(); });

  // 사용자가 직접 끌기 시작하면 자동 이동을 멈추고 지금 자리에서 따라가요
  controls.addEventListener('start', function () {
    if (mode === 'fly') mode = focusKey ? 'follow' : 'idle';
    if (mode === 'home') mode = 'idle';
    if (focusKey) bodyOf(focusKey).mesh.getWorldPosition(lastTarget);
  });

  // 화면에서 행성 누르기 (끌기와 구분)
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  let downX = 0, downY = 0;
  function hitTest(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(mouse, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    return hit ? hit.object.userData.key : null;
  }
  canvas.addEventListener('pointerdown', function (e) { downX = e.clientX; downY = e.clientY; });
  canvas.addEventListener('pointerup', function (e) {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;
    const key = hitTest(e);
    if (key) select(key);
  });
  canvas.addEventListener('pointermove', function (e) {
    if (e.buttons) return;
    canvas.classList.toggle('hovering', !!hitTest(e));
  });

  function updateCamera() {
    if (focusKey) {
      const b = bodyOf(focusKey);
      b.mesh.getWorldPosition(focusPos);
      const want = b.r * 4.5 + 3;
      if (mode === 'fly') {
        controls.target.lerp(focusPos, 0.1);
        const off = camera.position.clone().sub(controls.target);
        off.setLength(THREE.MathUtils.lerp(off.length(), want, 0.07));
        camera.position.copy(controls.target).add(off);
        if (controls.target.distanceTo(focusPos) < 0.05 && Math.abs(off.length() - want) < want * 0.03) {
          mode = 'follow';
        }
        lastTarget.copy(focusPos);
      } else if (mode === 'follow') {
        const delta = focusPos.clone().sub(lastTarget);
        camera.position.add(delta);
        controls.target.add(delta);
        lastTarget.copy(focusPos);
      }
    } else if (mode === 'home') {
      controls.target.lerp(ORIGIN, 0.08);
      camera.position.lerp(HOME_POS, 0.06);
      if (camera.position.distanceTo(HOME_POS) < 0.5) mode = 'idle';
    }
  }

  /* ---------- 9. 조작 막대 ---------- */
  let paused = false;
  let daysPerSec = 8;
  const playBtn = document.getElementById('btn-play');
  const speed = document.getElementById('speed');
  const speedOut = document.getElementById('speed-out');

  playBtn.addEventListener('click', function () {
    paused = !paused;
    playBtn.textContent = paused ? '▶ 재생' : '⏸ 멈춤';
  });
  speed.addEventListener('input', function () {
    daysPerSec = Number(speed.value);
    speedOut.textContent = daysPerSec === 0 ? '멈춤' : '1초 = ' + daysPerSec + '일';
  });
  document.getElementById('toggle-orbits').addEventListener('change', function (e) {
    orbitGroup.visible = e.target.checked;
  });
  document.getElementById('toggle-labels').addEventListener('change', function (e) {
    labelBox.hidden = !e.target.checked;
  });

  /* ---------- 10. 크기 맞추기 ---------- */
  function resize() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(box);
  else window.addEventListener('resize', resize);
  resize();

  /* ---------- 11. 움직이기 ---------- */
  const clock = new THREE.Clock();
  let simDays = 0;
  let elapsed = 0;
  let first = true;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    elapsed += dt;
    const run = paused ? 0 : 1;
    const factor = run * daysPerSec / 8;     // 기본 속도(8)일 때 1
    simDays += dt * daysPerSec * run;

    PLANETS.forEach(function (p) {
      p.pivot.rotation.y = p.start + (simDays / p.period) * Math.PI * 2;
      p.anchor.rotation.y = -p.pivot.rotation.y;   // 자전축 방향은 우주에서 그대로
      const spin = Math.sign(p.day) * Math.min(Math.PI * 2 * (24 / Math.abs(p.day)), 14) * 0.15;
      p.mesh.rotation.y += spin * dt * factor;
      if (p.cloudMesh) p.cloudMesh.rotation.y += spin * 1.15 * dt * factor;
      if (p.moonPivot) p.moonPivot.rotation.y = (simDays / 27.3) * Math.PI * 2;
    });
    belt.rotation.y = (simDays / 1700) * Math.PI * 2;
    sun.rotation.y += 0.05 * dt * factor;
    const pulse = 1 + Math.sin(elapsed * 1.6) * 0.03;
    sunGlow1.scale.setScalar(SUN_R * 4.2 * pulse);
    sunGlow2.scale.setScalar(SUN_R * 9 * (2 - pulse));

    updateCamera();
    controls.update();

    if (composer) composer.render(); else renderer.render(scene, camera);
    updateLabels();

    if (first) { first = false; loading.hidden = true; }
  }
  animate();
})();
