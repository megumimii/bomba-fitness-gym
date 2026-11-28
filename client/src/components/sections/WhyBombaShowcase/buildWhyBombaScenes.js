import * as THREE from 'three';

function createSmokeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(235, 232, 224, 0.55)');
  grad.addColorStop(0.38, 'rgba(185, 180, 168, 0.28)');
  grad.addColorStop(0.72, 'rgba(110, 106, 98, 0.09)');
  grad.addColorStop(1, 'rgba(20, 20, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function create45LbPlateTextures() {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  // Cast-iron grey base matching classic 45LB deep-dish barbell plate
  const baseGrad = ctx.createRadialGradient(512, 512, 60, 512, 512, 512);
  baseGrad.addColorStop(0, '#45484d');
  baseGrad.addColorStop(0.65, '#383b40');
  baseGrad.addColorStop(1, '#2b2d31');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Procedural foundry pebble-grain stipple across the iron surface
  let seed = 45204;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 6500; i += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.2 + rand() * 3.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(0, 0, 0, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Recessed inner dish shadow ring & center hub outline
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(512, 512, 438, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(512, 512, 134, 0, Math.PI * 2);
  ctx.stroke();

  const drawEmbossedText = (drawFn) => {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 10, 12, 0.78)';
    ctx.translate(4, 5);
    drawFn();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#dcdfe4';
    ctx.strokeStyle = '#aeb3bc';
    ctx.lineWidth = 2;
    drawFn();
    ctx.restore();
  };

  const drawArcWord = (word, radius, isBottom) => {
    const chars = word.split('');
    const step = isBottom ? 0.155 : 0.155;
    ctx.font = '900 84px "Barlow Condensed", Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    chars.forEach((ch, idx) => {
      const offset = (idx - (chars.length - 1) / 2) * step;
      const angle = isBottom ? Math.PI / 2 - offset : -Math.PI / 2 + offset;
      drawEmbossedText(() => {
        ctx.save();
        ctx.translate(512 + Math.cos(angle) * radius, 512 + Math.sin(angle) * radius);
        ctx.rotate(isBottom ? angle - Math.PI / 2 : angle + Math.PI / 2);
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      });
    });
  };

  drawArcWord('STANDARD', 318, false);
  drawArcWord('BARBELL', 322, true);

  // Left ("45 / LB.") and Right ("20.4 / KG.") embossed quadrant markings
  ctx.font = '900 86px "Barlow Condensed", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawEmbossedText(() => {
    ctx.fillText('45', 228, 474);
    ctx.fillText('LB.', 232, 558);
    ctx.fillText('20.4', 792, 474);
    ctx.fillText('KG.', 792, 558);
  });

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;

  return { map, bumpMap: map };
}

function createPassFaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');

  // Brushed dark iron background
  const bg = ctx.createLinearGradient(0, 0, 1024, 600);
  bg.addColorStop(0, '#1e1d1a');
  bg.addColorStop(0.5, '#121212');
  bg.addColorStop(1, '#090909');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 600);

  // Subtle horizontal brushed lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  ctx.lineWidth = 1;
  for (let y = 12; y < 600; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Championship gold border frame
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 6;
  ctx.strokeRect(28, 28, 968, 544);

  ctx.strokeStyle = 'rgba(212, 175, 55, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(44, 44, 936, 512);

  // Vertical divider before QR bay
  ctx.strokeStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(640, 56);
  ctx.lineTo(640, 544);
  ctx.stroke();
  ctx.setLineDash([]);

  // Typography
  ctx.fillStyle = '#d4af37';
  ctx.font = '700 28px monospace';
  ctx.fillText('BOMBA FITNESS GYM · WALK-IN ACCESS', 76, 118);

  ctx.fillStyle = '#f5f5f3';
  ctx.font = '900 182px sans-serif';
  ctx.fillText('₱80', 72, 326);

  ctx.fillStyle = '#d4af37';
  ctx.font = '800 44px sans-serif';
  ctx.fillText('SINGLE DAY PASS', 78, 398);

  ctx.fillStyle = '#a8a8a8';
  ctx.font = '600 24px monospace';
  ctx.fillText('NO CONTRACTS · NO AUTO-BILLING', 78, 468);

  ctx.fillStyle = '#4ade80';
  ctx.font = '700 24px monospace';
  ctx.fillText('● FRONT DESK QR READY', 78, 514);

  // QR Frame backing on right
  ctx.strokeStyle = 'rgba(245, 245, 243, 0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(692, 124, 248, 248);

  ctx.fillStyle = '#d4af37';
  ctx.font = '700 22px monospace';
  ctx.fillText('SCAN AT DESK', 730, 434);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function buildWhyBombaScenes(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60);
  camera.position.set(0, 0.35, 8.8);
  camera.lookAt(0, -0.45, 0);

  // Dramatic industrial gym lighting
  const ambient = new THREE.AmbientLight(0xffffff, 0.65);
  const goldKey = new THREE.DirectionalLight(0xf3cf55, 2.4);
  goldKey.position.set(5.5, 7.5, 6);
  const frontFill = new THREE.DirectionalLight(0xffe6cc, 1.05);
  frontFill.position.set(0, 1.5, 7.5);
  const coolRim = new THREE.DirectionalLight(0x94a3b8, 1.35);
  coolRim.position.set(-6.5, 4.5, -4);
  const floorBounce = new THREE.PointLight(0xd4af37, 1.6, 14);
  floorBounce.position.set(0, -2.4, 2.5);
  scene.add(ambient, goldKey, frontFill, coolRim, floorBounce);

  // Shared Industrial Materials
  const castIronMat = new THREE.MeshStandardMaterial({
    color: 0x1a1a1d,
    roughness: 0.48,
    metalness: 0.82
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd8d8dc,
    roughness: 0.18,
    metalness: 0.96
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    emissive: 0x3b2d06,
    emissiveIntensity: 0.35,
    roughness: 0.26,
    metalness: 0.92
  });

  // =========================================================================
  // SCENE 01 — BARBELL DROP + CRASH SMOKE
  // =========================================================================
  const scene1 = new THREE.Group();
  scene.add(scene1);

  const barbellRig = new THREE.Group();
  barbellRig.position.set(0, 5.5, 0);
  scene1.add(barbellRig);

  // Rigid steel Olympic barbell shaft (no vertex bend/whip)
  const barbellZ = 0.25;
  const shaftGeom = new THREE.CylinderGeometry(0.072, 0.072, 6.7, 24, 1);
  shaftGeom.rotateZ(Math.PI / 2);
  const barbellShaft = new THREE.Mesh(shaftGeom, chromeMat);
  barbellShaft.position.z = barbellZ;
  barbellRig.add(barbellShaft);

  function createPlateStack(side) {
    const stack = new THREE.Group();
    // Pivot right at the inner sleeve collar on the exact same Z axis as the shaft
    stack.position.set(side * 2.52, 0, barbellZ);
    stack.rotation.y = -side * 0.14;

    const innerHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.16, 20),
      chromeMat
    );
    innerHub.rotation.z = Math.PI / 2;
    stack.add(innerHub);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.13, 1.35, 20),
      chromeMat
    );
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.x = side * 0.55;
    stack.add(sleeve);

    const radii = [1.32, 1.24, 1.04];
    radii.forEach((r, idx) => {
      const plateGroup = new THREE.Group();
      plateGroup.position.x = side * (0.22 + idx * 0.27);

      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, 0.22, 36),
        castIronMat
      );
      disc.rotation.z = Math.PI / 2;
      plateGroup.add(disc);

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(r - 0.06, 0.055, 12, 36),
        castIronMat
      );
      rim.rotation.y = Math.PI / 2;
      rim.position.x = side * 0.09;
      plateGroup.add(rim);

      if (idx === 0) {
        const goldRing = new THREE.Mesh(
          new THREE.TorusGeometry(r * 0.62, 0.024, 10, 36),
          goldMat
        );
        goldRing.rotation.y = Math.PI / 2;
        goldRing.position.x = -side * 0.115;
        plateGroup.add(goldRing);
      }

      stack.add(plateGroup);
    });

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.18, 16),
      goldMat
    );
    collar.rotation.z = Math.PI / 2;
    collar.position.x = side * 1.02;
    stack.add(collar);

    return stack;
  }

  barbellRig.add(createPlateStack(-1), createPlateStack(1));

  // Impact shockwave rings + smoke clouds at left & right crash points
  const smokeTex = createSmokeTexture();
  const smokePuffs = [];
  const crashX = [-2.85, 2.85];
  const floorY = -2.35;

  const shockRings = crashX.map((cx) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.42, 32),
      new THREE.MeshBasicMaterial({
        color: 0xd4af37,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(cx, floorY + 0.02, barbellZ);
    scene1.add(ring);
    return ring;
  });

  crashX.forEach((cx, sideIdx) => {
    for (let i = 0; i < 18; i += 1) {
      const mat = new THREE.SpriteMaterial({
        map: smokeTex,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      const angle = (i / 18) * Math.PI * 2 + sideIdx * 0.7;
      const spread = 0.35 + (i % 5) * 0.32;
      sprite.userData = {
        cx,
        vx: Math.cos(angle) * spread * 1.45,
        vy: 0.45 + (i % 4) * 0.38,
        vz: Math.sin(angle) * spread * 0.65,
        baseScale: 0.9 + (i % 3) * 0.55,
        phase: i * 0.6
      };
      scene1.add(sprite);
      smokePuffs.push(sprite);
    }
  });

  // =========================================================================
  // SCENE 02 — OVERSIZED 45LB CAST-IRON PLATE ROLLING LEFT-TO-RIGHT + SMOKE TRAIL
  // =========================================================================
  const scene2 = new THREE.Group();
  scene2.visible = false;
  scene.add(scene2);

  const plateR = 1.5;
  const holeR = 0.195;
  const plateDepth = 0.24;
  const plateFloorY = -3.2;
  const plateZ = 0.45;

  const rollingCarrier = new THREE.Group();
  rollingCarrier.position.set(-8.0, plateFloorY + plateR, plateZ);
  // Slight 3D angle so both the embossed 45LB face and thick cast-iron rim catch the light
  rollingCarrier.rotation.y = 0.22;
  scene2.add(rollingCarrier);

  const plateWheel = new THREE.Group();
  rollingCarrier.add(plateWheel);

  const { map: plate45Tex, bumpMap: plate45Bump } = create45LbPlateTextures();
  const greyCastIronMat = new THREE.MeshStandardMaterial({
    color: 0x4b4e54,
    roughness: 0.62,
    metalness: 0.68
  });
  const plateFaceMat = new THREE.MeshStandardMaterial({
    map: plate45Tex,
    bumpMap: plate45Bump,
    bumpScale: 0.048,
    roughness: 0.58,
    metalness: 0.62
  });

  // Extruded core ring with true see-through 2-inch center Olympic bore hole
  const diskShape = new THREE.Shape();
  diskShape.absarc(0, 0, plateR - 0.04, 0, Math.PI * 2, false);
  const boreHole = new THREE.Path();
  boreHole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  diskShape.holes.push(boreHole);

  const coreExtrude = new THREE.ExtrudeGeometry(diskShape, {
    depth: plateDepth,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 3,
    curveSegments: 64
  });
  coreExtrude.translate(0, 0, -plateDepth / 2);
  plateWheel.add(new THREE.Mesh(coreExtrude, greyCastIronMat));

  // Planar-UV textured recessed dish faces (front & back)
  const dishGeom = new THREE.RingGeometry(holeR + 0.01, plateR - 0.08, 64, 1);
  const dishPos = dishGeom.attributes.position;
  const dishUv = dishGeom.attributes.uv;
  for (let i = 0; i < dishPos.count; i += 1) {
    const px = dishPos.getX(i);
    const py = dishPos.getY(i);
    dishUv.setXY(i, (px / plateR + 1) * 0.5, (py / plateR + 1) * 0.5);
  }
  dishUv.needsUpdate = true;

  const frontDish = new THREE.Mesh(dishGeom, plateFaceMat);
  frontDish.position.z = plateDepth / 2 + 0.032;
  plateWheel.add(frontDish);

  const backDish = new THREE.Mesh(dishGeom, plateFaceMat);
  backDish.rotation.y = Math.PI;
  backDish.position.z = -(plateDepth / 2 + 0.032);
  plateWheel.add(backDish);

  // Raised deep-dish outer flange lip, center hub collar & 4 X-pattern ribs (matching photo)
  [-1, 1].forEach((fz) => {
    const outerLip = new THREE.Mesh(
      new THREE.TorusGeometry(plateR - 0.08, 0.095, 16, 64),
      greyCastIronMat
    );
    outerLip.position.z = fz * (plateDepth / 2 + 0.04);
    plateWheel.add(outerLip);

    const centerCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.37, 0.056, 14, 44),
      greyCastIronMat
    );
    centerCollar.position.z = fz * (plateDepth / 2 + 0.038);
    plateWheel.add(centerCollar);

    [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].forEach((ang) => {
      const ribLen = plateR - 0.14 - 0.39;
      const rib = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.037, ribLen, 6, 12),
        greyCastIronMat
      );
      const midR = 0.39 + ribLen / 2;
      rib.position.set(
        Math.cos(ang) * midR,
        Math.sin(ang) * midR,
        fz * (plateDepth / 2 + 0.048)
      );
      rib.rotation.z = ang - Math.PI / 2;
      plateWheel.add(rib);
    });
  });

  // Trailing floor chalk/dust smoke wake behind the rolling 45LB plate
  const trailSmokePuffs = [];
  const trailCount = 34;
  for (let i = 0; i < trailCount; i += 1) {
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const sprite = new THREE.Sprite(mat);
    const spawnX = -6.2 + (i / (trailCount - 1)) * 12.4;
    sprite.userData = {
      spawnX,
      liftY: 0.85 + (i % 4) * 0.42,
      driftX: -0.55 - (i % 3) * 0.25,
      vz: ((i % 5) - 2) * 0.18,
      baseScale: 1.05 + (i % 3) * 0.48,
      phase: i * 0.55
    };
    scene2.add(sprite);
    trailSmokePuffs.push(sprite);
  }

  // =========================================================================
  // SCENE 03 — SCANNING 3D GYM FLOOR BLUEPRINT
  // =========================================================================
  const scene3 = new THREE.Group();
  scene3.visible = false;
  scene.add(scene3);

  const floorDiorama = new THREE.Group();
  floorDiorama.position.set(0, -1.38, 0.35);
  floorDiorama.rotation.x = 0.48;
  scene3.add(floorDiorama);

  const slabBase = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 0.14, 3.6),
    new THREE.MeshStandardMaterial({ color: 0x0e0e10, roughness: 0.7, metalness: 0.5 })
  );
  floorDiorama.add(slabBase);

  const gridHelper = new THREE.GridHelper(5.8, 14, 0xd4af37, 0x262626);
  gridHelper.position.y = 0.08;
  gridHelper.scale.z = 3.5 / 5.8;
  floorDiorama.add(gridHelper);

  const borderEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(6.02, 0.16, 3.62)),
    new THREE.LineBasicMaterial({ color: 0xd4af37 })
  );
  floorDiorama.add(borderEdges);

  // Miniature 3D Gym Equipment Stations on the Floor
  const stationCoords = [
    { x: -2.0, z: -0.95, type: 'rack' },
    { x: -0.4, z: -0.95, type: 'rack' },
    { x: 1.45, z: -0.95, type: 'cable' },
    { x: -1.85, z: 0.85, type: 'bench' },
    { x: 0.0, z: 0.85, type: 'bench' },
    { x: 1.85, z: 0.85, type: 'dumbbells' }
  ];

  const stationBeacons = [];
  stationCoords.forEach((st) => {
    const g = new THREE.Group();
    g.position.set(st.x, 0.08, st.z);

    const stationMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      emissive: 0xd4af37,
      emissiveIntensity: 0,
      roughness: 0.35,
      metalness: 0.85
    });

    if (st.type === 'rack') {
      [-0.28, 0.28].forEach((ux) => {
        [-0.22, 0.22].forEach((uz) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.78, 0.05), stationMat);
          post.position.set(ux, 0.39, uz);
          g.add(post);
        });
      });
      const miniBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.86, 8), chromeMat);
      miniBar.rotation.z = Math.PI / 2;
      miniBar.position.set(0, 0.46, 0.22);
      g.add(miniBar);
    } else if (st.type === 'cable') {
      [-0.45, 0.45].forEach((ux) => {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.18), stationMat);
        tower.position.set(ux, 0.43, 0);
        g.add(tower);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.06, 0.08), stationMat);
      bridge.position.set(0, 0.84, 0);
      g.add(bridge);
    } else if (st.type === 'bench') {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.72), stationMat);
      pad.position.set(0, 0.24, 0);
      g.add(pad);
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.06), stationMat);
      stand.position.set(0, 0.24, -0.32);
      g.add(stand);
    } else {
      const rackTier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.28), stationMat);
      rackTier.position.set(0, 0.17, 0);
      g.add(rackTier);
    }

    const beaconRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.49, 24),
      new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0.15,
        side: THREE.DoubleSide
      })
    );
    beaconRing.rotation.x = -Math.PI / 2;
    beaconRing.position.y = 0.015;
    g.add(beaconRing);

    floorDiorama.add(g);
    stationBeacons.push({ x: st.x, stationMat, beaconRing });
  });

  // Championship Gold Laser Scan Beam sweeping across X
  const scanBeamGroup = new THREE.Group();
  const scanBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.06, 3.64),
    new THREE.MeshBasicMaterial({ color: 0xf3cf55 })
  );
  scanBar.position.y = 0.12;
  const scanCurtain = new THREE.Mesh(
    new THREE.PlaneGeometry(3.64, 1.05),
    new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  scanCurtain.rotation.y = Math.PI / 2;
  scanCurtain.position.y = 0.58;
  scanBeamGroup.add(scanBar, scanCurtain);
  floorDiorama.add(scanBeamGroup);

  // =========================================================================
  // SCENE 04 — 3D BRUSHED-IRON ₱80 DAY PASS + QR LASER SCAN
  // =========================================================================
  const scene4 = new THREE.Group();
  scene4.visible = false;
  scene.add(scene4);

  const passGroup = new THREE.Group();
  passGroup.position.set(0, -1.25, 0.4);
  scene4.add(passGroup);

  const passFaceTex = createPassFaceTexture();
  const passMaterials = [
    goldMat, // right edge
    goldMat, // left edge
    goldMat, // top edge
    castIronMat, // bottom edge
    new THREE.MeshStandardMaterial({
      map: passFaceTex,
      roughness: 0.34,
      metalness: 0.65
    }), // front face
    castIronMat // back face
  ];

  const passSlab = new THREE.Mesh(new THREE.BoxGeometry(4.7, 2.75, 0.16), passMaterials);
  passGroup.add(passSlab);

  // Raised 3D Instanced QR Matrix Cubes on the right bay of the pass
  const qrPattern = [
    [1, 1, 1, 0, 1, 1, 1],
    [1, 0, 1, 1, 1, 0, 1],
    [1, 1, 1, 0, 1, 1, 1],
    [0, 1, 0, 1, 0, 1, 0],
    [1, 1, 1, 1, 0, 1, 1],
    [1, 0, 1, 0, 1, 0, 1],
    [1, 1, 1, 0, 1, 1, 1]
  ];
  const qrCoords = [];
  qrPattern.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (cell) qrCoords.push({ r, c });
    });
  });

  const qrCubeMat = new THREE.MeshStandardMaterial({
    color: 0xf5f5f3,
    emissive: 0xd4af37,
    emissiveIntensity: 0.15,
    roughness: 0.25,
    metalness: 0.75
  });
  const qrInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.115, 0.115, 0.05),
    qrCubeMat,
    qrCoords.length
  );
  const dummy = new THREE.Object3D();
  qrCoords.forEach(({ r, c }, idx) => {
    dummy.position.set(1.0 + (c - 3) * 0.145, 0.23 - (r - 3) * 0.145, 0.1);
    dummy.updateMatrix();
    qrInstanced.setMatrixAt(idx, dummy.matrix);
  });
  qrInstanced.instanceMatrix.needsUpdate = true;
  passGroup.add(qrInstanced);

  // Vertical Scanner Laser Bar sweeping across the pass
  const passLaser = new THREE.Mesh(
    new THREE.BoxGeometry(4.92, 0.055, 0.26),
    new THREE.MeshBasicMaterial({ color: 0xf3cf55 })
  );
  const passLaserGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(4.92, 0.42),
    new THREE.MeshBasicMaterial({
      color: 0xd4af37,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  passLaserGlow.position.z = 0.14;
  const passScannerRig = new THREE.Group();
  passScannerRig.add(passLaser, passLaserGlow);
  passGroup.add(passScannerRig);

  // =========================================================================
  // SCROLL-SCRUBBED STATE OBJECT (Driven by GSAP Timeline)
  // =========================================================================
  const rigState = {
    activeScene: 1,
    // Scene 1
    s1BarY: 5.5,
    s1Smoke: 0,
    s1Alpha: 1,
    // Scene 2
    s2RollX: -8.0,
    s2SmokeAlpha: 1,
    // Scene 3
    s3Unfold: 0,
    s3Scan: 0,
    // Scene 4
    s4Rise: 0,
    s4Scan: 0
  };

  function resize(width, height) {
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    const aspect = width / height;
    camera.aspect = aspect;
    // Pull camera back proportionally on narrow viewports so wide barbell & rolling plate fit cleanly
    camera.position.z = aspect < 1.35 ? 8.8 / Math.max(0.56, aspect * 0.74) : 8.8;
    camera.updateProjectionMatrix();
  }

  const hasTimer = typeof THREE.Timer === 'function';
  const timer = hasTimer ? new THREE.Timer() : new THREE.Clock();

  function renderFrame() {
    if (hasTimer) timer.update();
    timer.getDelta();
    const elapsed = hasTimer ? timer.getElapsed() : timer.elapsedTime;

    // Toggle scene visibility cleanly so off-screen groups cost zero GPU
    scene1.visible = rigState.activeScene === 1;
    scene2.visible = rigState.activeScene === 2;
    scene3.visible = rigState.activeScene === 3;
    scene4.visible = rigState.activeScene === 4;

    if (scene1.visible) {
      barbellRig.position.y = rigState.s1BarY;
      barbellRig.rotation.z = Math.sin(elapsed * 1.4) * 0.008 * rigState.s1Alpha;

      const sp = rigState.s1Smoke;
      shockRings.forEach((ring) => {
        const s = 1 + sp * 4.2;
        ring.scale.set(s, s, 1);
        ring.material.opacity = Math.max(0, Math.sin(sp * Math.PI) * 0.65 * rigState.s1Alpha);
      });

      smokePuffs.forEach((sprite) => {
        const u = sprite.userData;
        const drift = sp > 0.02 ? Math.sin(elapsed * 1.1 + u.phase) * 0.14 : 0;
        sprite.position.set(
          u.cx + u.vx * sp + drift,
          floorY + 0.25 + u.vy * sp * 1.9,
          barbellZ + u.vz * sp
        );
        const sc = u.baseScale * (0.25 + sp * 1.85);
        sprite.scale.set(sc, sc, 1);
        const fade = sp < 0.18 ? sp / 0.18 : Math.max(0, 1 - (sp - 0.18) / 0.85);
        sprite.material.opacity = fade * 0.46 * rigState.s1Alpha;
      });
    }

    if (scene2.visible) {
      const px = rigState.s2RollX;
      rollingCarrier.position.x = px;
      rollingCarrier.position.y = plateFloorY + plateR;
      // Subtle realistic heavy-iron gyroscopic wobble while rolling
      rollingCarrier.rotation.y = 0.22 + Math.sin(elapsed * 2.1) * 0.05;
      rollingCarrier.rotation.x = 0.04 + Math.cos(elapsed * 1.7) * 0.025;
      // Exact no-slip clockwise rolling (upright 0 rad right at center stage x=0)
      plateWheel.rotation.z = -px / plateR;

      const wakeLen = 5.8;
      trailSmokePuffs.forEach((sprite) => {
        const u = sprite.userData;
        const distBehind = px - 0.25 - u.spawnX;
        if (distBehind <= 0 || distBehind >= wakeLen) {
          sprite.material.opacity = 0;
          return;
        }
        const age = distBehind / wakeLen;
        const swirl = Math.sin(elapsed * 1.35 + u.phase) * 0.18;
        sprite.position.set(
          u.spawnX + u.driftX * age + swirl,
          plateFloorY + 0.18 + u.liftY * Math.pow(age, 0.72),
          plateZ - 0.15 + u.vz * age
        );
        const sc = u.baseScale * (0.42 + age * 2.05);
        sprite.scale.set(sc, sc, 1);
        const fade = age < 0.14 ? age / 0.14 : Math.max(0, 1 - (age - 0.14) / 0.86);
        sprite.material.opacity = fade * 0.48 * rigState.s2SmokeAlpha;
      });
    }

    if (scene3.visible) {
      const u = rigState.s3Unfold;
      floorDiorama.scale.set(Math.max(0.001, u), Math.max(0.001, u), Math.max(0.001, u));
      floorDiorama.position.y = -2.2 + u * 0.85;
      floorDiorama.rotation.y = Math.sin(elapsed * 0.55) * 0.12;

      const sweepX = -2.85 + ((rigState.s3Scan * 5.7 + Math.sin(elapsed * 1.3) * 0.45) % 5.7);
      scanBeamGroup.position.x = THREE.MathUtils.clamp(
        -2.85 + rigState.s3Scan * 5.7 + Math.sin(elapsed * 1.4) * 0.35 * u,
        -2.88,
        2.88
      );
      scanCurtain.material.opacity = 0.2 * u;

      stationBeacons.forEach((b) => {
        const lit = scanBeamGroup.position.x >= b.x - 0.35 ? 1 : 0.12;
        b.stationMat.emissiveIntensity = lit * 0.42 * u;
        b.beaconRing.material.opacity = (0.12 + lit * 0.65) * u;
        void sweepX;
      });
    }

    if (scene4.visible) {
      const r = rigState.s4Rise;
      passGroup.position.y = -5.4 + r * 4.22;
      passGroup.rotation.y = (1 - r) * -0.55 + Math.sin(elapsed * 0.9) * 0.1;
      passGroup.rotation.x = (1 - r) * 0.35 + Math.cos(elapsed * 0.7) * 0.05;

      const scanY = 1.28 - rigState.s4Scan * 2.56;
      passScannerRig.position.y = scanY;
      const beamAlpha = Math.sin(rigState.s4Scan * Math.PI);
      passLaser.visible = beamAlpha > 0.04;
      passLaserGlow.material.opacity = beamAlpha * 0.34;
      qrCubeMat.emissiveIntensity = 0.12 + rigState.s4Scan * 0.55;
    }

    renderer.render(scene, camera);
  }

  let running = false;
  function setLoopActive(active) {
    if (active === running) return;
    running = active;
    renderer.setAnimationLoop(active ? renderFrame : null);
    if (active) renderFrame();
  }

  function dispose() {
    setLoopActive(false);
    scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => {
          if (m.map) m.map.dispose();
          if (m.bumpMap) m.bumpMap.dispose();
          m.dispose();
        });
      } else if (obj.material) {
        if (obj.material.map) obj.material.map.dispose();
        if (obj.material.bumpMap) obj.material.bumpMap.dispose();
        obj.material.dispose();
      }
    });
    smokeTex.dispose();
    plate45Tex.dispose();
    passFaceTex.dispose();
    renderer.dispose();
  }

  return { rigState, resize, renderFrame, setLoopActive, dispose };
}
