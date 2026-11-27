/* Interactive Three.js WebGL PBR Switchgear Twin + Canvas2D Graceful Fallback
 * Models 4 engineered assemblies: PCC Panel, MCC Panel, A.P.F.C. Panel, and Bus Duct.
 * Supports: 360-deg damped Orbit, Zoom, Hinged Door Cutaway, CAD Wireframe Overlay,
 * Exploded Assembly separation, Live 3-Phase Current Flow, and Subsystem Focus Camera. */

(function () {
  const canvas = document.getElementById('panel3d');
  if (!canvas) return;

  const explodeInput = document.getElementById('explode-range');
  const explodeReadout = document.getElementById('explode-readout');
  const explodeToggle = document.getElementById('explode-toggle');
  const doorsToggle = document.getElementById('doors-toggle');
  const wireframeToggle = document.getElementById('wireframe-toggle');
  const flowToggle = document.getElementById('flow-toggle');
  const viewResetBtn = document.getElementById('view-reset');
  const camPresetBtns = document.querySelectorAll('[data-cam]');
  const presetBtns = document.querySelectorAll('[data-preset]');
  const pinBtns = document.querySelectorAll('[data-pin]');
  const modelLabel = document.getElementById('cad-model-name');
  const calloutTitle = document.getElementById('pin-callout-title');
  const calloutText = document.getElementById('pin-callout-text');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PRESETS = {
    pcc: {
      name: 'PCC Switchboard (3-Bay Incomer + Feeders)',
      shortName: 'PCC Panel',
      yaw: -0.58,
      pitch: 0.24,
      dist: 6.2,
      calloutDesc: {
        enclosure: 'Modular CRCA steel cubicles with bolted plinth channels and top/bottom cable gland entry.',
        busbar: 'Electrolytic copper R-Y-B + Neutral busbar chamber secured by red DMC epoxy insulator cleats.',
        breakers: 'Central Air Circuit Breaker (ACB) incomer flanked by multi-tier outgoing MCCB feeders.',
        fascia: 'Hinged instrument doors with digital multifunction meter and R-Y-B phase LED indicators.'
      }
    },
    mcc: {
      name: 'Motor Control Centre (Modular Starter Tiers)',
      shortName: 'Motor Control Centre',
      yaw: -0.52,
      pitch: 0.26,
      dist: 6.4,
      calloutDesc: {
        enclosure: '4-column compartmentalized sheet-steel frame with dedicated right-side cable alley.',
        busbar: 'Horizontal main bars feeding insulated vertical copper dropper risers across motor buckets.',
        breakers: 'Fixed and draw-out motor feeder starters with thermal overload and contactor protection.',
        fascia: 'Per-compartment selector switches, start/stop push buttons, and motor run LEDs.'
      }
    },
    apfc: {
      name: 'A.P.F.C. Panel (8-Stage Capacitor Bank)',
      shortName: 'A.P.F.C. Panel',
      yaw: -0.60,
      pitch: 0.22,
      dist: 5.7,
      calloutDesc: {
        enclosure: 'Twin-bay ventilated steel enclosure with louvered thermal exhaust slots for capacitor cooling.',
        busbar: 'Heavy main distribution bars supplying staged detuned reactors and cylindrical capacitor cans.',
        breakers: 'Capacitor-duty contactors and detuned harmonic reactors switching reactive power in steps.',
        fascia: 'Microprocessor APFC relay controller monitoring power factor in real time.'
      }
    },
    busduct: {
      name: 'Metal-Enclosed Bus Duct & Tap-Off Riser',
      shortName: 'Bus Duct',
      yaw: -0.66,
      pitch: 0.30,
      dist: 6.1,
      calloutDesc: {
        enclosure: 'Powder-coated CRCA/aluminium protective housing with bolted inspection flanges and L-riser.',
        busbar: 'Rigid 4-pole copper busbars suspended on high-strength insulated FRP spacer blocks.',
        breakers: 'Plug-in Tap-Off box with rotary isolator allowing branch feeds without shutdown.',
        fascia: 'Gasketed inspection covers and lifting lugs aligned for transformer-to-PCC coupling.'
      }
    }
  };

  const state = {
    preset: 'pcc',
    pin: 'breakers',
    yaw: PRESETS.pcc.yaw,
    pitch: PRESETS.pcc.pitch,
    dist: PRESETS.pcc.dist,
    targetYaw: PRESETS.pcc.yaw,
    targetPitch: PRESETS.pcc.pitch,
    targetDist: PRESETS.pcc.dist,
    explode: 0.14,
    targetExplode: 0.14,
    doorsOpen: 0.0,
    targetDoorsOpen: 0.0,
    wireframe: false,
    flowActive: !reducedMotion,
    autoSpin: !reducedMotion,
    dragging: false,
    hovered: false,
    visible: true,
    lastX: 0,
    lastY: 0,
    velX: 0,
    velY: 0
  };

  function updateUI() {
    const info = PRESETS[state.preset];
    if (modelLabel) modelLabel.textContent = info.name;
    if (explodeReadout) explodeReadout.textContent = Math.round(state.targetExplode * 100) + '%';
    if (explodeInput) explodeInput.value = String(Math.round(state.targetExplode * 100));
    if (explodeToggle) explodeToggle.setAttribute('aria-pressed', String(state.targetExplode > 0.55));
    if (doorsToggle) {
      const open = state.targetDoorsOpen > 0.5;
      doorsToggle.setAttribute('aria-pressed', String(open));
      doorsToggle.textContent = open ? 'Close doors' : 'Open doors';
    }
    if (wireframeToggle) wireframeToggle.setAttribute('aria-pressed', String(state.wireframe));
    if (flowToggle) flowToggle.setAttribute('aria-pressed', String(state.flowActive));

    const labels = {
      enclosure: 'Frame & Enclosure',
      busbar: 'Copper Busbars',
      breakers: 'Breakers & Internals',
      fascia: 'Metering & Fascia'
    };
    if (calloutTitle) calloutTitle.textContent = info.shortName + ': ' + labels[state.pin];
    if (calloutText) calloutText.textContent = info.calloutDesc[state.pin];

    presetBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === state.preset)));
    pinBtns.forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.pin === state.pin)));
  }

  function applyCamPreset(camName) {
    state.autoSpin = false;
    const base = PRESETS[state.preset];
    if (camName === 'iso') {
      state.targetYaw = base.yaw;
      state.targetPitch = base.pitch;
      state.targetDist = base.dist;
    } else if (camName === 'front') {
      state.targetYaw = 0;
      state.targetPitch = 0.08;
      state.targetDist = base.dist - 0.35;
    } else if (camName === 'top') {
      state.targetYaw = -0.35;
      state.targetPitch = 0.92;
      state.targetDist = base.dist;
      state.targetExplode = Math.max(state.targetExplode, 0.35);
    } else if (camName === 'interior') {
      state.targetYaw = -0.32;
      state.targetPitch = 0.16;
      state.targetDist = base.dist - 0.7;
      state.targetDoorsOpen = 1.0;
    }
    updateUI();
  }

  function bindControls() {
    presetBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.preset;
        if (!PRESETS[key]) return;
        state.preset = key;
        state.targetYaw = PRESETS[key].yaw;
        state.targetPitch = PRESETS[key].pitch;
        state.targetDist = PRESETS[key].dist;
        state.autoSpin = false;
        if (typeof rebuildSwitchgear === 'function') rebuildSwitchgear();
        updateUI();
      });
    });

    pinBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.pin = btn.dataset.pin;
        state.autoSpin = false;
        if (state.pin === 'busbar') {
          state.targetDoorsOpen = 1.0;
          state.targetExplode = Math.max(state.targetExplode, 0.42);
          state.targetYaw = -0.45;
          state.targetPitch = 0.48;
        } else if (state.pin === 'breakers') {
          state.targetDoorsOpen = 1.0;
          state.targetYaw = -0.36;
          state.targetPitch = 0.16;
        } else if (state.pin === 'fascia') {
          state.targetDoorsOpen = 0.0;
          state.targetExplode = 0.08;
          state.targetYaw = -0.18;
          state.targetPitch = 0.12;
        } else if (state.pin === 'enclosure') {
          state.targetExplode = 0.65;
          state.targetYaw = -0.72;
          state.targetPitch = 0.28;
        }
        updateUI();
      });
    });

    if (explodeInput) {
      explodeInput.addEventListener('input', () => {
        state.targetExplode = Number(explodeInput.value) / 100;
        if (explodeReadout) explodeReadout.textContent = explodeInput.value + '%';
        if (explodeToggle) explodeToggle.setAttribute('aria-pressed', String(state.targetExplode > 0.55));
      });
    }

    if (explodeToggle) {
      explodeToggle.addEventListener('click', () => {
        state.targetExplode = state.targetExplode > 0.5 ? 0.08 : 0.85;
        updateUI();
      });
    }

    if (doorsToggle) {
      doorsToggle.addEventListener('click', () => {
        state.targetDoorsOpen = state.targetDoorsOpen > 0.5 ? 0.0 : 1.0;
        updateUI();
      });
    }

    if (wireframeToggle) {
      wireframeToggle.addEventListener('click', () => {
        state.wireframe = !state.wireframe;
        if (typeof applyWireframeMode === 'function') applyWireframeMode();
        updateUI();
      });
    }

    if (flowToggle) {
      flowToggle.addEventListener('click', () => {
        state.flowActive = !state.flowActive;
        updateUI();
      });
    }

    if (viewResetBtn) {
      viewResetBtn.addEventListener('click', () => {
        state.targetExplode = 0.14;
        state.targetDoorsOpen = 0.0;
        state.wireframe = false;
        if (typeof applyWireframeMode === 'function') applyWireframeMode();
        applyCamPreset('iso');
      });
    }

    camPresetBtns.forEach((b) => {
      b.addEventListener('click', () => applyCamPreset(b.dataset.cam));
    });

    canvas.addEventListener('pointerdown', (e) => {
      state.dragging = true;
      state.autoSpin = false;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      const dx = e.clientX - state.lastX;
      const dy = e.clientY - state.lastY;
      state.lastX = e.clientX;
      state.lastY = e.clientY;
      state.velX = dx * 0.0085;
      state.velY = dy * 0.007;
      state.targetYaw += state.velX;
      state.targetPitch = Math.max(-0.2, Math.min(1.15, state.targetPitch + state.velY));
    });

    const release = (e) => {
      if (!state.dragging) return;
      state.dragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerenter', () => { state.hovered = true; });
    canvas.addEventListener('pointerleave', () => { state.hovered = false; });

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      state.autoSpin = false;
      state.targetDist = Math.max(3.6, Math.min(9.2, state.targetDist + e.deltaY * 0.004));
    }, { passive: false });

    canvas.addEventListener('keydown', (e) => {
      const step = 0.14;
      if (e.key === 'ArrowLeft') { state.targetYaw -= step; state.autoSpin = false; e.preventDefault(); }
      else if (e.key === 'ArrowRight') { state.targetYaw += step; state.autoSpin = false; e.preventDefault(); }
      else if (e.key === 'ArrowUp') { state.targetPitch = Math.min(1.1, state.targetPitch + step); state.autoSpin = false; e.preventDefault(); }
      else if (e.key === 'ArrowDown') { state.targetPitch = Math.max(-0.15, state.targetPitch - step); state.autoSpin = false; e.preventDefault(); }
      else if (e.key === '+' || e.key === '=') { state.targetDist = Math.max(3.6, state.targetDist - 0.5); e.preventDefault(); }
      else if (e.key === '-') { state.targetDist = Math.min(9.2, state.targetDist + 0.5); e.preventDefault(); }
    });

    // External card "Load 3D" triggers
    document.querySelectorAll('[data-load-3d]').forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const key = trigger.dataset.load3d;
        if (PRESETS[key]) {
          state.preset = key;
          state.targetYaw = PRESETS[key].yaw;
          state.targetPitch = PRESETS[key].pitch;
          state.targetDist = PRESETS[key].dist;
          state.targetDoorsOpen = 0.85;
          if (typeof rebuildSwitchgear === 'function') rebuildSwitchgear();
          updateUI();
          const stage = document.getElementById('stage-3d-wrap');
          if (stage) stage.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
        }
      });
    });

    // Workshop thumbnail clicks in hero strip jump directly to photo view or toggle back
    const photoBtns = document.querySelectorAll('[data-hero-photo]');
    const mode3dBtn = document.querySelector('[data-stage-mode="3d"]');
    const modePhotoBtn = document.querySelector('[data-stage-mode="photo"]');
    const stagePhotoWrap = document.getElementById('stage-photo-wrap');
    photoBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (modePhotoBtn) modePhotoBtn.click();
        const idx = Number(btn.dataset.heroPhoto || 0);
        if (stagePhotoWrap) {
          const slides = stagePhotoWrap.querySelectorAll('.photo-slide');
          slides.forEach((s, i) => s.classList.toggle('is-active', i === idx));
        }
        window.dispatchEvent(new CustomEvent('kpc:photo-select', { detail: { index: idx } }));
      });
    });
    if (mode3dBtn) {
      mode3dBtn.addEventListener('click', () => { state.visible = true; });
    }
  }

  let rebuildSwitchgear = null;
  let applyWireframeMode = null;

  // Attempt Three.js WebGL initialization
  const THREE = window.THREE;
  let renderer = null;
  if (THREE) {
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (_) {
      renderer = null;
    }
  }

  if (renderer && THREE) {
    initThreeScene(THREE, renderer);
  } else {
    initCanvas2DFallback();
  }

  bindControls();
  updateUI();

  function initThreeScene(THREE, renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Interactive WebGL 3D switchgear assembly. Drag to orbit, scroll to zoom, click subsystems to inspect.');

    const scene = new THREE.Scene();

    // Generate clean bright industrial studio PMREM reflections procedurally (100% local, zero HDR network fetch)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0xf4f7fc);
    const panelWarm = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    panelWarm.position.set(0, 6, 4);
    panelWarm.rotation.x = Math.PI / 2.6;
    envScene.add(panelWarm);
    const panelBlue = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 8),
      new THREE.MeshBasicMaterial({ color: 0xd9e6ff, side: THREE.DoubleSide })
    );
    panelBlue.position.set(-7, 2, -2);
    panelBlue.rotation.y = Math.PI / 2;
    envScene.add(panelBlue);
    const envRT = pmrem.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(44, 1.6, 0.1, 100);

    // Crisp studio 3-point lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0xcad6e8, 0.72));

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(5.5, 8.2, 6.4);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const sBound = 4.2;
    keyLight.shadow.camera.left = -sBound;
    keyLight.shadow.camera.right = sBound;
    keyLight.shadow.camera.top = sBound;
    keyLight.shadow.camera.bottom = -sBound;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x9ec5ff, 0.65);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Architectural studio floor grid + soft contact shadow catcher
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 20),
      new THREE.ShadowMaterial({ opacity: 0.16 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.35;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    const floorGrid = new THREE.GridHelper(12, 24, 0x013b90, 0xdbe3f0);
    floorGrid.position.y = -1.351;
    if (floorGrid.material) {
      floorGrid.material.transparent = true;
      floorGrid.material.opacity = 0.28;
    }
    scene.add(floorGrid);

    // Shared CanvasTexture for realistic multifunction digital switchgear meter
    function createMeterTexture() {
      const mc = document.createElement('canvas');
      mc.width = 256;
      mc.height = 256;
      const g = mc.getContext('2d');
      g.fillStyle = '#0f172a';
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#334155';
      g.lineWidth = 10;
      g.strokeRect(10, 10, 236, 236);
      g.fillStyle = '#0284c7';
      g.fillRect(26, 26, 204, 104);
      g.fillStyle = '#e0f2fe';
      g.font = '700 32px monospace';
      g.fillText('415.2 V', 38, 68);
      g.font = '600 22px monospace';
      g.fillText('50.0 Hz  PF 0.99', 38, 108);
      g.fillStyle = '#e2e8f0';
      g.font = '700 18px sans-serif';
      g.fillText('KPC MULTI-METER', 38, 168);
      g.fillStyle = '#ef4444';
      g.fillRect(40, 194, 42, 24);
      g.fillStyle = '#f59e0b';
      g.fillRect(106, 194, 42, 24);
      g.fillStyle = '#22c55e';
      g.fillRect(172, 194, 42, 24);
      const tex = new THREE.CanvasTexture(mc);
      tex.encoding = THREE.sRGBEncoding;
      tex.anisotropy = 4;
      return tex;
    }
    const meterTex = createMeterTexture();

    // Shared CanvasTexture for louvers
    function createLouverTexture() {
      const lc = document.createElement('canvas');
      lc.width = 256;
      lc.height = 128;
      const g = lc.getContext('2d');
      g.fillStyle = '#e5ebf4';
      g.fillRect(0, 0, 256, 128);
      g.fillStyle = '#475569';
      for (let y = 14; y < 118; y += 18) {
        g.fillRect(18, y, 220, 7);
      }
      const tex = new THREE.CanvasTexture(lc);
      tex.encoding = THREE.sRGBEncoding;
      return tex;
    }
    const louverTex = createLouverTexture();

    // PBR Materials
    const mats = {
      steelOuter: new THREE.MeshStandardMaterial({ color: 0xe6ecf5, metalness: 0.35, roughness: 0.38 }),
      steelInner: new THREE.MeshStandardMaterial({ color: 0xd0daea, metalness: 0.45, roughness: 0.45 }),
      steelRoof: new THREE.MeshStandardMaterial({ color: 0x013b90, metalness: 0.42, roughness: 0.35 }),
      plinth: new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.52 }),
      copper: new THREE.MeshStandardMaterial({ color: 0xc96b32, metalness: 0.92, roughness: 0.18 }),
      aluminium: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.24 }),
      breaker: new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.22, roughness: 0.48 }),
      epoxy: new THREE.MeshStandardMaterial({ color: 0xcc0101, metalness: 0.15, roughness: 0.35 }),
      handle: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.85, roughness: 0.2 }),
      meter: new THREE.MeshStandardMaterial({ map: meterTex, roughness: 0.28, metalness: 0.1 }),
      louver: new THREE.MeshStandardMaterial({ map: louverTex, roughness: 0.45, metalness: 0.3 }),
      ledRed: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.85, roughness: 0.2 }),
      ledYellow: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.75, roughness: 0.2 }),
      ledBlue: new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.85, roughness: 0.2 }),
      ledGreen: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.8, roughness: 0.2 }),
      pulse: new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
      wireEdge: new THREE.LineBasicMaterial({ color: 0x013b90, transparent: true, opacity: 0.55 })
    };

    const root = new THREE.Group();
    scene.add(root);

    let explodeGroups = {
      frameBack: null,
      busbars: null,
      breakers: null,
      doors: null,
      roof: null
    };
    let doorPivots = [];
    let flowPulses = [];
    let wireframeEdges = [];
    let skinMeshes = [];

    function addBox(parent, w, h, d, mat, x, y, z, recordSkin) {
      const geom = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      if (recordSkin) {
        skinMeshes.push({ mesh, origOpacity: mat.opacity, origTrans: mat.transparent });
        const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geom), mats.wireEdge);
        edges.visible = state.wireframe;
        mesh.add(edges);
        wireframeEdges.push(edges);
      }
      return mesh;
    }

    function addCylinder(parent, rTop, rBot, h, segs, mat, x, y, z) {
      const geom = new THREE.CylinderGeometry(rTop, rBot, h, segs);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }

    function addDoorAssembly(parent, w, h, xLeft, yCenter, zFront, options) {
      const pivot = new THREE.Group();
      pivot.position.set(xLeft, yCenter, zFront);
      parent.add(pivot);
      doorPivots.push(pivot);

      // Door leaf offset from hinge on left edge
      const cx = w / 2;
      addBox(pivot, w - 0.025, h - 0.025, 0.036, mats.steelOuter, cx, 0, 0, true);

      // Hinges on left edge
      addBox(pivot, 0.026, 0.075, 0.048, mats.handle, 0.008, h * 0.34, 0.012, false);
      addBox(pivot, 0.026, 0.075, 0.048, mats.handle, 0.008, -h * 0.34, 0.012, false);

      // Cobalt latching cam handle on right side
      addBox(pivot, 0.055, 0.14, 0.045, mats.plinth, w - 0.09, 0, 0.028, false);
      addBox(pivot, 0.022, 0.08, 0.03, mats.handle, w - 0.09, -0.01, 0.052, false);

      // R-Y-B pilot lamps top-left of each door
      if (options.ryb !== false) {
        addCylinder(pivot, 0.022, 0.022, 0.024, 14, mats.ledRed, cx - 0.11, h * 0.3, 0.024).rotation.x = Math.PI / 2;
        addCylinder(pivot, 0.022, 0.022, 0.024, 14, mats.ledYellow, cx, h * 0.3, 0.024).rotation.x = Math.PI / 2;
        addCylinder(pivot, 0.022, 0.022, 0.024, 14, mats.ledBlue, cx + 0.11, h * 0.3, 0.024).rotation.x = Math.PI / 2;
      }

      if (options.meter) {
        addBox(pivot, w * 0.44, w * 0.44, 0.024, mats.meter, cx, 0.04, 0.022, false);
      } else {
        // Louver vents or push buttons
        if (options.louver) {
          addBox(pivot, w * 0.62, h * 0.22, 0.015, mats.louver, cx, -h * 0.24, 0.022, false);
        }
        addCylinder(pivot, 0.026, 0.026, 0.028, 14, mats.ledGreen, cx - 0.08, -0.02, 0.026).rotation.x = Math.PI / 2;
        addCylinder(pivot, 0.026, 0.026, 0.028, 14, mats.epoxy, cx + 0.05, -0.02, 0.026).rotation.x = Math.PI / 2;
      }
    }

    function createFlowPacket(parent, axis, minV, maxV, fixedA, fixedB, speed, offset) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), mats.pulse);
      parent.add(mesh);
      flowPulses.push({ mesh, axis, minV, maxV, fixedA, fixedB, speed, phase: offset });
    }

    rebuildSwitchgear = function () {
      while (root.children.length) root.remove(root.children[0]);
      doorPivots = [];
      flowPulses = [];
      wireframeEdges = [];
      skinMeshes = [];

      const frameBack = new THREE.Group();
      const busbars = new THREE.Group();
      const breakers = new THREE.Group();
      const doors = new THREE.Group();
      const roof = new THREE.Group();
      root.add(frameBack, busbars, breakers, doors, roof);
      explodeGroups = { frameBack, busbars, breakers, doors, roof };

      const type = state.preset;

      if (type === 'busduct') {
        // Build distinct Horizontal + Vertical Riser L-Shaped Metal-Enclosed Bus Duct
        // Main housing rails
        addBox(frameBack, 3.8, 0.56, 0.68, mats.steelInner, -0.2, 0.15, -0.1, true);
        addBox(frameBack, 0.72, 1.85, 0.68, mats.steelInner, 1.34, -0.49, -0.1, true);
        // Structural flange rings
        [-1.8, -0.7, 0.4, 1.34].forEach((fx) => {
          addBox(roof, 0.08, 0.66, 0.78, mats.steelRoof, fx, 0.15, -0.1, true);
        });
        addBox(roof, 0.82, 0.08, 0.78, mats.steelRoof, 1.34, -0.85, -0.1, true);
        // Support pedestal legs
        addBox(frameBack, 0.14, 1.48, 0.58, mats.plinth, -1.65, -0.61, -0.1, false);
        addBox(frameBack, 0.86, 0.18, 0.86, mats.plinth, 1.34, -1.26, -0.1, false);

        // 4 heavy electrolytic copper conductors (R-Y-B-N) + vertical dropper bend
        [-0.18, -0.06, 0.06, 0.18].forEach((bz, bi) => {
          addBox(busbars, 3.55, 0.065, 0.032, mats.copper, -0.18, 0.15, bz - 0.1, false);
          addBox(busbars, 0.065, 1.45, 0.032, mats.copper, 1.34 + bi * 0.03 - 0.04, -0.52, bz - 0.1, false);
          createFlowPacket(busbars, 'x', -1.85, 1.25, 0.15, bz - 0.1, 0.42, bi * 0.25);
        });
        // Red FRP insulator clamps
        [-1.35, -0.35, 0.65].forEach((ix) => {
          addBox(busbars, 0.09, 0.42, 0.52, mats.epoxy, ix, 0.15, -0.1, false);
        });

        // Plug-in Tap-Off box with rotary isolator
        addBox(breakers, 0.72, 0.56, 0.42, mats.steelOuter, -0.55, -0.25, 0.42, true);
        addBox(breakers, 0.52, 0.36, 0.05, mats.breaker, -0.55, -0.25, 0.64, false);
        addCylinder(breakers, 0.05, 0.05, 0.08, 12, mats.epoxy, -0.55, -0.25, 0.69).rotation.x = Math.PI / 2;

        // Gasketed front inspection doors along busbar casing
        addDoorAssembly(doors, 1.15, 0.52, -1.85, 0.15, 0.27, { ryb: false, louver: true });
        addDoorAssembly(doors, 1.15, 0.52, -0.68, 0.15, 0.27, { meter: true, ryb: true });
        addDoorAssembly(doors, 0.66, 1.35, 1.01, -0.45, 0.27, { ryb: false, louver: true });
      } else {
        const cols = type === 'apfc' ? 2 : type === 'mcc' ? 4 : 3;
        const totalW = type === 'apfc' ? 2.6 : type === 'mcc' ? 3.55 : 3.25;
        const totalH = 2.48;
        const colW = totalW / cols;
        const startX = -totalW / 2;

        // Heavy channel base plinth & cable gland frame
        addBox(frameBack, totalW + 0.08, 0.22, 1.12, mats.plinth, 0, -1.24, -0.15, false);
        // Back wall & internal partitions
        addBox(frameBack, totalW, totalH, 0.06, mats.steelInner, 0, 0.1, -0.68, true);
        // Left & right side walls
        addBox(frameBack, 0.06, totalH, 1.08, mats.steelOuter, -totalW / 2 - 0.02, 0.1, -0.15, true);
        addBox(frameBack, 0.06, totalH, 1.08, mats.steelOuter, totalW / 2 + 0.02, 0.1, -0.15, true);
        // Vertical cubicle divider sheets
        for (let c = 1; c < cols; c++) {
          const dx = startX + c * colW;
          addBox(frameBack, 0.04, totalH - 0.06, 0.96, mats.steelInner, dx, 0.08, -0.15, true);
        }

        // Top KP Cobalt Busbar Chamber Hood & Lifting Eyebolts
        addBox(roof, totalW + 0.1, 0.26, 1.14, mats.steelRoof, 0, 1.46, -0.14, true);
        addBox(roof, totalW - 0.1, 0.05, 0.03, mats.epoxy, 0, 1.46, 0.44, false);
        [-totalW * 0.42, totalW * 0.42].forEach((lx) => {
          addCylinder(roof, 0.045, 0.045, 0.11, 14, mats.handle, lx, 1.63, -0.14);
        });

        // 4 Horizontal Copper Busbars (R-Y-B-Neutral) mounted on top shelf
        const busY = [1.2, 1.1, 1.0, 0.9];
        busY.forEach((by, bi) => {
          const wBus = totalW - 0.22;
          addBox(busbars, wBus, 0.042, 0.065, mats.copper, 0, by, -0.28 + bi * 0.07, false);
          createFlowPacket(busbars, 'x', -wBus / 2, wBus / 2, by, -0.28 + bi * 0.07, 0.35 + bi * 0.04, bi * 0.22);
        });
        // Red epoxy DMC busbar support cleats
        for (let bx = -totalW * 0.36; bx <= totalW * 0.37; bx += totalW * 0.36) {
          addBox(busbars, 0.075, 0.42, 0.34, mats.epoxy, bx, 1.05, -0.16, false);
        }

        if (type === 'pcc') {
          // Central vertical droppers + heavy central ACB incomer + twin feeder stacks
          [-0.08, 0, 0.08].forEach((dx) => {
            addBox(busbars, 0.038, 1.75, 0.025, mats.copper, dx, 0.12, -0.22, false);
          });
          // Central ACB incomer module (tall middle bay)
          addBox(breakers, colW * 0.78, 0.95, 0.56, mats.breaker, 0, -0.15, 0.02, false);
          addBox(breakers, colW * 0.62, 0.22, 0.08, mats.handle, 0, -0.4, 0.32, false);
          addBox(breakers, 0.22, 0.16, 0.04, mats.meter, -0.18, 0.15, 0.32, false);
          addCylinder(breakers, 0.045, 0.045, 0.06, 12, mats.epoxy, 0.2, 0.12, 0.32).rotation.x = Math.PI / 2;

          // Left and right column MCCB feeders (2 tiers each)
          [startX + colW * 0.5, startX + colW * 2.5].forEach((cx) => {
            [0.42, -0.52].forEach((cy) => {
              addBox(breakers, colW * 0.76, 0.62, 0.48, mats.breaker, cx, cy, 0.04, false);
              addBox(breakers, 0.14, 0.22, 0.05, mats.steelRoof, cx - 0.12, cy, 0.3, false);
              addBox(breakers, 0.06, 0.1, 0.07, mats.epoxy, cx + 0.12, cy, 0.31, false);
            });
          });

          // Doors: top metering door + main feeder doors
          addDoorAssembly(doors, colW, 0.92, startX, 0.8, 0.41, { meter: true, ryb: true });
          addDoorAssembly(doors, colW, 1.38, startX, -0.4, 0.41, { ryb: false, louver: true });
          addDoorAssembly(doors, colW, 2.32, startX + colW, 0.06, 0.41, { meter: true, ryb: true });
          addDoorAssembly(doors, colW, 1.14, startX + colW * 2, 0.68, 0.41, { ryb: true, louver: false });
          addDoorAssembly(doors, colW, 1.14, startX + colW * 2, -0.52, 0.41, { ryb: true, louver: true });
        } else if (type === 'mcc') {
          // 3 motor starter columns + 1 cable alley on right
          for (let c = 0; c < 3; c++) {
            const cx = startX + colW * (c + 0.5);
            // Vertical dropper bar
            addBox(busbars, 0.032, 1.85, 0.02, mats.copper, cx, 0.08, -0.25, false);
            [0.64, -0.06, -0.74].forEach((cy, tier) => {
              addBox(breakers, colW * 0.78, 0.48, 0.46, mats.breaker, cx, cy, 0.04, false);
              addBox(breakers, 0.11, 0.14, 0.05, mats.handle, cx - 0.12, cy, 0.29, false);
              addDoorAssembly(doors, colW, 0.74, startX + colW * c, cy, 0.41, {
                meter: c === 0 && tier === 0,
                ryb: tier === 0
              });
            });
          }
          // Column 4: dedicated cable alley door
          addBox(breakers, colW * 0.3, 2.0, 0.12, mats.aluminium, startX + colW * 3.5, 0.02, -0.1, false);
          addDoorAssembly(doors, colW, 2.3, startX + colW * 3, 0.05, 0.41, { ryb: false, louver: true });
        } else if (type === 'apfc') {
          // Bay 1 & 2: Cylindrical aluminium power capacitors + detuned copper reactors
          [startX + colW * 0.5, startX + colW * 1.5].forEach((cx, bi) => {
            // Top contactors & reactors
            addBox(breakers, colW * 0.74, 0.44, 0.46, mats.breaker, cx, 0.45, 0.04, false);
            // Bank of 4 metallic capacitors per column (2x2 rows)
            [-0.22, 0.22].forEach((ox) => {
              [-0.22, -0.78].forEach((cy) => {
                addCylinder(breakers, 0.12, 0.12, 0.42, 18, mats.aluminium, cx + ox, cy, 0.06);
                addBox(breakers, 0.16, 0.06, 0.16, mats.steelRoof, cx + ox, cy + 0.22, 0.06, false);
              });
            });
            addDoorAssembly(doors, colW, 2.3, startX + colW * bi, 0.05, 0.41, {
              meter: bi === 0,
              ryb: true,
              louver: bi === 1
            });
          });
        }
      }
    };

    applyWireframeMode = function () {
      const ghost = state.wireframe;
      wireframeEdges.forEach((e) => { e.visible = ghost; });
      mats.steelOuter.transparent = ghost;
      mats.steelOuter.opacity = ghost ? 0.24 : 1.0;
      mats.steelOuter.needsUpdate = true;
      mats.steelInner.transparent = ghost;
      mats.steelInner.opacity = ghost ? 0.24 : 1.0;
      mats.steelInner.needsUpdate = true;
      mats.steelRoof.transparent = ghost;
      mats.steelRoof.opacity = ghost ? 0.35 : 1.0;
      mats.steelRoof.needsUpdate = true;
    };

    rebuildSwitchgear();

    function handleResize() {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(260, Math.round(rect.height));
      if (canvas.width !== w * renderer.getPixelRatio() || canvas.height !== h * renderer.getPixelRatio()) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
    }

    const io = new IntersectionObserver((entries) => {
      state.visible = entries[0] ? entries[0].isIntersecting : true;
    }, { threshold: 0.05 });
    io.observe(canvas);

    window.addEventListener('resize', handleResize);
    handleResize();

    let prevTs = performance.now();
    function tick(now) {
      requestAnimationFrame(tick);
      if (!state.visible || document.hidden) return;
      const dt = Math.min(0.05, (now - prevTs) / 1000);
      prevTs = now;

      if (state.autoSpin && !state.dragging && !state.hovered) {
        state.targetYaw += 0.22 * dt;
      } else if (!state.dragging) {
        state.targetYaw += state.velX;
        state.targetPitch = Math.max(-0.2, Math.min(1.15, state.targetPitch + state.velY));
        state.velX *= 0.9;
        state.velY *= 0.9;
      }

      // Exponential lerp damping
      const lerpAmt = reducedMotion ? 1 : 0.11;
      state.yaw += (state.targetYaw - state.yaw) * lerpAmt;
      state.pitch += (state.targetPitch - state.pitch) * lerpAmt;
      state.dist += (state.targetDist - state.dist) * lerpAmt;
      state.explode += (state.targetExplode - state.explode) * lerpAmt;
      state.doorsOpen += (state.targetDoorsOpen - state.doorsOpen) * lerpAmt;

      // Apply orbital camera
      const cosP = Math.cos(state.pitch);
      camera.position.set(
        Math.sin(state.yaw) * cosP * state.dist,
        Math.sin(state.pitch) * state.dist + 0.15,
        Math.cos(state.yaw) * cosP * state.dist
      );
      camera.lookAt(0, 0.05, 0);

      // Exploded CAD assembly separation
      const ex = state.explode;
      explodeGroups.frameBack.position.z = -ex * 0.55;
      explodeGroups.roof.position.y = ex * 0.55;
      explodeGroups.busbars.position.y = ex * 0.22;
      explodeGroups.busbars.position.z = -ex * 0.12;
      explodeGroups.breakers.position.z = ex * 0.42;
      explodeGroups.doors.position.z = ex * 0.95;

      // Hinged door cutaway sweep (102 deg)
      const doorAngle = -state.doorsOpen * 1.78;
      doorPivots.forEach((p) => { p.rotation.y = doorAngle; });

      // Live current pulse animation along copper busbars
      flowPulses.forEach((fp) => {
        fp.mesh.visible = state.flowActive;
        if (!state.flowActive) return;
        fp.phase = (fp.phase + fp.speed * dt) % 1;
        const pos = fp.minV + (fp.maxV - fp.minV) * fp.phase;
        if (fp.axis === 'x') fp.mesh.position.set(pos, fp.fixedA, fp.fixedB);
        else fp.mesh.position.set(fp.fixedA, pos, fp.fixedB);
      });

      renderer.render(scene, camera);
    }

    requestAnimationFrame(tick);
  }

  // Graceful Canvas2D Fallback only if WebGL is unavailable
  function initCanvas2DFallback() {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    function draw2D() {
      requestAnimationFrame(draw2D);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(300, rect.width);
      const h = Math.max(240, rect.height);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      ctx.fillStyle = '#013B90';
      ctx.fillRect(cx - 110, cy - 95, 220, 26);
      ctx.fillStyle = '#E6ECF5';
      ctx.fillRect(cx - 105, cy - 69, 210, 145);
      ctx.strokeStyle = '#013B90';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 105, cy - 69, 210, 145);
      ctx.fillStyle = '#C96B32';
      ctx.fillRect(cx - 90, cy - 52, 180, 12);
      ctx.fillStyle = '#CC0101';
      ctx.fillRect(cx - 75, cy - 16, 42, 68);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx - 21, cy - 16, 42, 68);
      ctx.fillRect(cx + 33, cy - 16, 42, 68);
    }
    requestAnimationFrame(draw2D);
  }
})();
