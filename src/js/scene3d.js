// ============================================================
// SCENE3D.JS – Three.js 3D backyard scene
// ============================================================

const Scene3D = (() => {
  'use strict';

  // ---- Core objects ----
  let renderer, scene, camera;
  let sunLight, ambientLight, sunMesh;
  let groundMesh;
  let playerGroup, playerBodyMesh;

  // Walk state
  let _walkTarget  = null;  // { x, z }
  let _walkCb      = null;
  const WALK_SPEED = 6;     // units per second

  // Object registries
  const trees      = [];    // THREE.Group[]
  const leafMeshes = [];    // THREE.Mesh[]
  const gardenBeds = {};    // id -> THREE.Group
  const collectMeshes = []; // THREE.Mesh[]
  let tapGroup, animalGroup, mowerGroup, bbqGroup, playGroup;

  // Click callback (set by Interactions)
  let _clickCb = null;

  // Sky phases (time 0..1)
  const SKY_PHASES = [
    { at: 0,    sky: 0xff7043, fog: 0xff8c69, sun: 0xffaa44, amb: 0.35 },
    { at: 0.15, sky: 0x87ceeb, fog: 0xc9e8f5, sun: 0xfff5cc, amb: 0.55 },
    { at: 0.45, sky: 0x42a5f5, fog: 0x90caf9, sun: 0xfff5cc, amb: 0.65 },
    { at: 0.70, sky: 0xff8c00, fog: 0xff8a65, sun: 0xff9966, amb: 0.45 },
    { at: 0.85, sky: 0x0d1b5e, fog: 0x1a237e, sun: 0x3050c0, amb: 0.15 },
  ];

  // Simple drifting cloud meshes
  const cloudMeshes = [];

  // ====================================================
  //  INIT
  // ====================================================
  function init() {
    const container = document.getElementById('canvas-container');

    // ---- Renderer ----
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled  = true;
    renderer.shadowMap.type     = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';

    // ---- Scene ----
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.Fog(0xc9e8f5, 22, 46);

    // ---- Camera (elevated 3/4 perspective) ----
    camera = new THREE.PerspectiveCamera(52, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(0, 16, 21);
    camera.lookAt(0, 0, -1);

    // ---- Lights ----
    ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambientLight);

    sunLight = new THREE.DirectionalLight(0xfff5cc, 1.1);
    sunLight.position.set(10, 22, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(2048, 2048);
    sunLight.shadow.camera.near   = 0.1;
    sunLight.shadow.camera.far    = 65;
    sunLight.shadow.camera.left   = -22;
    sunLight.shadow.camera.right  = 22;
    sunLight.shadow.camera.top    = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.bias = -0.001;
    scene.add(sunLight);

    // ---- Build scene objects ----
    buildGround();
    buildFence();
    buildSunSphere();
    buildClouds();
    buildTrees();
    buildGardenBeds();
    buildLeaves();
    buildTap();
    buildAnimalZone();
    buildMower();
    buildCollectibles();
    buildBBQHouse();
    buildPlayArea();
    buildFlowerPots();
    buildPlayer();

    // ---- Events ----
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('click',     onCanvasClick);
    renderer.domElement.addEventListener('mousemove', onCanvasMouseMove);

    // ---- Render loop ----
    let last = 0;
    function animate(ts) {
      requestAnimationFrame(animate);
      const dt = Math.min((ts - last) / 1000, 0.1);
      last = ts;
      update(dt);
      renderer.render(scene, camera);
    }
    requestAnimationFrame(animate);
  }

  function onResize() {
    const c = document.getElementById('canvas-container');
    camera.aspect = c.clientWidth / c.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(c.clientWidth, c.clientHeight);
  }

  // ====================================================
  //  UPDATE
  // ====================================================
  function update(dt) {
    // Player movement
    if (_walkTarget && playerGroup) {
      const dx   = _walkTarget.x - playerGroup.position.x;
      const dz   = _walkTarget.z - playerGroup.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < 0.12) {
        playerGroup.position.x = _walkTarget.x;
        playerGroup.position.z = _walkTarget.z;
        _walkTarget = null;
        animateLegs(false, 0);
        if (_walkCb) { const cb = _walkCb; _walkCb = null; cb(); }
      } else {
        const s = WALK_SPEED * dt;
        playerGroup.position.x += (dx / dist) * s;
        playerGroup.position.z += (dz / dist) * s;
        playerGroup.rotation.y  = Math.atan2(dx / dist, dz / dist);
        animateLegs(true, dt);
      }
      // Gentle camera follow
      camera.position.x += (playerGroup.position.x * 0.25 - camera.position.x) * 0.06;
    }

    // Drift clouds
    cloudMeshes.forEach(c => {
      c.position.x += c.userData.speed * dt;
      if (c.position.x > 22) c.position.x = -22;
    });

    // Keep speech bubble over player
    updateBubblePosition();
  }

  // Simple leg swing animation
  let _legTime = 0;
  function animateLegs(walking, dt) {
    if (!playerGroup) return;
    _legTime += walking ? dt * 8 : 0;
    const swing = walking ? Math.sin(_legTime) * 0.4 : 0;
    const legs = playerGroup.userData.legs;
    if (legs) {
      legs[0].rotation.x =  swing;
      legs[1].rotation.x = -swing;
    }
  }

  // ====================================================
  //  GROUND
  // ====================================================
  function buildGround() {
    const tc  = document.createElement('canvas');
    tc.width  = 256; tc.height = 256;
    const ctx = tc.getContext('2d');
    ctx.fillStyle = '#5a9e3a';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const g = 40 + Math.floor(Math.random() * 50);
      ctx.fillStyle = `rgba(0,${g},0,${0.06 + Math.random() * 0.12})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 3 + Math.random() * 3);
    }
    const tex = new THREE.CanvasTexture(tc);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 7);

    groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(36, 24),
      new THREE.MeshLambertMaterial({ map: tex })
    );
    groundMesh.rotation.x   = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    groundMesh.userData      = { type: 'ground' };
    scene.add(groundMesh);
  }

  // ====================================================
  //  FENCE
  // ====================================================
  function buildFence() {
    const g    = new THREE.Group();
    const pMat = new THREE.MeshLambertMaterial({ color: 0xa0785a });
    const rMat = new THREE.MeshLambertMaterial({ color: 0xb8906e });
    const pGeo = new THREE.BoxGeometry(0.14, 1.4, 0.14);

    [0.38, 0.88].forEach(ry => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(36, 0.08, 0.12), rMat);
      rail.position.set(0, ry, -10.6);
      rail.castShadow = true;
      g.add(rail);
    });
    for (let i = 0; i < 37; i++) {
      const p = new THREE.Mesh(pGeo, pMat);
      p.position.set(-18 + i, 0.7, -10.6);
      p.castShadow = true;
      g.add(p);
    }
    scene.add(g);
  }

  // ====================================================
  //  SUN SPHERE
  // ====================================================
  function buildSunSphere() {
    sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xffe082 })
    );
    sunMesh.position.set(12, 18, -18);
    scene.add(sunMesh);
  }

  // ====================================================
  //  CLOUDS
  // ====================================================
  function buildClouds() {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
    for (let i = 0; i < 6; i++) {
      const w = 3.5 + Math.random() * 3;
      const cloud = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5), mat.clone());
      cloud.rotation.x = -1.3;
      cloud.position.set(-20 + i * 8 + Math.random() * 4, 11 + Math.random() * 3, -15 + Math.random() * 3);
      cloud.userData.speed = 0.4 + Math.random() * 0.7;
      scene.add(cloud);
      cloudMeshes.push(cloud);
    }
  }

  // ====================================================
  //  TREES
  // ====================================================
  function makeTree(x, z, id) {
    const g = new THREE.Group();
    g.userData = { type: 'tree', id };

    // Trunk
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.24, 1.6, 8),
      new THREE.MeshLambertMaterial({ color: 0x8d6e63 })
    );
    trunk.position.y = 0.8;
    trunk.castShadow = true;
    trunk.userData = { type: 'tree', id };
    g.add(trunk);

    // Crown
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0x388e3c })
    );
    crown.position.y = 2.8;
    crown.castShadow = true;
    crown.userData = { type: 'tree', id };
    g.add(crown);

    // Fruit
    const fruit = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 7, 6),
      new THREE.MeshLambertMaterial({ color: 0xe53935 })
    );
    fruit.position.set(0.9, 2.25, 0.65);
    fruit.castShadow = true;
    fruit.userData = { type: 'tree-fruit', treeId: id, picked: false };
    g.add(fruit);
    g.userData.fruit = fruit;

    g.position.set(x, 0, z);
    scene.add(g);
    trees.push(g);
    return g;
  }

  function buildTrees() {
    makeTree(-10, -5, 'tree-1');
    makeTree( 10, -5, 'tree-2');
  }

  // ====================================================
  //  GARDEN BEDS
  // ====================================================
  function makeGardenBed(x, z, id) {
    const g = new THREE.Group();
    g.userData = { type: 'garden', id };

    const border = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.26, 1.6),
      new THREE.MeshLambertMaterial({ color: 0x795548 })
    );
    border.position.y = 0.0;
    border.castShadow = true;
    border.receiveShadow = true;
    border.userData = { type: 'garden', id };
    g.add(border);

    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.18, 1.3),
      new THREE.MeshLambertMaterial({ color: 0x4e342e })
    );
    soil.position.y = 0.16;
    soil.receiveShadow = true;
    soil.userData = { type: 'garden', id };
    g.add(soil);

    g.userData.plants = [];
    g.userData.waterDot = null;
    g.position.set(x, 0, z);
    gardenBeds[id] = g;
    scene.add(g);
    return g;
  }

  function buildGardenBeds() {
    makeGardenBed(-4, 2.5, 'bed-1');
    makeGardenBed( 4, 2.5, 'bed-2');
  }

  // ====================================================
  //  LEAVES
  // ====================================================
  function buildLeaves() {
    const positions = [
      { id: 'leaf-1', x: -7,  z:  4.5 },
      { id: 'leaf-2', x: -2,  z:  5.5 },
      { id: 'leaf-3', x:  5,  z:  3.8 },
      { id: 'leaf-4', x:  9,  z:  4.8 },
    ];
    const colors = [0xd4891a, 0xe53935, 0xd4891a, 0xe53935];
    positions.forEach(({ id, x, z }, i) => {
      const leaf = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 0.55),
        new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide })
      );
      leaf.rotation.x = -Math.PI / 2;
      leaf.position.set(x, 0.025, z);
      leaf.userData = { type: 'leaf', id, raked: false };
      scene.add(leaf);
      leafMeshes.push(leaf);
    });
  }

  // ====================================================
  //  TAP
  // ====================================================
  function buildTap() {
    tapGroup = new THREE.Group();
    tapGroup.userData = { type: 'tap', id: 'tap-1' };

    const postMat = new THREE.MeshLambertMaterial({ color: 0x546e7a });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), postMat);
    post.position.y = 0.5;
    post.castShadow = true;
    post.userData = { type: 'tap', id: 'tap-1' };
    tapGroup.add(post);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.18), new THREE.MeshLambertMaterial({ color: 0x37474f }));
    head.position.set(0.2, 1.0, 0);
    head.userData = { type: 'tap', id: 'tap-1' };
    tapGroup.add(head);

    tapGroup.position.set(-13, 0, 3);
    scene.add(tapGroup);
  }

  // ====================================================
  //  ANIMAL ZONE
  // ====================================================
  function buildAnimalZone() {
    animalGroup = new THREE.Group();
    animalGroup.userData = { type: 'animal', id: 'animal-zone' };

    const poleMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.3, 8), poleMat);
    pole.position.y = 0.65;
    pole.castShadow = true;
    pole.userData = { type: 'animal', id: 'animal-zone' };
    animalGroup.add(pole);

    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.36, 0.12, 10),
      new THREE.MeshLambertMaterial({ color: 0xa0522d })
    );
    tray.position.y = 1.28;
    tray.userData = { type: 'animal', id: 'animal-zone' };
    animalGroup.add(tray);

    animalGroup.position.set(13, 0, 0);
    scene.add(animalGroup);
  }

  // ====================================================
  //  MOWER
  // ====================================================
  function buildMower() {
    mowerGroup = new THREE.Group();
    mowerGroup.userData = { type: 'mower', id: 'mower' };

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.4, 0.72),
      new THREE.MeshLambertMaterial({ color: 0xe53935 })
    );
    body.position.y = 0.32;
    body.castShadow = true;
    body.userData = { type: 'mower', id: 'mower' };
    mowerGroup.add(body);

    const wheelMat = new THREE.MeshLambertMaterial({ color: 0x212121 });
    const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.12, 10);
    [[-0.37, 0.17, 0.32], [0.37, 0.17, 0.32], [-0.37, 0.17, -0.32], [0.37, 0.17, -0.32]].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      w.userData = { type: 'mower', id: 'mower' };
      mowerGroup.add(w);
    });

    mowerGroup.position.set(-13, 0, -1);
    scene.add(mowerGroup);
  }

  // ====================================================
  //  COLLECTIBLES
  // ====================================================
  function buildCollectibles() {
    [
      { id: 'stick-1', item: 'stick', x:  2,  z: 5.8, color: 0x8d6e63 },
      { id: 'toy-1',   item: 'toy',   x:  7,  z: 4.2, color: 0xef5350 },
    ].forEach(({ id, item, x, z, color }) => {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.23, 8, 8),
        new THREE.MeshLambertMaterial({ color })
      );
      mesh.position.set(x, 0.23, z);
      mesh.castShadow = true;
      mesh.userData = { type: 'collectible', id, item };
      scene.add(mesh);
      collectMeshes.push(mesh);
    });
  }

  // ====================================================
  //  BBQ HOUSE
  // ====================================================
  function buildBBQHouse() {
    bbqGroup = new THREE.Group();
    bbqGroup.userData = { type: 'bbq', id: 'bbq-house' };

    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 2.2, 2.0),
      new THREE.MeshLambertMaterial({ color: 0x5d4037 })
    );
    walls.position.y = 1.1;
    walls.castShadow = true;
    walls.userData = { type: 'bbq', id: 'bbq-house' };
    bbqGroup.add(walls);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.9, 1.1, 4),
      new THREE.MeshLambertMaterial({ color: 0xb71c1c })
    );
    roof.position.y = 2.75;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    roof.userData = { type: 'bbq', id: 'bbq-house' };
    bbqGroup.add(roof);

    bbqGroup.position.set(0, 0, -4.5);
    bbqGroup.visible = false;
    scene.add(bbqGroup);
  }

  // ====================================================
  //  PLAY AREA (swing set)
  // ====================================================
  function buildPlayArea() {
    playGroup = new THREE.Group();
    playGroup.userData = { type: 'play', id: 'play-area-1' };

    const poleMat = new THREE.MeshLambertMaterial({ color: 0x1565c0 });
    const poleGeo = new THREE.CylinderGeometry(0.065, 0.065, 2.6, 8);

    [-1.1, 1.1].forEach(sx => {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(sx, 1.3, 0);
      pole.castShadow = true;
      pole.userData = { type: 'play', id: 'play-area-1' };
      playGroup.add(pole);
    });

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.35, 8), poleMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 2.6;
    bar.userData = { type: 'play', id: 'play-area-1' };
    playGroup.add(bar);

    const seat = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.07, 0.26),
      new THREE.MeshLambertMaterial({ color: 0xf57f17 })
    );
    seat.position.y = 0.85;
    seat.userData = { type: 'play', id: 'play-area-1' };
    playGroup.add(seat);

    playGroup.position.set(7.5, 0, -3.5);
    playGroup.visible = false;
    scene.add(playGroup);
  }

  // ====================================================
  //  FLOWER POTS
  // ====================================================
  function buildFlowerPots() {
    [{ x: -6, z: 6.5 }, { x: 6, z: 6.5 }].forEach(({ x, z }) => {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.17, 0.4, 8),
        new THREE.MeshLambertMaterial({ color: 0xe64a19 })
      );
      pot.position.set(x, 0.2, z);
      pot.castShadow = true;
      scene.add(pot);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.35, 6),
        new THREE.MeshLambertMaterial({ color: 0x388e3c })
      );
      stem.position.set(x, 0.57, z);
      scene.add(stem);

      const bloom = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 7, 7),
        new THREE.MeshLambertMaterial({ color: 0xec407a })
      );
      bloom.position.set(x, 0.82, z);
      scene.add(bloom);
    });
  }

  // ====================================================
  //  PLAYER
  // ====================================================
  function buildPlayer() {
    playerGroup = new THREE.Group();

    const skin   = new THREE.MeshLambertMaterial({ color: 0xffcc99 });
    const body   = new THREE.MeshLambertMaterial({ color: 0x1565c0 }); // default: boy (blue)
    const legMat = new THREE.MeshLambertMaterial({ color: 0x37474f });
    const eyeMat = new THREE.MeshLambertMaterial({ color: 0x212121 });

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.54, 0.54), skin);
    head.position.y = 1.67;
    head.castShadow = true;
    playerGroup.add(head);

    // Eyes (tiny boxes)
    [[-0.12, 0], [0.12, 0]].forEach(([ex]) => {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.06), eyeMat);
      eye.position.set(ex, 1.68, 0.27);
      playerGroup.add(eye);
    });

    // Torso
    playerBodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.3), body);
    playerBodyMesh.position.y = 1.15;
    playerBodyMesh.castShadow = true;
    playerGroup.add(playerBodyMesh);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.18, 0.58, 0.18);
    [-0.37, 0.37].forEach(ax => {
      const arm = new THREE.Mesh(armGeo, body.clone());
      arm.position.set(ax, 1.12, 0);
      arm.castShadow = true;
      playerGroup.add(arm);
    });

    // Legs
    const legGeo = new THREE.BoxGeometry(0.2, 0.65, 0.2);
    const legs = [-0.13, 0.13].map(lx => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, 0.35, 0);
      leg.castShadow = true;
      playerGroup.add(leg);
      return leg;
    });
    playerGroup.userData.legs = legs;
    playerGroup.userData.bodyMat = body;

    playerGroup.position.set(0, 0, 4);
    scene.add(playerGroup);
  }

  // ====================================================
  //  SPEECH BUBBLE POSITION
  // ====================================================
  function updateBubblePosition() {
    if (!playerGroup || !renderer) return;
    const v = new THREE.Vector3();
    playerGroup.getWorldPosition(v);
    v.y += 2.6;
    v.project(camera);

    const cv   = renderer.domElement.getBoundingClientRect();
    const sx   = cv.left + (v.x * 0.5 + 0.5) * cv.width;
    const sy   = cv.top  + (-v.y * 0.5 + 0.5) * cv.height;
    const bub  = document.getElementById('speech-bubble');
    if (bub) {
      bub.style.left      = sx + 'px';
      bub.style.top       = sy + 'px';
      bub.style.transform = 'translate(-50%, -110%)';
    }
  }

  // ====================================================
  //  RAYCASTING
  // ====================================================
  const _rc    = new THREE.Raycaster();
  const _mouse = new THREE.Vector2();

  function _getRaycastTargets() {
    const targets = [];
    scene.traverse(o => { if (o.isMesh && o.userData.type) targets.push(o); });
    return targets;
  }

  function onCanvasClick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    _mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    _mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
    _rc.setFromCamera(_mouse, camera);

    const hits = _rc.intersectObjects(_getRaycastTargets(), false);
    if (!hits.length) return;

    const { point, object } = hits[0];
    const ud = object.userData;

    if (ud.type === 'ground') {
      walkToPoint(point.x, point.z);
      return;
    }

    // Walk close to object, then fire callback
    const wp = new THREE.Vector3();
    object.getWorldPosition(wp);
    const standZ = Math.min(wp.z + 1.6, 8);
    walkToPoint(wp.x, standZ, () => {
      if (_clickCb) _clickCb(ud);
    });
  }

  function onCanvasMouseMove(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    _mouse.x =  ((e.clientX - rect.left) / rect.width)  * 2 - 1;
    _mouse.y = -((e.clientY - rect.top)  / rect.height) * 2 + 1;
    _rc.setFromCamera(_mouse, camera);

    const targets = _getRaycastTargets().filter(o => o.userData.type !== 'ground');
    const hits    = _rc.intersectObjects(targets, false);

    if (hits.length) {
      const label = _labelFor(hits[0].object.userData.type);
      if (label) {
        showActionTooltip(label, e.clientX + 14, e.clientY - 32);
        renderer.domElement.style.cursor = 'pointer';
        return;
      }
    }
    hideActionTooltip();
    renderer.domElement.style.cursor = 'crosshair';
  }

  function _labelFor(type) {
    return ({
      garden:      '🌱 Plant seeds or water',
      'tree-fruit':'🍎 Pick fruit (hand)',
      tree:        '🍎 Click fruit on tree',
      leaf:        '🍂 Rake leaf',
      tap:         '🚰 Toggle water',
      animal:      '🐦 Feed animals',
      collectible: '✨ Collect item',
      mower:       '🚜 Mow lawn',
      bbq:         '🍖 BBQ Hut',
      play:        '🛝 Play Zone',
    })[type] || null;
  }

  // ====================================================
  //  WALK
  // ====================================================
  function walkToPoint(x, z, cb) {
    _walkTarget = {
      x: Math.max(-15, Math.min(15, x)),
      z: Math.max(-9,  Math.min(8,  z)),
    };
    _walkCb = cb || null;
  }

  // ====================================================
  //  DAY / NIGHT
  // ====================================================
  function updateLighting(t) {
    let phase = SKY_PHASES[0];
    for (const p of SKY_PHASES) { if (t >= p.at) phase = p; }

    scene.background.set(phase.sky);
    scene.fog.color.set(phase.fog);

    // Sun arc across the sky
    const angle = t * Math.PI;
    sunMesh.position.x   = -14 + Math.cos(angle) * 22;
    sunMesh.position.y   =   4 + Math.sin(angle) * 18;
    sunMesh.position.z   = -18;
    sunLight.position.copy(sunMesh.position);

    const sinA = Math.max(0, Math.sin(angle));
    sunLight.intensity     = 0.25 + sinA * 1.0;
    ambientLight.intensity = phase.amb;
    sunLight.color.set(phase.sun);

    if (t > 0.85) {
      ambientLight.color.set(0x3040a0);
    } else {
      ambientLight.color.set(0xffffff);
    }
  }

  // ====================================================
  //  CUSTOMISATION HELPERS
  // ====================================================
  function setGrassType(type) {
    const map = { normal: 0x5a9e3a, long: 0x2e7d32, dry: 0xc8a050, clover: 0x4caf50 };
    if (groundMesh) groundMesh.material.color.set(map[type] || map.normal);
  }

  function addTree() {
    const slots = [[-6,-6],[6,-6],[-12,-4],[12,-4],[0,-8]];
    const i = trees.length;
    if (i >= slots.length + 2) { showToast('🌳 Max trees reached!'); return; }
    const [x, z] = slots[i - 2] || slots[slots.length - 1];
    makeTree(x, z, `tree-dyn-${i + 1}`);
    showToast('🌳 Tree added!');
  }

  function removeLastTree() {
    if (trees.length <= 2) { showToast('🌳 Keep at least 2 trees.'); return; }
    const t = trees.pop();
    scene.remove(t);
    showToast('Tree removed.');
  }

  function setBBQVisible(v)  { if (bbqGroup)  bbqGroup.visible  = !!v; }
  function setPlayVisible(v) { if (playGroup) playGroup.visible = !!v; }

  // ====================================================
  //  BED PLANTS
  // ====================================================
  function updateBedPlants(id) {
    const beds    = State.get('scene.gardenBeds');
    const bedData = beds[id];
    const bedGrp  = gardenBeds[id];
    if (!bedGrp || !bedData) return;

    // Clear old plants
    bedGrp.userData.plants.forEach(p => bedGrp.remove(p));
    bedGrp.userData.plants = [];
    if (bedGrp.userData.waterDot) { bedGrp.remove(bedGrp.userData.waterDot); bedGrp.userData.waterDot = null; }

    (bedData.seeds || []).forEach((seed, i) => {
      const grown  = bedData.grown;
      const colors = { sunflower: 0xffca28, carrot: 0xff8f00, tomato: 0xe53935, generic: 0x66bb6a };
      const col    = grown ? (colors[seed] || 0x66bb6a) : 0x388e3c;
      const h      = grown ? 0.6 : 0.22;
      const stem   = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, h, 6),
        new THREE.MeshLambertMaterial({ color: col })
      );
      stem.position.set(-0.7 + i * 0.7, 0.22 + h / 2, 0);
      bedGrp.add(stem);
      bedGrp.userData.plants.push(stem);

      if (grown) {
        const bud = new THREE.Mesh(
          new THREE.SphereGeometry(0.17, 7, 6),
          new THREE.MeshLambertMaterial({ color: colors[seed] || 0x66bb6a })
        );
        bud.position.set(-0.7 + i * 0.7, 0.22 + h + 0.14, 0);
        bedGrp.add(bud);
        bedGrp.userData.plants.push(bud);
      }
    });

    if (bedData.watered) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.1, 6, 6),
        new THREE.MeshLambertMaterial({ color: 0x2196f3 })
      );
      dot.position.set(1.05, 0.45, 0.55);
      bedGrp.add(dot);
      bedGrp.userData.waterDot = dot;
    }
  }

  // ====================================================
  //  LEAF / FRUIT REMOVAL
  // ====================================================
  function rakeLeaf3D(id) {
    const idx = leafMeshes.findIndex(l => l.userData.id === id);
    if (idx !== -1) { scene.remove(leafMeshes[idx]); leafMeshes.splice(idx, 1); }
  }

  function pickFruit3D(treeId) {
    const t = trees.find(t => t.userData.id === treeId);
    if (t && t.userData.fruit) { t.userData.fruit.visible = false; t.userData.fruit.userData.picked = true; }
  }

  function collectibleRemove3D(id) {
    const idx = collectMeshes.findIndex(m => m.userData.id === id);
    if (idx !== -1) { scene.remove(collectMeshes[idx]); collectMeshes.splice(idx, 1); }
  }

  // ====================================================
  //  PLAYER CHARACTER TYPE
  // ====================================================
  function setCharacterType(type) {
    if (!playerGroup) return;
    const col = type === 'girl' ? 0xe91e63 : 0x1565c0;
    playerGroup.userData.bodyMat.color.set(col);
  }

  // ====================================================
  //  SCREEN POSITION HELPER (for particles)
  // ====================================================
  function getPlayerScreenPos() {
    if (!playerGroup || !renderer) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const v = new THREE.Vector3();
    playerGroup.getWorldPosition(v);
    v.y += 1.0;
    v.project(camera);
    const cv = renderer.domElement.getBoundingClientRect();
    return {
      x: cv.left + (v.x * 0.5 + 0.5) * cv.width,
      y: cv.top  + (-v.y * 0.5 + 0.5) * cv.height,
    };
  }

  // ====================================================
  //  RESTORE FROM SAVED STATE
  // ====================================================
  function restoreFromState() {
    setGrassType(State.get('scene.grassType') || 'normal');
    if (State.get('scene.bbqVisible'))  setBBQVisible(true);
    if (State.get('scene.playVisible')) setPlayVisible(true);

    // Dynamic trees
    const savedTrees = State.get('scene.trees') || [];
    savedTrees.filter(id => id.startsWith('tree-dyn')).forEach(() => addTree());

    // Garden bed state
    ['bed-1', 'bed-2'].forEach(id => updateBedPlants(id));

    // Leaves already raked
    const raked = State.get('scene.leavesRaked') || {};
    Object.keys(raked).forEach(id => { if (raked[id]) rakeLeaf3D(id); });

    // Fruits picked
    const fruits = State.get('scene.treeFruits') || {};
    Object.keys(fruits).forEach(id => { if (fruits[id]) pickFruit3D(id); });

    // Collectibles taken
    const coll = State.get('scene.collectibles') || {};
    Object.keys(coll).forEach(id => { if (coll[id]) collectibleRemove3D(id); });
  }

  // ====================================================
  //  PUBLIC API
  // ====================================================
  return {
    init,
    onObjectClick:      (cb) => { _clickCb = cb; },
    walkToPoint,
    updateLighting,
    setGrassType,
    addTree,
    removeLastTree,
    setBBQVisible,
    setPlayVisible,
    updateBedPlants,
    rakeLeaf3D,
    pickFruit3D,
    collectibleRemove3D,
    setCharacterType,
    getPlayerScreenPos,
    restoreFromState,
    getLeafMeshes: () => leafMeshes,
  };
})();
