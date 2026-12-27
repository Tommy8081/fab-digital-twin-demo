/**
 * Fab 设备自动化 2.5D/3D 数字孪生寻址与监控大屏 — 主引擎
 * - 零构建、极低面数 (<200 tris/设备)、无 GPU 核显稳跑 60 FPS
 * - 100% 浏览器本地加载底图与现场照片，不发起任何外部上传请求
 */
(async function bootstrapFabTwin() {
  const STORAGE_KEY = 'fab_digital_twin_layout_v1';
  const PRESET = window.FAB_TWIN_PRESET;

  // Dynamic import Three.js (uses importmap -> jsDelivr, with unpkg fallback)
  let THREE, OrbitControls;
  try {
    const [tMod, cMod] = await Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js')
    ]);
    THREE = tMod;
    OrbitControls = cMod.OrbitControls;
  } catch (err) {
    console.warn('Primary CDN failed, trying unpkg fallback...', err);
    try {
      const [tMod, cMod] = await Promise.all([
        import('https://unpkg.com/three@0.169.0/build/three.module.js'),
        import('https://unpkg.com/three@0.169.0/examples/jsm/controls/OrbitControls.js')
      ]);
      THREE = tMod;
      OrbitControls = cMod.OrbitControls;
    } catch (err2) {
      document.getElementById('canvas-container').innerHTML =
        '<div style="padding:40px;color:#fecaca;font-family:sans-serif;">' +
        '<h2>Three.js 渲染引擎加载失败</h2>' +
        '<p>当前网络环境无法访问 CDN。请联网或参照 README.md 将 three.module.js 放置于本地目录后运行。</p>' +
        '</div>';
      throw err2;
    }
  }

  // ==================== APP STATE ====================
  const state = {
    devices: loadInitialDevices(),
    bayZones: PRESET.BAY_ZONES,
    selectedId: null,
    hoveredId: null,
    filter: 'all', // all | opi | sensor | rack | abnormal
    darkFilter: true,
    showLabels: true,
    simRunning: true,
    drillActive: false,
    drillSnapshot: null,
    editMode: false,
    floorAspect: 2400 / 1500, // width / height
    worldWidth: 96,
    worldDepth: 60,
    customMapName: '内置 Fab 平面图',
    sourceMapImage: null // HTMLCanvasElement or HTMLImageElement
  };

  function cloneDevices(arr) {
    return JSON.parse(JSON.stringify(arr));
  }

  function loadInitialDevices() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.warn('Failed reading localStorage layout:', e);
    }
    return cloneDevices(PRESET.DEFAULT_DEVICES);
  }

  // ==================== COORDINATE CONVERSION ====================
  function uvToWorld(u, v) {
    return {
      x: (u - 0.5) * state.worldWidth,
      z: (v - 0.5) * state.worldDepth
    };
  }

  function worldToUV(x, z) {
    return {
      u: Math.max(0.01, Math.min(0.99, x / state.worldWidth + 0.5)),
      v: Math.max(0.01, Math.min(0.99, z / state.worldDepth + 0.5))
    };
  }

  function layerToY(layer, type) {
    if (type === 'rack') {
      if (layer === '3F') return 3.2;
      if (layer === '2F') return 1.85;
      return 0.55;
    }
    if (layer === '3F') return 2.4;
    if (layer === '2F') return 1.25;
    return 0;
  }

  function detectBayByUV(u, v) {
    for (const z of state.bayZones) {
      if (u >= z.u1 && u <= z.u2 && v >= z.v1 && v <= z.v2) return z.id;
    }
    // Nearest bay fallback
    let best = state.bayZones[0].id;
    let bestDist = Infinity;
    for (const z of state.bayZones) {
      const cu = (z.u1 + z.u2) / 2;
      const cv = (z.v1 + z.v2) / 2;
      const d = Math.hypot(u - cu, v - cv);
      if (d < bestDist) {
        bestDist = d;
        best = z.id;
      }
    }
    return best;
  }

  // ==================== PROCEDURAL FAB FLOORPLAN GENERATOR ====================
  function createDefaultFloorplanCanvas() {
    const W = 2400;
    const H = 1500;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');

    // Clean light-mode CAD blueprint base (so Dark Tech Filter dramatically showcases its auto-inversion!)
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, W, H);

    // Subtle cleanroom architectural grid
    ctx.strokeStyle = '#dde6f0';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y <= H; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Outer cleanroom perimeter wall
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(64, 52, W - 128, H - 104);

    // Central Spine (AMHS OHT Main Corridor)
    const spineY = H * 0.452;
    const spineH = H * 0.096;
    ctx.fillStyle = '#e2ebf6';
    ctx.fillRect(72, spineY, W * 0.73, spineH);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(72, spineY, W * 0.73, spineH);

    // OHT overhead rail double dashed lines
    ctx.save();
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.moveTo(100, spineY + spineH * 0.34);
    ctx.lineTo(W * 0.79, spineY + spineH * 0.34);
    ctx.moveTo(100, spineY + spineH * 0.66);
    ctx.lineTo(W * 0.79, spineY + spineH * 0.66);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#1e3a5f';
    ctx.font = 'bold 26px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CENTRAL SPINE · 中央主干道 / AMHS OHT 轨道走廊', W * 0.42, spineY + spineH * 0.56);

    // Tool prefix names for each Bay
    const bayTools = {
      'Bay-01': ['LIT-01', 'LIT-02', 'LIT-03', 'LIT-04', 'TRK-01', 'TRK-02'],
      'Bay-02': ['ETC-01', 'ETC-02', 'ETC-03', 'ETC-04', 'ASH-01', 'ASH-02'],
      'Bay-03': ['CVD-01', 'CVD-02', 'CVD-03', 'CVD-04', 'ALD-01', 'ALD-02'],
      'Bay-04': ['DIF-01', 'DIF-02', 'DIF-03', 'DIF-04', 'RTP-01', 'RTP-02'],
      'Bay-05': ['CMP-01', 'CMP-02', 'CMP-03', 'CMP-04', 'CLN-01', 'CLN-02'],
      'Bay-06': ['IMP-01', 'IMP-02', 'IMP-03', 'IMP-04', 'ANN-01', 'ANN-02'],
      'Bay-07': ['MET-01', 'MET-02', 'MET-03', 'MET-04', 'SEM-01', 'SEM-02'],
      'Bay-08': ['WET-01', 'WET-02', 'WET-03', 'WET-04', 'SRD-01', 'SRD-02']
    };

    // Draw Bay-01 ~ Bay-08 (Each has: West Chase Corridor | West Tools | Central Operating Aisle | East Tools | East Chase Corridor)
    state.bayZones.forEach((zone) => {
      const x1 = zone.u1 * W;
      const y1 = zone.v1 * H;
      const bw = (zone.u2 - zone.u1) * W;
      const bh = (zone.v2 - zone.v1) * H;

      if (zone.id === 'Stocker') {
        // Stocker / AMHS Rack Zone
        ctx.fillStyle = '#e7eef7';
        ctx.fillRect(x1, y1, bw, bh);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.strokeRect(x1, y1, bw, bh);

        ctx.fillStyle = '#1e293b';
        ctx.font = 'bold 24px "Segoe UI", "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('STOCKER / AMHS', x1 + bw / 2, y1 + 42);
        ctx.font = '18px "Segoe UI", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = '#475569';
        ctx.fillText('FOUP 立体仓 & 货架电脑区', x1 + bw / 2, y1 + 68);

        // Draw Rack footprints R01, R02, R03 + OHB lanes
        const racks = [
          { name: 'STK-R01 (3-Tier)', rx: x1 + bw * 0.14, ry: y1 + bh * 0.12, rw: bw * 0.36, rh: bh * 0.18 },
          { name: 'OHB-NORTH', rx: x1 + bw * 0.56, ry: y1 + bh * 0.12, rw: bw * 0.32, rh: bh * 0.18 },
          { name: 'STK-R02 (2-Tier)', rx: x1 + bw * 0.52, ry: y1 + bh * 0.38, rw: bw * 0.36, rh: bh * 0.22 },
          { name: 'FOUP BUFFER', rx: x1 + bw * 0.12, ry: y1 + bh * 0.38, rw: bw * 0.32, rh: bh * 0.22 },
          { name: 'STK-R03 (3-Tier)', rx: x1 + bw * 0.16, ry: y1 + bh * 0.70, rw: bw * 0.38, rh: bh * 0.20 },
          { name: 'AGV DOCK', rx: x1 + bw * 0.60, ry: y1 + bh * 0.70, rw: bw * 0.28, rh: bh * 0.20 }
        ];
        racks.forEach((r) => {
          ctx.fillStyle = '#dbe7f4';
          ctx.fillRect(r.rx, r.ry, r.rw, r.rh);
          ctx.strokeStyle = '#475569';
          ctx.lineWidth = 2;
          ctx.strokeRect(r.rx, r.ry, r.rw, r.rh);
          // Cross hatch lines inside rack
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 1;
          for (let hy = r.ry + 24; hy < r.ry + r.rh; hy += 24) {
            ctx.beginPath(); ctx.moveTo(r.rx, hy); ctx.lineTo(r.rx + r.rw, hy); ctx.stroke();
          }
          ctx.fillStyle = '#1e3a5f';
          ctx.font = 'bold 16px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(r.name, r.rx + r.rw / 2, r.ry + r.rh / 2 + 6);
        });
        return;
      }

      // Bay outer boundary
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(x1, y1, bw, bh);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(x1, y1, bw, bh);

      // Chase Corridors on Left & Right edges (where Sensor PCs sit!)
      const chaseW = bw * 0.145;
      ctx.fillStyle = '#e5edf7';
      ctx.fillRect(x1 + 2, y1 + 2, chaseW, bh - 4);
      ctx.fillRect(x1 + bw - chaseW - 2, y1 + 2, chaseW, bh - 4);

      // Central Bay Operating Aisle (where OPI PCs stand!)
      const aisleW = bw * 0.23;
      const aisleX = x1 + (bw - aisleW) / 2;
      ctx.fillStyle = '#ebf2fa';
      ctx.fillRect(aisleX, y1 + 2, aisleW, bh - 4);

      // Operating Aisle centerline dashed guide
      ctx.save();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(aisleX + aisleW / 2, y1 + 26);
      ctx.lineTo(aisleX + aisleW / 2, y1 + bh - 26);
      ctx.stroke();
      ctx.restore();

      // Simple wireframe Equipment Footprints (Background Reference Only!)
      const toolW = (aisleX - (x1 + chaseW)) - 14;
      const tools = bayTools[zone.id] || ['EQ-1', 'EQ-2', 'EQ-3', 'EQ-4', 'EQ-5', 'EQ-6'];
      const slotH = (bh - 78) / 3;

      for (let i = 0; i < 3; i++) {
        const ty = y1 + 42 + i * slotH;
        const th = slotH - 16;

        // West tool wireframe
        const wx = x1 + chaseW + 7;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(wx, ty, toolW, th);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(wx, ty, toolW, th);
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 15px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(tools[i], wx + toolW / 2, ty + th / 2 + 5);

        // East tool wireframe
        const ex = aisleX + aisleW + 7;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(ex, ty, toolW, th);
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(ex, ty, toolW, th);
        ctx.fillStyle = '#475569';
        ctx.fillText(tools[i + 3], ex + toolW / 2, ty + th / 2 + 5);
      }

      // Labels for Operating Aisle & Chase
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 18px "Segoe UI", "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${zone.name} · ${zone.process}`, x1 + bw / 2, y1 + 26);

      ctx.save();
      ctx.fillStyle = '#64748b';
      ctx.font = '13px Consolas, sans-serif';
      ctx.translate(x1 + chaseW * 0.5, y1 + bh * 0.52);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('CHASE 维修道', 0, 4);
      ctx.restore();
    });

    // Draw Cleanroom Column Grid C01 ~ C12 along Chase corridors
    const columns = [
      { id: 'C01', u: 0.068, v: 0.16 }, { id: 'C02', u: 0.212, v: 0.16 },
      { id: 'C03', u: 0.252, v: 0.16 }, { id: 'C04', u: 0.398, v: 0.16 },
      { id: 'C05', u: 0.438, v: 0.16 }, { id: 'C06', u: 0.583, v: 0.16 },
      { id: 'C07', u: 0.624, v: 0.16 }, { id: 'C08', u: 0.768, v: 0.16 },
      { id: 'C09', u: 0.068, v: 0.84 }, { id: 'C10', u: 0.398, v: 0.84 },
      { id: 'C11', u: 0.438, v: 0.84 }, { id: 'C12', u: 0.768, v: 0.84 }
    ];
    columns.forEach((col) => {
      const cx = col.u * W;
      const cy = col.v * H;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - 12, cy - 12, 24, 24);
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 12, cy - 12, 24, 24);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 14px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(col.id, cx, cy - 18);
    });

    // Bottom corner architectural title block
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 16px Consolas, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('FAB-2 CLEANROOM LEVEL-1 · EQUIPMENT AUTOMATION FLOORPLAN (CLASS-100)', 80, H - 22);
    ctx.textAlign = 'right';
    ctx.fillText('SCALE 1:250 · REF ONLY · NO INTERNAL TOOL MODELING', W - 80, H - 22);

    return c;
  }

  /**
   * 暗黑科技滤镜处理器：
   * 将白底黑线的普通 Fab 平面图（PPT/Visio/Excel/CAD 导出）在浏览器本地 Canvas 反相并映射为深海蓝科技底色 (#091426 + 青蓝线条)，
   * 让红/黄/绿状态灯在大屏上极度醒目；关闭时返回高清原图。
   */
  function buildProcessedFloorCanvas(sourceImg, useDarkFilter) {
    const srcW = sourceImg.naturalWidth || sourceImg.width || 2400;
    const srcH = sourceImg.naturalHeight || sourceImg.height || 1500;
    // Cap texture dimension to 2400px for crispness + integrated GPU memory safety
    const maxDim = 2400;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const W = Math.max(256, Math.round(srcW * scale));
    const H = Math.max(256, Math.round(srcH * scale));

    const out = document.createElement('canvas');
    out.width = W;
    out.height = H;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(sourceImg, 0, 0, W, H);

    if (!useDarkFilter) {
      return out;
    }

    const imgData = ctx.getImageData(0, 0, W, H);
    const data = imgData.data;

    // Sample average luminance to detect whether source is light-background or already dark
    let lumSum = 0;
    let samples = 0;
    for (let i = 0; i < data.length; i += 64) {
      lumSum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      samples++;
    }
    const meanLum = samples > 0 ? lumSum / samples : 200;
    const isLightMap = meanLum > 128;

    // Map pixels to Deep Ocean Navy (#091426) + Luminous Cyan Lines (#38bdf8)
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      // Saturation estimate to keep meaningful colored blueprint marks subtle-bright
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

      let intensity = isLightMap ? (1.0 - lum) : lum;
      // Enhance line contrast smoothly
      intensity = Math.pow(Math.max(0, Math.min(1, intensity * 1.18)), 1.08);

      // Base deep ocean navy (#091426 -> 9, 20, 38) to crisp cyan-blue lines (#48c6f8 -> 72, 198, 248)
      let nr = 9 + intensity * 68;
      let ng = 20 + intensity * 176;
      let nb = 38 + intensity * 212;

      if (sat > 0.28 && intensity > 0.12) {
        // Slightly preserve hue cues for blue/teal/amber markers on user diagrams
        nr = nr * 0.7 + r * 0.35;
        ng = ng * 0.72 + g * 0.35;
        nb = nb * 0.7 + b * 0.35;
      }

      data[i] = Math.min(255, nr);
      data[i + 1] = Math.min(255, ng);
      data[i + 2] = Math.min(255, nb);
    }

    ctx.putImageData(imgData, 0, 0);
    return out;
  }

  // ==================== THREE.JS SCENE SETUP ====================
  const container = document.getElementById('canvas-container');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060f1e);
  scene.fog = new THREE.FogExp2(0x060f1e, 0.0038);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.5, 420);
  camera.position.set(-7, 65, 72);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = false; // Zero-GPU optimization: use lightweight radial contact decals
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.075;
  controls.maxPolarAngle = Math.PI * 0.475; // Never go underground
  controls.minPolarAngle = 0.04;
  controls.minDistance = 12;
  controls.maxDistance = 165;
  controls.target.set(-7, 0, 2);
  controls.screenSpacePanning = false;

  // Lightweight 3-point industrial lighting (no costly shadow maps)
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.35);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xe0f2fe, 1.15);
  dirLight.position.set(42, 78, 45);
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
  rimLight.position.set(-50, 32, -45);
  scene.add(rimLight);

  // Subtle decorative outer space grid around the Fab slab
  const outerGrid = new THREE.GridHelper(220, 44, 0x163257, 0x0b1c36);
  outerGrid.position.y = -0.35;
  scene.add(outerGrid);

  // ==================== FLOOR SLAB (LAYER 1) ====================
  const floorGroup = new THREE.Group();
  scene.add(floorGroup);

  state.sourceMapImage = createDefaultFloorplanCanvas();
  let floorTexture = null;

  const floorSlabMat = new THREE.MeshStandardMaterial({
    color: 0x0b1a30,
    roughness: 0.75,
    metalness: 0.25
  });
  const floorSlabMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 0.6, 1), floorSlabMat);
  floorSlabMesh.position.y = -0.32;
  floorGroup.add(floorSlabMesh);

  const floorTopMat = new THREE.MeshBasicMaterial({
    color: 0xffffff
  });
  const floorTopMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), floorTopMat);
  floorTopMesh.rotation.x = -Math.PI / 2;
  floorTopMesh.position.y = 0;
  floorTopMesh.name = 'FAB_FLOOR';
  floorGroup.add(floorTopMesh);

  // Glowing perimeter trim around the floor slab
  const slabEdgeMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
  const slabEdgeLines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 0.6, 1)), slabEdgeMat);
  slabEdgeLines.position.y = -0.32;
  floorGroup.add(slabEdgeLines);

  function refreshFloorTextureAndScale() {
    const srcW = state.sourceMapImage.naturalWidth || state.sourceMapImage.width || 2400;
    const srcH = state.sourceMapImage.naturalHeight || state.sourceMapImage.height || 1500;
    state.floorAspect = Math.max(0.45, Math.min(2.6, srcW / srcH));

    // Keep consistent visual footprint area regardless of image aspect ratio
    state.worldWidth = 96;
    state.worldDepth = Number((state.worldWidth / state.floorAspect).toFixed(2));

    floorTopMesh.scale.set(state.worldWidth, state.worldDepth, 1);
    floorSlabMesh.scale.set(state.worldWidth + 1.4, 1, state.worldDepth + 1.4);
    slabEdgeLines.scale.set(state.worldWidth + 1.42, 1.02, state.worldDepth + 1.42);

    const processedCanvas = buildProcessedFloorCanvas(state.sourceMapImage, state.darkFilter);
    if (floorTexture) floorTexture.dispose();
    floorTexture = new THREE.CanvasTexture(processedCanvas);
    floorTexture.colorSpace = THREE.SRGBColorSpace;
    floorTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    floorTexture.needsUpdate = true;

    floorTopMat.map = floorTexture;
    // Slight tone reduction on pure-white original map so 3D beacons still pop
    floorTopMat.color.setHex(state.darkFilter ? 0xffffff : 0xdce4ee);
    floorTopMat.needsUpdate = true;

    scene.background.setHex(state.darkFilter ? 0x060f1e : 0x0b1628);
    scene.fog.color.setHex(state.darkFilter ? 0x060f1e : 0x0b1628);
  }

  refreshFloorTextureAndScale();

  // ==================== SHARED LOW-POLY GEOMETRIES & HELPERS ====================
  const sharedGeo = {
    shadowDisc: new THREE.CircleGeometry(1.15, 16),
    // OPI (<110 tris)
    opiBase: new THREE.CylinderGeometry(0.65, 0.78, 0.14, 12),
    opiPole: new THREE.CylinderGeometry(0.1, 0.12, 1.55, 8),
    opiDesk: new THREE.BoxGeometry(0.88, 0.08, 0.45),
    opiMonitor: new THREE.BoxGeometry(1.22, 0.78, 0.12),
    opiScreen: new THREE.PlaneGeometry(1.06, 0.62),
    // Sensor IPC (<135 tris)
    senPost: new THREE.BoxGeometry(0.24, 1.35, 0.24),
    senBox: new THREE.BoxGeometry(1.05, 0.72, 0.68),
    senLed: new THREE.BoxGeometry(0.86, 0.1, 0.04),
    senRing: new THREE.TorusGeometry(0.45, 0.055, 6, 16),
    senAntenna: new THREE.CylinderGeometry(0.03, 0.03, 0.52, 6),
    // Rack (<150 tris)
    rackUnit: new THREE.BoxGeometry(1.25, 0.56, 0.92),
    rackFront: new THREE.PlaneGeometry(1.08, 0.36),
    rackPost: new THREE.BoxGeometry(0.08, 3.8, 0.08),
    rackShelf: new THREE.BoxGeometry(1.48, 0.06, 1.12),
    // Beacon & Ripples
    beacon: new THREE.OctahedronGeometry(0.32, 0),
    rippleRing: new THREE.RingGeometry(0.8, 1.05, 24),
    spotlightRing: new THREE.RingGeometry(1.45, 1.85, 32),
    sensorNode: new THREE.SphereGeometry(0.22, 10, 10)
  };

  function createRadialShadowTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    g.addColorStop(0, 'rgba(0,0,0,0.58)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  const shadowMat = new THREE.MeshBasicMaterial({
    map: createRadialShadowTexture(),
    transparent: true,
    depthWrite: false
  });

  const STATUS_COLORS = {
    online: 0x22c55e,
    warning: 0xf59e0b,
    alarm: 0xef4444,
    offline: 0xef4444
  };

  const TYPE_COLORS = {
    opi: 0x38bdf8,
    sensor: 0x2dd4bf,
    rack: 0xfbbf24
  };

  function createTextSprite(text, options = {}) {
    const {
      bg = 'rgba(7, 17, 34, 0.88)',
      border = '#38bdf8',
      color = '#f0f9ff',
      fontSize = 24,
      paddingX = 16,
      paddingY = 9,
      dotColor = null,
      scaleFactor = 0.025
    } = options;

    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    ctx.font = `700 ${fontSize}px "Cascadia Code", Consolas, "Microsoft YaHei", sans-serif`;
    const metrics = ctx.measureText(text);
    const dotSpace = dotColor ? 22 : 0;
    const w = Math.ceil(metrics.width + paddingX * 2 + dotSpace);
    const h = Math.ceil(fontSize + paddingY * 2);
    c.width = w;
    c.height = h;

    // Rounded rect
    const r = 10;
    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r, 2);
    ctx.lineTo(w - r, 2);
    ctx.quadraticCurveTo(w - 2, 2, w - 2, r);
    ctx.lineTo(w - 2, h - r);
    ctx.quadraticCurveTo(w - 2, h - 2, w - r, h - 2);
    ctx.lineTo(r, h - 2);
    ctx.quadraticCurveTo(2, h - 2, 2, h - r);
    ctx.lineTo(2, r);
    ctx.quadraticCurveTo(2, 2, r, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (dotColor) {
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(paddingX + 5, h / 2, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = color;
    ctx.font = `700 ${fontSize}px "Cascadia Code", Consolas, "Microsoft YaHei", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, paddingX + dotSpace, h / 2 + 1);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(w * scaleFactor, h * scaleFactor, 1);
    sprite.renderOrder = 20;
    return sprite;
  }

  // ==================== LAYER 2: BAY 2.5D ZONES ====================
  const bayGroup = new THREE.Group();
  scene.add(bayGroup);
  const bayVisuals = new Map(); // bayId -> { group, fillMat, borderMat, badgeSprite, zone }

  function rebuildBayZones() {
    while (bayGroup.children.length > 0) {
      const ch = bayGroup.children.pop();
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
    bayVisuals.clear();

    state.bayZones.forEach((zone) => {
      const p1 = uvToWorld(zone.u1, zone.v1);
      const p2 = uvToWorld(zone.u2, zone.v2);
      const w = Math.abs(p2.x - p1.x);
      const d = Math.abs(p2.z - p1.z);
      const cx = (p1.x + p2.x) / 2;
      const cz = (p1.z + p2.z) / 2;
      const h = 1.15;

      const g = new THREE.Group();
      g.position.set(cx, 0, cz);

      // Soft floor tint
      const fillMat = new THREE.MeshBasicMaterial({
        color: zone.id === 'Stocker' ? 0xfbbf24 : 0x38bdf8,
        transparent: true,
        opacity: 0.045,
        depthWrite: false
      });
      const fillMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fillMat);
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.position.y = 0.03;
      g.add(fillMesh);

      // 2.5D perimeter wireframe box (bottom + top + 4 corner pillars)
      const borderMat = new THREE.LineBasicMaterial({
        color: zone.id === 'Stocker' ? 0xfbbf24 : 0x38bdf8,
        transparent: true,
        opacity: 0.58
      });
      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
      const frame = new THREE.LineSegments(edges, borderMat);
      frame.position.y = h / 2 + 0.02;
      g.add(frame);

      // Bay floating nameplate
      const badge = createTextSprite(`${zone.name} · ${zone.process}`, {
        bg: 'rgba(8, 20, 40, 0.88)',
        border: zone.id === 'Stocker' ? '#fbbf24' : '#38bdf8',
        color: '#e0f2fe',
        fontSize: 22,
        scaleFactor: 0.024
      });
      // Place badge near the Central Spine side for visual balance
      const isNorth = (zone.v1 + zone.v2) / 2 < 0.5;
      badge.position.set(0, 2.35, zone.id === 'Stocker' ? -d * 0.44 : (isNorth ? d * 0.46 : -d * 0.46));
      badge.userData = { bayId: zone.id };
      g.add(badge);

      bayGroup.add(g);
      bayVisuals.set(zone.id, { group: g, fillMat, borderMat, badge, zone, cx, cz, w, d, alertLevel: 'normal' });
    });

    updateBayAlertStates();
  }

  function updateBayAlertStates() {
    state.bayZones.forEach((zone) => {
      const vis = bayVisuals.get(zone.id);
      if (!vis) return;
      const inBay = state.devices.filter((d) => d.bay === zone.id);
      const hasAlarm = inBay.some((d) => d.status === 'alarm' || d.status === 'offline');
      const hasWarn = inBay.some((d) => d.status === 'warning');
      vis.alertLevel = hasAlarm ? 'alarm' : hasWarn ? 'warning' : 'normal';

      if (vis.alertLevel === 'normal') {
        const baseCol = zone.id === 'Stocker' ? 0xfbbf24 : 0x38bdf8;
        vis.borderMat.color.setHex(baseCol);
        vis.borderMat.opacity = 0.52;
        vis.fillMat.color.setHex(baseCol);
        vis.fillMat.opacity = 0.04;
      } else if (vis.alertLevel === 'warning') {
        vis.borderMat.color.setHex(0xf59e0b);
        vis.borderMat.opacity = 0.78;
        vis.fillMat.color.setHex(0xf59e0b);
        vis.fillMat.opacity = 0.08;
      } else {
        vis.borderMat.color.setHex(0xef4444);
        vis.fillMat.color.setHex(0xef4444);
      }
    });
  }

  // ==================== LAYER 3: 3D AUTOMATION PC PREFABS ====================
  const devicesGroup = new THREE.Group();
  const rackFramesGroup = new THREE.Group();
  const sensorLinesGroup = new THREE.Group();
  scene.add(rackFramesGroup);
  scene.add(devicesGroup);
  scene.add(sensorLinesGroup);

  const deviceMeshes = new Map(); // id -> { root, hitTargets, beacon, ripple, label, alertBadge, signalRing, device }

  // Golden Spotlight Ring around selected PC
  const spotlightMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  const spotlightMesh = new THREE.Mesh(sharedGeo.spotlightRing, spotlightMat);
  spotlightMesh.rotation.x = -Math.PI / 2;
  spotlightMesh.visible = false;
  scene.add(spotlightMesh);

  function buildDevicePrefab(dev) {
    const root = new THREE.Group();
    const pos = uvToWorld(dev.u, dev.v);
    const baseY = layerToY(dev.layer, dev.type);
    root.position.set(pos.x, 0, pos.z);
    root.userData = { deviceId: dev.id };

    const statusHex = STATUS_COLORS[dev.status] || 0x22c55e;
    const typeHex = TYPE_COLORS[dev.type] || 0x38bdf8;
    const hitTargets = [];
    let signalRing = null;
    let topHeight = 2.6;

    // Ground contact shadow
    const shadow = new THREE.Mesh(sharedGeo.shadowDisc, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    root.add(shadow);

    // Sub-group raised to vertical layer height
    const unitGroup = new THREE.Group();
    unitGroup.position.y = baseY;
    root.add(unitGroup);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x16263d,
      roughness: 0.38,
      metalness: 0.55
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: typeHex,
      emissive: typeHex,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.35
    });

    if (dev.type === 'opi') {
      // OPI Stand + Tilted Glowing Screen
      const base = new THREE.Mesh(sharedGeo.opiBase, bodyMat);
      base.position.y = 0.08;
      const pole = new THREE.Mesh(sharedGeo.opiPole, bodyMat);
      pole.position.y = 0.85;
      const desk = new THREE.Mesh(sharedGeo.opiDesk, bodyMat);
      desk.position.set(0, 1.15, 0.24);
      const mon = new THREE.Mesh(sharedGeo.opiMonitor, bodyMat);
      mon.position.set(0, 1.72, 0.04);
      mon.rotation.x = -0.26;
      const scr = new THREE.Mesh(sharedGeo.opiScreen, accentMat);
      scr.position.set(0, 1.72, 0.11);
      scr.rotation.x = -0.26;

      unitGroup.add(base, pole, desk, mon, scr);
      hitTargets.push(base, pole, mon, scr);
      topHeight = baseY + 2.55;
    } else if (dev.type === 'sensor') {
      // Industrial IPC Box + Top Signal Ring
      const post = new THREE.Mesh(sharedGeo.senPost, bodyMat);
      post.position.y = 0.68;
      const box = new THREE.Mesh(sharedGeo.senBox, bodyMat);
      box.position.y = 1.25;
      const led = new THREE.Mesh(sharedGeo.senLed, accentMat);
      led.position.set(0, 1.38, 0.35);
      signalRing = new THREE.Mesh(sharedGeo.senRing, accentMat);
      signalRing.rotation.x = Math.PI / 2;
      signalRing.position.y = 1.85;
      const ant = new THREE.Mesh(sharedGeo.senAntenna, bodyMat);
      ant.position.set(0.32, 1.85, -0.15);

      unitGroup.add(post, box, led, signalRing, ant);
      hitTargets.push(post, box, led, signalRing);
      topHeight = baseY + 2.55;
    } else {
      // Rack PC Blade positioned at its exact vertical layer (1F/2F/3F) + vertical tether to floor
      const box = new THREE.Mesh(sharedGeo.rackUnit, bodyMat);
      const front = new THREE.Mesh(sharedGeo.rackFront, accentMat);
      front.position.set(0, 0, 0.47);
      unitGroup.add(box, front);
      hitTargets.push(box, front);

      // Vertical drop-line tether from unit down to floor footprint
      if (baseY > 0.2) {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(0, 0.05, 0),
          new THREE.Vector3(0, baseY, 0)
        ]);
        const lineMat = new THREE.LineBasicMaterial({ color: typeHex, transparent: true, opacity: 0.6 });
        root.add(new THREE.Line(lineGeo, lineMat));
      }
      topHeight = baseY + 0.72;
    }

    // Overhead status beacon
    const beaconMat = new THREE.MeshBasicMaterial({ color: statusHex });
    const beacon = new THREE.Mesh(sharedGeo.beacon, beaconMat);
    beacon.position.set(dev.type === 'rack' ? 0.85 : 0, dev.type === 'rack' ? baseY + 0.12 : topHeight + 0.25, 0);
    root.add(beacon);
    hitTargets.push(beacon);

    // Expanding ground ripple for alarm / offline
    let ripple = null;
    let alertBadge = null;
    if (dev.status === 'alarm' || dev.status === 'offline') {
      const rippleMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false
      });
      ripple = new THREE.Mesh(sharedGeo.rippleRing, rippleMat);
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.y = 0.09;
      root.add(ripple);

      alertBadge = createTextSprite(dev.status === 'offline' ? '✕ 离线断网' : '! 传感器告警', {
        bg: 'rgba(127, 29, 29, 0.94)',
        border: '#f87171',
        color: '#fef2f2',
        fontSize: 20,
        paddingX: 12,
        paddingY: 6,
        scaleFactor: 0.022
      });
      alertBadge.position.set(0, topHeight + 1.55, 0);
      root.add(alertBadge);
    }

    // Floating micro-label
    const shortName = dev.hostname.replace(/^FAB\d+-/, '');
    const labelText = dev.type === 'rack' || dev.layer !== '1F' ? `${shortName} [${dev.layer}]` : shortName;
    const label = createTextSprite(labelText, {
      bg: 'rgba(6, 15, 30, 0.86)',
      border: '#' + typeHex.toString(16).padStart(6, '0'),
      color: '#e6f1ff',
      fontSize: 19,
      paddingX: 10,
      paddingY: 5,
      dotColor: '#' + statusHex.toString(16).padStart(6, '0'),
      scaleFactor: 0.02
    });
    label.position.set(dev.type === 'rack' ? 1.55 : 0, dev.type === 'rack' ? baseY + 0.15 : topHeight + 0.88, 0);
    label.visible = state.showLabels;
    root.add(label);

    // Tag all hit targets with deviceId for instant Raycasting
    hitTargets.forEach((m) => { m.userData.deviceId = dev.id; });

    return { root, hitTargets, beacon, ripple, label, alertBadge, signalRing, device: dev };
  }

  function rebuildRackOpenFrames() {
    while (rackFramesGroup.children.length > 0) {
      const ch = rackFramesGroup.children.pop();
      ch.traverse((o) => {
        if (o.material) o.material.dispose();
      });
    }
    // Group rack PCs by rounded (u, v) so stacked 1F/2F/3F devices share ONE clean 3-tier open metallic frame!
    const rackClusters = new Map();
    state.devices.forEach((d) => {
      if (d.type !== 'rack') return;
      if (!matchesFilter(d)) return;
      const key = `${Math.round(d.u * 200)}_${Math.round(d.v * 200)}`;
      if (!rackClusters.has(key)) rackClusters.set(key, { u: d.u, v: d.v });
    });

    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.4,
      metalness: 0.8,
      transparent: true,
      opacity: 0.72
    });
    const shelfMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.45,
      metalness: 0.6,
      transparent: true,
      opacity: 0.28
    });

    rackClusters.forEach(({ u, v }) => {
      const pos = uvToWorld(u, v);
      const frame = new THREE.Group();
      frame.position.set(pos.x, 0, pos.z);

      const offsets = [[-0.72, -0.54], [0.72, -0.54], [-0.72, 0.54], [0.72, 0.54]];
      offsets.forEach(([ox, oz]) => {
        const post = new THREE.Mesh(sharedGeo.rackPost, frameMat);
        post.position.set(ox, 1.9, oz);
        frame.add(post);
      });
      [0.24, 1.54, 2.88, 3.8].forEach((sy) => {
        const shelf = new THREE.Mesh(sharedGeo.rackShelf, shelfMat);
        shelf.position.y = sy;
        frame.add(shelf);
      });
      rackFramesGroup.add(frame);
    });
  }

  function matchesFilter(dev) {
    if (state.filter === 'all') return true;
    if (state.filter === 'abnormal') {
      return dev.status === 'alarm' || dev.status === 'offline' || dev.status === 'warning';
    }
    return dev.type === state.filter;
  }

  function rebuildDevices3D() {
    while (devicesGroup.children.length > 0) {
      const ch = devicesGroup.children.pop();
      ch.traverse((o) => {
        if (o.material && o.material !== shadowMat) {
          if (o.material.map) o.material.map.dispose();
          o.material.dispose();
        }
      });
    }
    deviceMeshes.clear();

    state.devices.forEach((dev) => {
      if (!matchesFilter(dev)) return;
      const entry = buildDevicePrefab(dev);
      devicesGroup.add(entry.root);
      deviceMeshes.set(dev.id, entry);
    });

    rebuildRackOpenFrames();
    updateBayAlertStates();
    updateSelectionVisuals();
  }

  // ==================== DYNAMIC SENSOR ACQUISITION LINES ====================
  let animatedSensorLines = [];

  function clearSensorLines() {
    while (sensorLinesGroup.children.length > 0) {
      const ch = sensorLinesGroup.children.pop();
      if (ch.geometry && ch.geometry !== sharedGeo.sensorNode) ch.geometry.dispose();
      if (ch.material) {
        if (ch.material.map) ch.material.map.dispose();
        ch.material.dispose();
      }
    }
    animatedSensorLines = [];
  }

  function buildSensorAcquisitionLines(dev) {
    clearSensorLines();
    if (!dev || dev.type !== 'sensor') return;

    const start = uvToWorld(dev.u, dev.v);
    const startVec = new THREE.Vector3(start.x, 1.25 + layerToY(dev.layer, dev.type), start.z);
    const targets = dev.sensorTargets && dev.sensorTargets.length > 0
      ? dev.sensorTargets
      : [
          { du: 0.026, dv: -0.04, label: '走廊管路探头 A' },
          { du: 0.026, dv: 0.042, label: '微振采集点 B' }
        ];

    const lineColor = dev.status === 'alarm' || dev.status === 'offline' ? 0xf87171 : 0x2dd4bf;

    targets.forEach((t) => {
      const end = uvToWorld(dev.u + t.du, dev.v + t.dv);
      const endVec = new THREE.Vector3(end.x, 0.25, end.z);
      const midVec = new THREE.Vector3(
        (startVec.x + endVec.x) / 2,
        Math.max(startVec.y, 1.65) + 0.55,
        (startVec.z + endVec.z) / 2
      );
      const curve = new THREE.QuadraticBezierCurve3(startVec, midVec, endVec);
      const pts = curve.getPoints(24);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineDashedMaterial({
        color: lineColor,
        dashSize: 0.55,
        gapSize: 0.35,
        transparent: true,
        opacity: 0.92
      });
      const line = new THREE.Line(geo, mat);
      line.computeLineDistances();
      sensorLinesGroup.add(line);

      // Glowing endpoint pin
      const nodeMat = new THREE.MeshBasicMaterial({ color: lineColor });
      const node = new THREE.Mesh(sharedGeo.sensorNode, nodeMat);
      node.position.copy(endVec);
      sensorLinesGroup.add(node);

      // Moving energy pulse dot along curve
      const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const pulse = new THREE.Mesh(sharedGeo.sensorNode, pulseMat);
      pulse.scale.setScalar(0.65);
      sensorLinesGroup.add(pulse);

      // Target micro-label
      const tag = createTextSprite(t.label, {
        bg: 'rgba(6, 22, 34, 0.9)',
        border: '#' + lineColor.toString(16).padStart(6, '0'),
        color: '#ccfbf1',
        fontSize: 17,
        paddingX: 9,
        paddingY: 4,
        scaleFactor: 0.017
      });
      tag.position.set(endVec.x, 0.95, endVec.z);
      sensorLinesGroup.add(tag);

      animatedSensorLines.push({ curve, pulse, phase: Math.random() });
    });
  }

  function updateSelectionVisuals() {
    const dev = state.devices.find((d) => d.id === state.selectedId);
    if (!dev || !deviceMeshes.has(dev.id)) {
      spotlightMesh.visible = false;
      clearSensorLines();
      return;
    }
    const pos = uvToWorld(dev.u, dev.v);
    const y = dev.type === 'rack' ? layerToY(dev.layer, dev.type) - 0.28 : 0.11;
    spotlightMesh.position.set(pos.x, Math.max(0.11, y), pos.z);
    spotlightMesh.visible = true;

    if (dev.type === 'sensor') {
      buildSensorAcquisitionLines(dev);
    } else {
      clearSensorLines();
    }
  }

  // ==================== CAMERA FLY-TO ANIMATION ====================
  let cameraAnim = null;

  function flyCameraTo(targetPos, targetLookAt, durationMs = 800) {
    cameraAnim = {
      startPos: camera.position.clone(),
      endPos: targetPos.clone(),
      startLook: controls.target.clone(),
      endLook: targetLookAt.clone(),
      startTime: performance.now(),
      duration: durationMs
    };
  }

  function setViewPreset(mode) {
    document.getElementById('btn-view-25d').classList.toggle('active', mode === '25d');
    document.getElementById('btn-view-2d').classList.toggle('active', mode === '2d');
    if (mode === '2d') {
      flyCameraTo(new THREE.Vector3(-6, 112, 2.1), new THREE.Vector3(-6, 0, 2), 750);
    } else {
      flyCameraTo(new THREE.Vector3(-7, 65, 72), new THREE.Vector3(-7, 0, 2), 750);
    }
  }

  function flyToBay(bayId) {
    const vis = bayVisuals.get(bayId);
    if (!vis) return;
    const look = new THREE.Vector3(vis.cx, 0.6, vis.cz);
    const camPos = new THREE.Vector3(vis.cx + 5, 29, vis.cz + 30);
    flyCameraTo(camPos, look, 800);
    showToast(`镜头已定位至 ${vis.zone.name} (${vis.zone.process})`, 'info');
  }

  function flyToDevice(devId, openDrawer = true) {
    const dev = state.devices.find((d) => d.id === devId);
    if (!dev) return;

    // Ensure device is visible under current filter
    if (!matchesFilter(dev)) {
      setFilter('all');
    }

    state.selectedId = dev.id;
    updateSelectionVisuals();

    const pos = uvToWorld(dev.u, dev.v);
    const y = layerToY(dev.layer, dev.type);
    const look = new THREE.Vector3(pos.x, y + 0.8, pos.z);
    const camPos = new THREE.Vector3(pos.x + 9, y + 16, pos.z + 18);
    flyCameraTo(camPos, look, 800);

    if (openDrawer) {
      openDetailDrawer(dev);
    }
  }

  // ==================== RAYCASTING, HOVER, CLICK & EDIT-MODE DRAG ====================
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2();
  const dragFloorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let pointerDownPos = null;
  let draggingDeviceId = null;
  let didDragMove = false;

  function updatePointerNDC(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function raycastDevice() {
    const targets = [];
    deviceMeshes.forEach((entry) => {
      targets.push(...entry.hitTargets);
    });
    const hits = raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      return hits[0].object.userData.deviceId;
    }
    return null;
  }

  function raycastBayBadge() {
    const badges = [];
    bayVisuals.forEach((v) => badges.push(v.badge));
    const hits = raycaster.intersectObjects(badges, false);
    if (hits.length > 0) {
      return hits[0].object.userData.bayId;
    }
    return null;
  }

  function raycastFloorPoint() {
    const pt = new THREE.Vector3();
    const ok = raycaster.ray.intersectPlane(dragFloorPlane, pt);
    if (!ok) return null;
    if (Math.abs(pt.x) > state.worldWidth / 2 || Math.abs(pt.z) > state.worldDepth / 2) return null;
    return pt;
  }

  const tooltipEl = document.getElementById('hover-tooltip');

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pointerDownPos = { x: e.clientX, y: e.clientY };
    didDragMove = false;

    if (state.editMode) {
      updatePointerNDC(e);
      raycaster.setFromCamera(pointerNDC, camera);
      const hitDevId = raycastDevice();
      if (hitDevId) {
        draggingDeviceId = hitDevId;
        controls.enabled = false;
        container.classList.add('dragging-pin');
      }
    }
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    updatePointerNDC(e);
    raycaster.setFromCamera(pointerNDC, camera);

    if (draggingDeviceId && state.editMode) {
      if (pointerDownPos && Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 4) {
        didDragMove = true;
      }
      const pt = raycastFloorPoint();
      if (pt) {
        const uv = worldToUV(pt.x, pt.z);
        const dev = state.devices.find((d) => d.id === draggingDeviceId);
        const entry = deviceMeshes.get(draggingDeviceId);
        if (dev && entry) {
          dev.u = Number(uv.u.toFixed(4));
          dev.v = Number(uv.v.toFixed(4));
          dev.bay = detectBayByUV(dev.u, dev.v);
          const world = uvToWorld(dev.u, dev.v);
          entry.root.position.set(world.x, 0, world.z);
          if (state.selectedId === dev.id) updateSelectionVisuals();
        }
      }
      tooltipEl.classList.remove('visible');
      return;
    }

    const hitDevId = raycastDevice();
    if (hitDevId) {
      state.hoveredId = hitDevId;
      renderer.domElement.style.cursor = state.editMode ? 'grab' : 'pointer';
      const dev = state.devices.find((d) => d.id === hitDevId);
      if (dev) {
        const statusLabel = { online: '正常在线', warning: '性能预警', alarm: '传感器告警', offline: '离线断网' }[dev.status];
        tooltipEl.innerHTML = `
          <div class="tooltip-host">${dev.hostname} <span style="color:#94aecb;font-weight:400;">[${dev.layer}]</span></div>
          <div class="tooltip-line">${dev.bay} · ${dev.ip} · <strong>${statusLabel}</strong></div>
          <div class="tooltip-line" style="color:#7dd3fc;">${dev.location}</div>
        `;
        tooltipEl.style.left = Math.min(window.innerWidth - 230, e.clientX + 14) + 'px';
        tooltipEl.style.top = Math.min(window.innerHeight - 90, e.clientY + 14) + 'px';
        tooltipEl.classList.add('visible');
      }
    } else {
      state.hoveredId = null;
      const hitBay = raycastBayBadge();
      renderer.domElement.style.cursor = hitBay ? 'pointer' : (state.editMode ? 'crosshair' : 'default');
      tooltipEl.classList.remove('visible');
    }
  });

  renderer.domElement.addEventListener('pointerup', (e) => {
    if (e.button !== 0) return;

    if (draggingDeviceId) {
      const movedDev = state.devices.find((d) => d.id === draggingDeviceId);
      controls.enabled = true;
      container.classList.remove('dragging-pin');
      draggingDeviceId = null;

      if (didDragMove && movedDev) {
        rebuildRackOpenFrames();
        updateBayAlertStates();
        refreshAllUI();
        if (state.selectedId === movedDev.id) openDetailDrawer(movedDev);
        showToast(`已更新 ${movedDev.hostname} 位置至 ${movedDev.bay} (${movedDev.u.toFixed(3)}, ${movedDev.v.toFixed(3)})`, 'success');
        pointerDownPos = null;
        return;
      }
    }

    if (!pointerDownPos) return;
    const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    pointerDownPos = null;
    if (dist > 6) return; // Was orbit drag, not click

    updatePointerNDC(e);
    raycaster.setFromCamera(pointerNDC, camera);

    const hitDevId = raycastDevice();
    if (hitDevId) {
      if (state.editMode) {
        const dev = state.devices.find((d) => d.id === hitDevId);
        if (dev) openDeviceModal(dev);
      } else {
        flyToDevice(hitDevId, true);
      }
      return;
    }

    const hitBay = raycastBayBadge();
    if (hitBay && !state.editMode) {
      flyToBay(hitBay);
      return;
    }

    if (state.editMode) {
      const pt = raycastFloorPoint();
      if (pt) {
        const uv = worldToUV(pt.x, pt.z);
        const bay = detectBayByUV(uv.u, uv.v);
        openDeviceModal(null, { u: Number(uv.u.toFixed(4)), v: Number(uv.v.toFixed(4)), bay });
      }
    }
  });

  // ==================== UI RENDERING & HUD ====================
  function refreshKPIs() {
    const total = state.devices.length;
    const opi = state.devices.filter((d) => d.type === 'opi').length;
    const sensor = state.devices.filter((d) => d.type === 'sensor').length;
    const rack = state.devices.filter((d) => d.type === 'rack').length;
    const offline = state.devices.filter((d) => d.status === 'offline').length;
    const abnormal = state.devices.filter((d) => d.status === 'alarm' || d.status === 'offline' || d.status === 'warning').length;
    const onlineRate = total > 0 ? (((total - offline) / total) * 100).toFixed(1) : '0.0';

    document.getElementById('kpi-total').textContent = total;
    document.getElementById('kpi-online-rate').textContent = onlineRate + '%';
    document.getElementById('kpi-opi').textContent = opi;
    document.getElementById('kpi-sensor').textContent = sensor;
    document.getElementById('kpi-rack').textContent = rack;
    document.getElementById('kpi-alarm').textContent = abnormal;
    document.getElementById('kpi-alarm-card').classList.toggle('has-alarm', abnormal > 0);
  }

  function refreshBayAndAlarmLists() {
    const bayListEl = document.getElementById('bay-list');
    bayListEl.innerHTML = '';

    state.bayZones.forEach((zone) => {
      const devs = state.devices.filter((d) => d.bay === zone.id);
      const alarms = devs.filter((d) => d.status === 'alarm' || d.status === 'offline').length;
      const warns = devs.filter((d) => d.status === 'warning').length;

      const div = document.createElement('div');
      div.className = 'bay-item' + (alarms > 0 ? ' bay-alarm' : warns > 0 ? ' bay-warning' : '');
      const dotCls = alarms > 0 ? 'dot-alarm' : warns > 0 ? 'dot-warning' : 'dot-online';
      div.innerHTML = `
        <div class="bay-item-left">
          <div class="bay-item-name"><span class="dot ${dotCls}"></span>${zone.name}</div>
          <div class="bay-item-sub">${zone.process}</div>
        </div>
        <span class="bay-item-badge">${alarms > 0 ? `告警 ${alarms}` : `${devs.length} 台`}</span>
      `;
      div.addEventListener('click', () => flyToBay(zone.id));
      bayListEl.appendChild(div);
    });

    // Live Alarm Queue
    const alarmListEl = document.getElementById('alarm-list');
    const abnormals = state.devices.filter((d) => d.status !== 'online')
      .sort((a, b) => (a.status === 'warning' ? 1 : -1) - (b.status === 'warning' ? 1 : -1));
    document.getElementById('alarm-count-pill').textContent = abnormals.length;

    if (abnormals.length === 0) {
      alarmListEl.innerHTML = '<div class="empty-ok">✓ 全厂设备运行平稳，无异常告警</div>';
      return;
    }

    alarmListEl.innerHTML = '';
    abnormals.forEach((dev) => {
      const card = document.createElement('div');
      card.className = 'alarm-card' + (dev.status === 'warning' ? ' is-warning' : '');
      const badgeText = dev.status === 'offline' ? '离线' : dev.status === 'alarm' ? '告警' : '预警';
      const msg = dev.alarmReason || (dev.status === 'offline' ? '心跳超时，网络断联' : dev.status === 'alarm' ? '传感器数值越限' : '主机资源占用偏高');
      card.innerHTML = `
        <div class="alarm-card-host">
          <span>${dev.hostname}</span>
          <span style="font-size:10px;opacity:0.9;">${dev.bay} · ${badgeText}</span>
        </div>
        <div class="alarm-card-msg">${msg}</div>
      `;
      card.addEventListener('click', () => flyToDevice(dev.id, true));
      alarmListEl.appendChild(card);
    });
  }

  function refreshAllUI() {
    refreshKPIs();
    refreshBayAndAlarmLists();
  }

  // ==================== DETAIL DRAWER & REAL-TIME SENSOR CHART ====================
  const drawerEl = document.getElementById('detail-drawer');

  function openDetailDrawer(dev) {
    if (!dev) return;
    drawerEl.classList.add('open');

    const typeMeta = {
      opi: { label: 'OPI 电脑', cls: 'tag-opi' },
      sensor: { label: 'Sensor 电脑', cls: 'tag-sensor' },
      rack: { label: '货架电脑', cls: 'tag-rack' }
    }[dev.type] || { label: 'PC', cls: 'tag-opi' };

    const statusMeta = {
      online: { label: '● 正常在线', cls: 'tag-online' },
      warning: { label: '▲ 性能预警', cls: 'tag-warning' },
      alarm: { label: '⚠ 传感器告警', cls: 'tag-alarm' },
      offline: { label: '✕ 离线断网', cls: 'tag-offline' }
    }[dev.status];

    document.getElementById('drawer-host').textContent = dev.hostname;
    document.getElementById('drawer-tags').innerHTML = `
      <span class="tag ${statusMeta.cls}">${statusMeta.label}</span>
      <span class="tag ${typeMeta.cls}">${typeMeta.label}</span>
      <span class="tag tag-layer">层高 ${dev.layer || '1F'}</span>
    `;

    const alarmBox = document.getElementById('drawer-alarm-box');
    if (dev.status !== 'online') {
      alarmBox.style.display = 'block';
      alarmBox.textContent = `告警说明：${dev.alarmReason || '检测到运行状态异常，请及时现场核查。'}`;
    } else {
      alarmBox.style.display = 'none';
    }

    document.getElementById('drawer-location').textContent = dev.location;
    document.getElementById('drawer-bay').textContent = dev.bay;
    document.getElementById('drawer-layer').textContent = dev.layer || '1F';
    document.getElementById('drawer-ip').textContent = dev.ip || '—';
    document.getElementById('drawer-mac').textContent = dev.mac || '—';
    document.getElementById('drawer-os').textContent = dev.os || 'Windows 10 IoT';
    document.getElementById('drawer-owner').textContent = dev.owner || '自动化课';
    document.getElementById('drawer-uv').textContent = `(${dev.u.toFixed(3)}, ${dev.v.toFixed(3)})`;
    document.getElementById('drawer-type-text').textContent = typeMeta.label;

    // Site Photo or Built-in SVG Schematic
    const photoBox = document.getElementById('site-photo-canvas');
    if (dev.sitePhotoDataUrl) {
      photoBox.innerHTML = `<img src="${dev.sitePhotoDataUrl}" alt="现场实拍图" />`;
    } else {
      photoBox.innerHTML = PRESET.buildSiteSchematicSVG(dev);
    }

    renderDrawerPerformance(dev);
    renderSensorChart(dev);
  }

  function renderDrawerPerformance(dev) {
    const barColor = (val) => (val >= 85 ? '#ef4444' : val >= 72 ? '#f59e0b' : '#22c55e');
    const bars = [
      { label: 'CPU 占用率', val: dev.cpu },
      { label: '内存占用 (RAM)', val: dev.mem },
      { label: '系统盘 C: 占用', val: dev.diskC },
      { label: '数据盘 D: 占用', val: dev.diskD }
    ];

    document.getElementById('drawer-perf-bars').innerHTML = bars.map((b) => {
      const col = barColor(b.val);
      return `
        <div class="perf-row">
          <div class="perf-row-top">
            <span style="color:var(--text-secondary);">${b.label}</span>
            <span style="font-family:var(--font-mono);font-weight:700;color:${col};">${b.val}%</span>
          </div>
          <div class="perf-bar-track">
            <div class="perf-bar-fill" style="width:${Math.min(100, b.val)}%;background:${col};"></div>
          </div>
        </div>
      `;
    }).join('');

    const badge = document.getElementById('drawer-perf-badge');
    if (dev.status === 'offline') {
      badge.textContent = '主机离线'; badge.style.color = '#f87171';
    } else if (dev.diskC >= 85 || dev.cpu >= 85) {
      badge.textContent = '高负载 / 磁盘预警'; badge.style.color = '#fbbf24';
    } else {
      badge.textContent = '运行健康'; badge.style.color = '#86efac';
    }

    document.getElementById('drawer-latency').textContent = dev.latency == null ? 'TIMEOUT' : `${dev.latency.toFixed(1)} ms`;
    document.getElementById('drawer-latency').style.color = dev.latency == null ? '#f87171' : '#86efac';
    document.getElementById('drawer-uptime').textContent = dev.uptime || '—';

    const daemons = dev.daemons || [{ name: 'EAP_Agent.exe', ok: dev.status !== 'offline' }];
    document.getElementById('drawer-daemons').innerHTML = daemons.map((dm) => `
      <div class="daemon-item">
        <span>${dm.name}</span>
        <span class="daemon-status ${dm.ok ? 'daemon-ok' : 'daemon-bad'}">${dm.ok ? '● 运行中' : '✕ 异常停止'}</span>
      </div>
    `).join('');
  }

  function renderSensorChart(dev) {
    const s = dev.sensor;
    if (!s) return;

    const latest = s.history[s.history.length - 1];
    const breach = latest > s.highLimit || latest < s.lowLimit || dev.status === 'offline';

    document.getElementById('drawer-sensor-title').textContent = `📈 ${s.label}（近 30 采样点）`;
    const curEl = document.getElementById('drawer-sensor-current');
    curEl.textContent = dev.status === 'offline' ? 'NO SIGNAL' : `${latest.toFixed(2)} ${s.unit}`;
    curEl.classList.toggle('breach', breach);

    document.getElementById('drawer-sensor-limits').textContent = `阈值 [${s.lowLimit} ~ ${s.highLimit} ${s.unit}]`;
    const stEl = document.getElementById('drawer-sensor-state');
    stEl.textContent = breach ? '⚠ 超阈值 / 断联' : '● 正常区间';
    stEl.style.color = breach ? '#f87171' : '#5eead4';

    const canvas = document.getElementById('sensor-chart-canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = canvas.clientWidth || 340;
    const cssH = 98;
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    const pad = { l: 38, r: 10, t: 12, b: 18 };
    const cw = cssW - pad.l - pad.r;
    const ch = cssH - pad.t - pad.b;

    const minV = Math.min(s.min, ...s.history);
    const maxV = Math.max(s.max, ...s.history);
    const span = Math.max(0.001, maxV - minV);
    const toY = (v) => pad.t + ch - ((v - minV) / span) * ch;
    const toX = (idx) => pad.l + (idx / Math.max(1, s.history.length - 1)) * cw;

    // Grid lines
    ctx.strokeStyle = 'rgba(148, 174, 203, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 3; i++) {
      const y = pad.t + (ch / 3) * i;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(cssW - pad.r, y); ctx.stroke();
      const val = maxV - (span / 3) * i;
      ctx.fillStyle = '#647f9e';
      ctx.font = '10px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(val.toFixed(span < 3 ? 2 : 1), pad.l - 5, y + 3);
    }

    // Upper & Lower dashed threshold lines
    const hiY = toY(s.highLimit);
    const loY = toY(s.lowLimit);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(pad.l, hiY); ctx.lineTo(cssW - pad.r, hiY); ctx.stroke();

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.beginPath(); ctx.moveTo(pad.l, loY); ctx.lineTo(cssW - pad.r, loY); ctx.stroke();
    ctx.restore();

    // Area gradient under curve
    const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ch);
    grad.addColorStop(0, breach ? 'rgba(239, 68, 68, 0.36)' : 'rgba(45, 212, 191, 0.34)');
    grad.addColorStop(1, 'rgba(5, 12, 25, 0)');

    ctx.beginPath();
    s.history.forEach((v, i) => {
      const x = toX(i);
      const y = toY(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.lineTo(toX(s.history.length - 1), pad.t + ch);
    ctx.lineTo(toX(0), pad.t + ch);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Main polyline
    ctx.beginPath();
    s.history.forEach((v, i) => {
      const x = toX(i);
      const y = toY(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = breach ? '#f87171' : '#2dd4bf';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Latest sample dot
    const lastX = toX(s.history.length - 1);
    const lastY = toY(latest);
    ctx.fillStyle = breach ? '#ef4444' : '#5eead4';
    ctx.beginPath(); ctx.arc(lastX, lastY, 3.6, 0, Math.PI * 2); ctx.fill();
  }

  // ==================== SEARCH BOX ====================
  const searchInput = document.getElementById('search-input');
  const searchDropdown = document.getElementById('search-dropdown');
  const searchClearBtn = document.getElementById('search-clear-btn');
  let searchResults = [];
  let searchActiveIdx = 0;

  function runSearch(query) {
    const q = query.trim().toLowerCase();
    searchClearBtn.classList.toggle('visible', q.length > 0);
    if (!q) {
      searchDropdown.classList.remove('open');
      searchResults = [];
      return;
    }

    searchResults = state.devices.filter((d) => {
      const hay = `${d.hostname} ${d.ip} ${d.bay} ${d.location} ${d.owner} ${d.layer} ${d.type}`.toLowerCase();
      return hay.includes(q);
    }).slice(0, 10);

    searchActiveIdx = 0;
    if (searchResults.length === 0) {
      searchDropdown.innerHTML = '<div style="padding:12px;text-align:center;color:#94aecb;">未找到匹配的设备，请尝试 Hostname / IP / Bay / 柱位</div>';
    } else {
      searchDropdown.innerHTML = searchResults.map((d, idx) => `
        <div class="search-item ${idx === 0 ? 'active' : ''}" data-dev-id="${d.id}">
          <div class="search-item-top">
            <span class="search-item-host"><span class="dot dot-${d.status}"></span>${d.hostname}</span>
            <span style="font-size:10.5px;color:#7dd3fc;font-family:var(--font-mono);">${d.bay} · ${d.layer}</span>
          </div>
          <div class="search-item-meta">${d.ip} · ${d.location}</div>
        </div>
      `).join('');

      searchDropdown.querySelectorAll('.search-item').forEach((item) => {
        item.addEventListener('click', () => {
          flyToDevice(item.dataset.devId, true);
          searchDropdown.classList.remove('open');
        });
      });
    }
    searchDropdown.classList.add('open');
  }

  searchInput.addEventListener('input', (e) => runSearch(e.target.value));
  searchInput.addEventListener('focus', () => { if (searchInput.value.trim()) runSearch(searchInput.value); });
  searchInput.addEventListener('keydown', (e) => {
    if (!searchDropdown.classList.contains('open') || searchResults.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      searchActiveIdx = (searchActiveIdx + 1) % searchResults.length;
      highlightSearchItem();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      searchActiveIdx = (searchActiveIdx - 1 + searchResults.length) % searchResults.length;
      highlightSearchItem();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      flyToDevice(searchResults[searchActiveIdx].id, true);
      searchDropdown.classList.remove('open');
    } else if (e.key === 'Escape') {
      searchDropdown.classList.remove('open');
    }
  });

  function highlightSearchItem() {
    searchDropdown.querySelectorAll('.search-item').forEach((el, i) => {
      el.classList.toggle('active', i === searchActiveIdx);
    });
  }

  searchClearBtn.addEventListener('click', () => {
    searchInput.value = '';
    runSearch('');
    searchInput.focus();
  });

  document.addEventListener('click', (e) => {
    if (!document.getElementById('search-wrap').contains(e.target)) {
      searchDropdown.classList.remove('open');
    }
  });

  // ==================== FILTER & TOOLBAR ACTIONS ====================
  function setFilter(nextFilter) {
    state.filter = nextFilter;
    document.querySelectorAll('#filter-group .btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === nextFilter);
    });
    document.querySelectorAll('#kpi-strip .kpi-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.kpiFilter === nextFilter && !card.classList.contains('kpi-online'));
    });
    rebuildDevices3D();
  }

  document.querySelectorAll('#filter-group .btn').forEach((btn) => {
    btn.addEventListener('click', () => setFilter(btn.dataset.filter));
  });
  document.querySelectorAll('#kpi-strip .kpi-card').forEach((card) => {
    card.addEventListener('click', () => setFilter(card.dataset.kpiFilter));
  });

  document.getElementById('btn-view-25d').addEventListener('click', () => setViewPreset('25d'));
  document.getElementById('btn-view-2d').addEventListener('click', () => setViewPreset('2d'));
  document.getElementById('btn-view-reset').addEventListener('click', () => {
    setFilter('all');
    state.selectedId = null;
    drawerEl.classList.remove('open');
    updateSelectionVisuals();
    setViewPreset('25d');
    showToast('视角与筛选已全局复位', 'info');
  });

  document.getElementById('btn-toggle-labels').addEventListener('click', (e) => {
    state.showLabels = !state.showLabels;
    e.currentTarget.classList.toggle('active', state.showLabels);
    deviceMeshes.forEach((entry) => { entry.label.visible = state.showLabels; });
  });

  // Local Fab Floorplan Upload (100% Client-side, Zero Upload!)
  const mapFileInput = document.getElementById('input-map-file');
  document.getElementById('btn-load-map').addEventListener('click', () => mapFileInput.click());
  mapFileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        state.sourceMapImage = img;
        state.customMapName = file.name;
        refreshFloorTextureAndScale();
        rebuildBayZones();
        rebuildDevices3D();
        document.getElementById('telemetry-map-mode').textContent = `底图: ${file.name} (本地)`;
        showToast(`已纯本地加载底图「${file.name}」，所有归一化坐标已自动对齐！`, 'success');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  // Dark Tech Filter Toggle
  document.getElementById('btn-dark-filter').addEventListener('click', (e) => {
    state.darkFilter = !state.darkFilter;
    e.currentTarget.classList.toggle('active', state.darkFilter);
    e.currentTarget.textContent = state.darkFilter ? '🌙 暗黑科技滤镜' : '☀️ 浅色原图模式';
    refreshFloorTextureAndScale();
    showToast(state.darkFilter ? '已开启大屏暗黑科技滤镜（白底自动反相深海蓝）' : '已切换为浅色原图模式', 'info');
  });

  // Left Sidebar Collapse / Expand
  const leftHud = document.getElementById('hud-left');
  document.getElementById('btn-collapse-left').addEventListener('click', () => leftHud.classList.add('collapsed'));
  document.getElementById('btn-expand-left').addEventListener('click', () => leftHud.classList.remove('collapsed'));

  // Drawer Controls
  document.getElementById('btn-drawer-close').addEventListener('click', () => {
    drawerEl.classList.remove('open');
    state.selectedId = null;
    updateSelectionVisuals();
  });
  document.getElementById('btn-drawer-focus').addEventListener('click', () => {
    if (state.selectedId) flyToDevice(state.selectedId, true);
  });
  document.getElementById('btn-drawer-edit').addEventListener('click', () => {
    const dev = state.devices.find((d) => d.id === state.selectedId);
    if (dev) openDeviceModal(dev);
  });

  // Local Site Photo Upload for Device ("最后一米现场实拍图")
  const sitePhotoInput = document.getElementById('input-site-photo');
  document.getElementById('btn-upload-site-photo').addEventListener('click', () => sitePhotoInput.click());
  sitePhotoInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    const dev = state.devices.find((d) => d.id === state.selectedId);
    if (!file || !dev) return;
    const reader = new FileReader();
    reader.onload = () => {
      dev.sitePhotoDataUrl = reader.result;
      openDetailDrawer(dev);
      showToast(`已本地预览「${dev.hostname}」现场实拍图（不出本机）`, 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });

  // ==================== LIVE SIMULATION & FAULT DRILL ====================
  document.getElementById('btn-sim-toggle').addEventListener('click', (e) => {
    state.simRunning = !state.simRunning;
    e.currentTarget.classList.toggle('active', state.simRunning);
    e.currentTarget.textContent = state.simRunning ? '⚡ 实时波动: 开' : '⚡ 实时波动: 关';
  });

  document.getElementById('btn-drill-fault').addEventListener('click', (e) => {
    if (!state.drillActive) {
      // Trigger a dramatic live demo fault in Bay-01 and Stocker
      state.drillActive = true;
      state.drillSnapshot = cloneDevices(state.devices);
      const target1 = state.devices.find((d) => d.hostname === 'FAB2-SEN-B01-01') || state.devices[0];
      const target2 = state.devices.find((d) => d.hostname === 'FAB2-STK-R01-2F') || state.devices[state.devices.length - 1];
      if (target1) {
        target1.status = 'alarm';
        target1.alarmReason = '[演练] Bay-01 光刻区微振超标 (1.58 mm/s > 1.20 mm/s)，触发 Bay 级联动红光告警！';
        target1.sensor.history.push(1.58);
        target1.sensor.history.shift();
      }
      if (target2) {
        target2.status = 'offline';
        target2.latency = null;
        target2.cpu = 0; target2.mem = 0;
        target2.alarmReason = '[演练] Stocker R01 2F 货架电脑断网失联！';
      }
      e.currentTarget.classList.add('btn-danger');
      e.currentTarget.textContent = '✅ 恢复演练状态';
      rebuildDevices3D();
      refreshAllUI();
      if (target1) flyToDevice(target1.id, true);
      showToast('🚨 故障演练已触发：Bay-01 与 Stocker 货架区联动红光告警！', 'danger');
    } else {
      state.drillActive = false;
      if (state.drillSnapshot) {
        state.devices = state.drillSnapshot;
        state.drillSnapshot = null;
      }
      e.currentTarget.classList.remove('btn-danger');
      e.currentTarget.textContent = '🚨 故障演练';
      rebuildDevices3D();
      refreshAllUI();
      if (state.selectedId) {
        const cur = state.devices.find((d) => d.id === state.selectedId);
        if (cur) openDetailDrawer(cur);
      }
      showToast('已恢复演练前正常监控态', 'success');
    }
  });

  // Periodic real-time telemetry jitter (every 1.4s)
  setInterval(() => {
    if (!state.simRunning) return;
    state.devices.forEach((dev) => {
      if (dev.status === 'offline') return;
      dev.cpu = Math.max(8, Math.min(98, Math.round(dev.cpu + (Math.random() - 0.5) * 4)));
      dev.mem = Math.max(18, Math.min(95, Math.round(dev.mem + (Math.random() - 0.5) * 2)));
      if (dev.latency != null) {
        dev.latency = Math.max(0.8, Number((dev.latency + (Math.random() - 0.5) * 0.4).toFixed(1)));
      }
      if (dev.sensor && Array.isArray(dev.sensor.history)) {
        const s = dev.sensor;
        const last = s.history[s.history.length - 1];
        const mid = (s.lowLimit + s.highLimit) / 2;
        const step = (s.highLimit - s.lowLimit) * 0.06;
        let next = last + (Math.random() - 0.5) * step;
        // Gently pull back toward normal band unless in alarm status
        if (dev.status !== 'alarm') {
          next += (mid - last) * 0.14;
          next = Math.max(s.lowLimit + step * 0.5, Math.min(s.highLimit - step * 0.5, next));
        } else {
          next = Math.max(s.highLimit + step * 0.4, Math.min(s.max, next));
        }
        s.history.push(Number(next.toFixed(2)));
        if (s.history.length > 30) s.history.shift();
      }
    });

    if (state.selectedId && drawerEl.classList.contains('open')) {
      const dev = state.devices.find((d) => d.id === state.selectedId);
      if (dev) {
        renderDrawerPerformance(dev);
        renderSensorChart(dev);
      }
    }
  }, 1400);

  // ==================== EDIT / PIN MODE & MODAL ====================
  const editBar = document.getElementById('edit-bar');
  const btnEditMode = document.getElementById('btn-edit-mode');

  function setEditMode(enabled) {
    state.editMode = enabled;
    btnEditMode.classList.toggle('active', enabled);
    editBar.classList.toggle('visible', enabled);
    container.classList.toggle('edit-mode', enabled);
    if (enabled) {
      showToast('已进入编辑 / 打点模式：点击空地新增点位，按住电脑拖拽移动', 'warn');
    }
  }

  btnEditMode.addEventListener('click', () => setEditMode(!state.editMode));
  document.getElementById('btn-exit-edit').addEventListener('click', () => setEditMode(false));

  document.getElementById('btn-save-layout').addEventListener('click', () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.devices));
      showToast(`已保存 ${state.devices.length} 台设备布局至浏览器本地存储 (localStorage)`, 'success');
    } catch (e) {
      showToast('保存失败（可能包含过大的实拍图超出本地配额），建议使用导出 JSON', 'warn');
    }
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    const payload = {
      schema: 'fab-digital-twin-ledger-v1',
      exportedAt: new Date().toISOString(),
      mapName: state.customMapName,
      devices: state.devices
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fab-automation-ledger-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出 JSON 台账文件', 'success');
  });

  const jsonFileInput = document.getElementById('input-json-file');
  document.getElementById('btn-import-json').addEventListener('click', () => jsonFileInput.click());
  jsonFileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const list = Array.isArray(parsed) ? parsed : parsed.devices;
        if (!Array.isArray(list) || list.length === 0) throw new Error('无效格式');
        state.devices = list;
        rebuildDevices3D();
        refreshAllUI();
        showToast(`成功导入 ${list.length} 台设备台账！`, 'success');
      } catch (err) {
        showToast('JSON 解析失败，请确认文件为导出的台账格式', 'danger');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('btn-reset-default').addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    state.devices = cloneDevices(PRESET.DEFAULT_DEVICES);
    state.selectedId = null;
    drawerEl.classList.remove('open');
    rebuildDevices3D();
    refreshAllUI();
    showToast('已恢复默认 32 台 Fab 示例设备台账', 'info');
  });

  // Modal Form
  const modalEl = document.getElementById('device-modal');
  const formEl = document.getElementById('device-form');
  let pendingNewUV = { u: 0.5, v: 0.5 };

  function openDeviceModal(existingDev, newPos) {
    const isEdit = Boolean(existingDev);
    document.getElementById('modal-title').textContent = isEdit ? `编辑点位 · ${existingDev.hostname}` : '新增自动化电脑点位';
    document.getElementById('btn-modal-delete').style.display = isEdit ? 'inline-flex' : 'none';

    if (isEdit) {
      document.getElementById('form-id').value = existingDev.id;
      document.getElementById('form-hostname').value = existingDev.hostname;
      document.getElementById('form-type').value = existingDev.type;
      document.getElementById('form-bay').value = existingDev.bay;
      document.getElementById('form-layer').value = existingDev.layer || '1F';
      document.getElementById('form-ip').value = existingDev.ip || '';
      document.getElementById('form-status').value = existingDev.status || 'online';
      document.getElementById('form-owner').value = existingDev.owner || '';
      document.getElementById('form-location').value = existingDev.location || '';
      pendingNewUV = { u: existingDev.u, v: existingDev.v };
      document.getElementById('form-uv').value = `${existingDev.u.toFixed(4)}, ${existingDev.v.toFixed(4)}`;
    } else {
      const idx = state.devices.length + 1;
      const bay = newPos.bay || 'Bay-01';
      const bayShort = bay === 'Stocker' ? 'STK' : bay.replace('Bay-', 'B');
      document.getElementById('form-id').value = '';
      document.getElementById('form-hostname').value = `FAB2-SEN-${bayShort}-${String(idx).padStart(2, '0')}`;
      document.getElementById('form-type').value = bay === 'Stocker' ? 'rack' : 'sensor';
      document.getElementById('form-bay').value = bay;
      document.getElementById('form-layer').value = '1F';
      document.getElementById('form-ip').value = `10.68.19.${100 + idx}`;
      document.getElementById('form-status').value = 'online';
      document.getElementById('form-owner').value = '自动化课工程师';
      document.getElementById('form-location').value = `${bay} 走廊侧柱位机柜 1F`;
      pendingNewUV = { u: newPos.u, v: newPos.v };
      document.getElementById('form-uv').value = `${newPos.u.toFixed(4)}, ${newPos.v.toFixed(4)}`;
    }

    modalEl.classList.add('open');
  }

  function closeDeviceModal() {
    modalEl.classList.remove('open');
  }

  document.getElementById('btn-modal-close').addEventListener('click', closeDeviceModal);
  document.getElementById('btn-modal-cancel').addEventListener('click', closeDeviceModal);

  document.getElementById('btn-modal-delete').addEventListener('click', () => {
    const id = document.getElementById('form-id').value;
    const idx = state.devices.findIndex((d) => d.id === id);
    if (idx !== -1) {
      const removed = state.devices.splice(idx, 1)[0];
      if (state.selectedId === id) {
        state.selectedId = null;
        drawerEl.classList.remove('open');
      }
      rebuildDevices3D();
      refreshAllUI();
      showToast(`已删除点位 ${removed.hostname}`, 'warn');
    }
    closeDeviceModal();
  });

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('form-id').value;
    const hostname = document.getElementById('form-hostname').value.trim();
    const type = document.getElementById('form-type').value;
    const bay = document.getElementById('form-bay').value;
    const layer = document.getElementById('form-layer').value;
    const ip = document.getElementById('form-ip').value.trim();
    const status = document.getElementById('form-status').value;
    const owner = document.getElementById('form-owner').value.trim();
    const location = document.getElementById('form-location').value.trim();

    if (id) {
      const dev = state.devices.find((d) => d.id === id);
      if (dev) {
        Object.assign(dev, { hostname, type, bay, layer, ip, status, owner, location });
        if (status === 'offline') dev.latency = null;
        else if (dev.latency == null) dev.latency = 1.8;
        rebuildDevices3D();
        refreshAllUI();
        if (state.selectedId === dev.id) openDetailDrawer(dev);
        showToast(`已更新点位 ${hostname}`, 'success');
      }
    } else {
      const newDev = {
        id: 'dev-' + Date.now(),
        hostname,
        type,
        bay,
        u: pendingNewUV.u,
        v: pendingNewUV.v,
        layer,
        status,
        ip: ip || '10.68.19.200',
        mac: '00:1B:44:99:AA:01',
        os: type === 'sensor' ? 'Ubuntu 22.04 LTS RT' : 'Windows 10 IoT LTSC 2021',
        owner: owner || '自动化课',
        location,
        cpu: status === 'offline' ? 0 : 28,
        mem: status === 'offline' ? 0 : 46,
        diskC: status === 'warning' ? 88 : 52,
        diskD: 40,
        latency: status === 'offline' ? null : 1.9,
        uptime: status === 'offline' ? '离线' : '01d 04h 12m',
        daemons: [
          { name: type === 'sensor' ? 'SensorCollector.service' : type === 'rack' ? 'StockerLink.exe' : 'EAP_Agent.exe', ok: status !== 'offline' },
          { name: 'WatchdogSvc', ok: status !== 'offline' }
        ],
        sensor: {
          label: type === 'sensor' ? 'CDA 压缩空气气压' : '机柜环境温度',
          unit: type === 'sensor' ? 'MPa' : '°C',
          min: type === 'sensor' ? 0.5 : 18,
          max: type === 'sensor' ? 0.8 : 35,
          lowLimit: type === 'sensor' ? 0.58 : 20,
          highLimit: type === 'sensor' ? 0.72 : 30,
          history: Array.from({ length: 30 }, () => type === 'sensor' ? 0.65 : 23.5)
        }
      };
      state.devices.push(newDev);
      rebuildDevices3D();
      refreshAllUI();
      flyToDevice(newDev.id, true);
      showToast(`已新增点位 ${hostname} (${bay} · ${layer})`, 'success');
    }

    closeDeviceModal();
  });

  // ==================== TOAST HELPER ====================
  function showToast(msg, type = 'info') {
    const tc = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    tc.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  // ==================== INITIAL BUILD ====================
  rebuildBayZones();
  rebuildDevices3D();
  refreshAllUI();

  // ==================== ANIMATION LOOP (60 FPS LIGHTWEIGHT) ====================
  const fpsEl = document.getElementById('telemetry-fps');
  const trisEl = document.getElementById('telemetry-tris');
  let frameCount = 0;
  let lastFpsTime = performance.now();

  function animate(now) {
    requestAnimationFrame(animate);
    const t = now * 0.001;

    // Smooth Camera Fly-To
    if (cameraAnim) {
      const p = Math.min(1, (now - cameraAnim.startTime) / cameraAnim.duration);
      const ease = 1 - Math.pow(1 - p, 3);
      camera.position.lerpVectors(cameraAnim.startPos, cameraAnim.endPos, ease);
      controls.target.lerpVectors(cameraAnim.startLook, cameraAnim.endLook, ease);
      if (p >= 1) cameraAnim = null;
    }

    controls.update();

    // Animate Bay Red Breathing Glow for Alarmed Bays
    const redPulse = 0.5 + 0.5 * Math.sin(t * 3.6);
    bayVisuals.forEach((vis) => {
      if (vis.alertLevel === 'alarm') {
        vis.borderMat.opacity = 0.45 + redPulse * 0.55;
        vis.fillMat.opacity = 0.05 + redPulse * 0.14;
      }
    });

    // Animate Device Beacons, Signal Rings & Alarm Ripples
    deviceMeshes.forEach((entry) => {
      const st = entry.device.status;
      if (entry.beacon) {
        entry.beacon.rotation.y = t * 1.4;
        const speed = st === 'alarm' || st === 'offline' ? 6.5 : st === 'warning' ? 3.2 : 1.6;
        const sc = 0.88 + 0.22 * Math.sin(t * speed);
        entry.beacon.scale.setScalar(sc);
      }
      if (entry.signalRing) {
        entry.signalRing.rotation.z = t * 1.8;
      }
      if (entry.ripple) {
        const phase = (t * 0.95) % 1;
        const s = 0.9 + phase * 2.5;
        entry.ripple.scale.set(s, s, 1);
        entry.ripple.material.opacity = (1 - phase) * 0.85;
      }
    });

    // Animate Selected Spotlight Ring
    if (spotlightMesh.visible) {
      const s = 1.0 + 0.12 * Math.sin(t * 4.5);
      spotlightMesh.scale.set(s, s, 1);
      spotlightMesh.rotation.z = t * 0.8;
    }

    // Animate Sensor Acquisition Pulse Dots
    animatedSensorLines.forEach((item) => {
      const u = (t * 0.55 + item.phase) % 1;
      item.curve.getPoint(u, item.pulse.position);
    });

    renderer.render(scene, camera);

    // Lightweight FPS & Triangle telemetry (updated once per 600ms)
    frameCount++;
    if (now - lastFpsTime >= 600) {
      const fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
      fpsEl.textContent = `${Math.min(144, fps)} FPS`;
      trisEl.textContent = `${renderer.info.render.triangles.toLocaleString()} tris · ${renderer.info.render.calls} draws`;
      frameCount = 0;
      lastFpsTime = now;
    }
  }

  requestAnimationFrame(animate);

  // Resize handler
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Expose tiny debug hook for automated smoke verification
  window.__FAB_TWIN__ = {
    state,
    flyToDevice,
    flyToBay,
    setViewPreset,
    setEditMode,
    getDeviceCount: () => state.devices.length,
    getRenderInfo: () => ({ ...renderer.info.render })
  };
})();
