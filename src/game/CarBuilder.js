import * as THREE from 'three';

const SHAPE_DIMENSIONS = {
  sport: { width: 1.96, height: 0.48, length: 4.35, cabinH: 0.44, cabinL: 1.95, cabinZ: 0.14, wheelR: 0.36 },
  coupe: { width: 1.92, height: 0.46, length: 4.25, cabinH: 0.42, cabinL: 1.85, cabinZ: 0.2, wheelR: 0.35 },
  muscle: { width: 2.04, height: 0.56, length: 4.55, cabinH: 0.46, cabinL: 1.9, cabinZ: 0.28, wheelR: 0.38 },
  suv: { width: 2.1, height: 0.72, length: 4.6, cabinH: 0.62, cabinL: 2.65, cabinZ: 0.25, wheelR: 0.43 },
  supercar: { width: 2.02, height: 0.42, length: 4.35, cabinH: 0.38, cabinL: 1.9, cabinZ: -0.05, wheelR: 0.36 },
  wedge: { width: 2.06, height: 0.39, length: 4.45, cabinH: 0.36, cabinL: 1.85, cabinZ: -0.08, wheelR: 0.36 },
  grandtourer: { width: 1.98, height: 0.47, length: 4.48, cabinH: 0.42, cabinL: 1.95, cabinZ: 0.24, wheelR: 0.36 },
  sedan: { width: 1.96, height: 0.54, length: 4.65, cabinH: 0.48, cabinL: 2.35, cabinZ: 0.12, wheelR: 0.36 },
  hypercar: { width: 2.06, height: 0.43, length: 4.42, cabinH: 0.38, cabinL: 1.82, cabinZ: 0.02, wheelR: 0.37 },
  trackhyper: { width: 2.08, height: 0.4, length: 4.48, cabinH: 0.36, cabinL: 1.78, cabinZ: -0.05, wheelR: 0.37 },
};

function buildWheelMesh(wheelR, rimDesign, tireMat, rimMat, accentMat) {
  const spinGroup = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.28, 22);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  spinGroup.add(tire);

  const rimRadius = wheelR * 0.64;
  const rimWidth = rimDesign === 'deepdish' ? 0.31 : 0.29;
  const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, rimWidth, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  spinGroup.add(rim);

  // Distinct spokes / hub cap visible on outer faces
  const spokeCount = rimDesign === 'mesh' ? 8 : rimDesign === 'deepdish' ? 3 : 5;
  const spokeThick = rimDesign === 'deepdish' ? 0.065 : 0.04;
  const spokeGeo = new THREE.BoxGeometry(0.32, rimRadius * 1.75, spokeThick);

  for (let i = 0; i < spokeCount; i += 1) {
    const spoke = new THREE.Mesh(spokeGeo, accentMat);
    spoke.rotation.x = (i * Math.PI) / spokeCount;
    spinGroup.add(spoke);
  }

  return spinGroup;
}

/**
 * Builds a distinct 3D vehicle assembly for any car in CAR_CATALOG with full customization support.
 */
export function buildCarModel(carSpec, customization = {}) {
  const dims = SHAPE_DIMENSIONS[carSpec.shape] || SHAPE_DIMENSIONS.sport;
  const paintHex = customization.paintColor || carSpec.defaultColor;
  const rimHex = customization.rimColor || '#cbd5e1';
  const rimDesign = customization.rimDesign || 'sport5';
  const windowTint = customization.windowTint ?? 0.92;
  const spoilerStyle = customization.spoilerStyle || carSpec.spoilerStyle;
  const underglowColor = customization.underglowColor || null;

  const root = new THREE.Group();
  // Pivot group centered at car center-of-mass height so barrel rolls spin wheels + body together
  const bodyPivotY = dims.wheelR + 0.38;
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = bodyPivotY;
  root.add(bodyGroup);

  const chassisGroup = new THREE.Group();
  chassisGroup.position.y = -bodyPivotY;
  bodyGroup.add(chassisGroup);

  const paintMat = new THREE.MeshStandardMaterial({
    color: paintHex,
    metalness: 0.78,
    roughness: 0.18,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.5,
    roughness: 0.38,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: windowTint > 0.94 ? '#020617' : windowTint > 0.8 ? '#0f172a' : '#334155',
    metalness: 0.92,
    roughness: 0.08,
    transparent: windowTint < 0.95,
    opacity: windowTint,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    metalness: 0.9,
    roughness: 0.15,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimHex,
    metalness: 0.85,
    roughness: 0.2,
  });
  const spokeAccentMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.6,
    roughness: 0.35,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.78 });
  const headLightMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
  const tailLightMat = new THREE.MeshBasicMaterial({ color: '#991b1b' });
  const flameMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.9,
  });

  const bodyY = dims.wheelR + dims.height * 0.34;

  const mainBody = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width, dims.height, dims.length),
    paintMat
  );
  mainBody.position.y = bodyY;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  chassisGroup.add(mainBody);

  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width + 0.04, 0.1, 0.45),
    carbonMat
  );
  splitter.position.set(0, dims.wheelR * 0.68, -dims.length / 2 + 0.12);
  chassisGroup.add(splitter);

  const hoodY = bodyY + dims.height * 0.46;
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width * 0.86, 0.14, dims.length * 0.33),
    paintMat
  );
  hood.position.set(0, hoodY, -dims.length * 0.28);
  hood.rotation.x = carSpec.shape === 'wedge' || carSpec.shape === 'trackhyper' ? 0.13 : 0.07;
  hood.userData.baseY = hoodY;
  hood.userData.baseRotX = hood.rotation.x;
  hood.castShadow = true;
  chassisGroup.add(hood);

  if (carSpec.shape === 'muscle') {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.75), carbonMat);
    scoop.position.set(0, hoodY + 0.08, -dims.length * 0.25);
    chassisGroup.add(scoop);
  } else if (carSpec.shape === 'supercar' || carSpec.shape === 'trackhyper') {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.52), carbonMat);
    vent.position.set(0, hoodY + 0.03, -dims.length * 0.3);
    chassisGroup.add(vent);
  }

  const cabinBaseY = bodyY + dims.height * 0.5 + dims.cabinH * 0.42;
  const cabinWidth = dims.width * (carSpec.shape === 'suv' ? 0.88 : 0.76);
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(cabinWidth, dims.cabinH, dims.cabinL),
    glassMat
  );
  cabin.position.set(0, cabinBaseY, dims.cabinZ);
  cabin.castShadow = true;
  chassisGroup.add(cabin);

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(cabinWidth * 0.92, 0.07, dims.cabinL * 0.66),
    carSpec.shape === 'hypercar' || carSpec.shape === 'trackhyper' ? carbonMat : paintMat
  );
  roof.position.set(0, cabinBaseY + dims.cabinH * 0.5, dims.cabinZ + 0.05);
  chassisGroup.add(roof);

  for (const side of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.15), carbonMat);
    mirror.position.set(side * (dims.width * 0.53), bodyY + dims.height * 0.6, -0.35);
    chassisGroup.add(mirror);
  }

  const spoilerGroup = new THREE.Group();
  const rearZ = dims.length / 2 - 0.18;
  const deckY = bodyY + dims.height * 0.5;
  if (spoilerStyle === 'gt') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.96, 0.07, 0.36), carbonMat);
    wing.position.set(0, deckY + 0.34, rearZ);
    wing.castShadow = true;
    spoilerGroup.add(wing);
    for (const sx of [-0.52, 0.52]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.16), carbonMat);
      strut.position.set(sx, deckY + 0.17, rearZ);
      spoilerGroup.add(strut);
    }
  } else if (spoilerStyle === 'active') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.82, 0.06, 0.32), paintMat);
    wing.position.set(0, deckY + 0.22, rearZ);
    spoilerGroup.add(wing);
    for (const sx of [-0.42, 0.42]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.14), chromeMat);
      strut.position.set(sx, deckY + 0.11, rearZ);
      spoilerGroup.add(strut);
    }
  } else if (spoilerStyle === 'ducktail') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.88, 0.12, 0.2), paintMat);
    lip.position.set(0, deckY + 0.07, rearZ);
    lip.rotation.x = -0.35;
    spoilerGroup.add(lip);
  }
  chassisGroup.add(spoilerGroup);

  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width * 0.88, 0.2, 0.16),
    carbonMat
  );
  diffuser.position.set(0, dims.wheelR * 0.8, dims.length / 2 - 0.02);
  chassisGroup.add(diffuser);

  const exhaustGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.16, 12);
  exhaustGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.11, 0.85, 10);
  flameGeo.rotateX(Math.PI / 2);

  const nitroFlames = [];
  for (const exX of [-0.55, -0.36, 0.36, 0.55]) {
    const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
    pipe.position.set(exX, dims.wheelR * 0.82, dims.length / 2 + 0.05);
    chassisGroup.add(pipe);
  }
  for (const fx of [-0.46, 0.46]) {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(fx, dims.wheelR * 0.82, dims.length / 2 + 0.55);
    flame.visible = false;
    chassisGroup.add(flame);
    nitroFlames.push(flame);
  }

  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.1, 0.08), headLightMat);
    hl.position.set(side * (dims.width * 0.34), bodyY + 0.06, -dims.length / 2 - 0.01);
    chassisGroup.add(hl);
  }

  const tailZ = dims.length / 2 + 0.01;
  if (carSpec.taillightStyle === 'strip') {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(dims.width * 0.82, 0.09, 0.07),
      tailLightMat
    );
    strip.position.set(0, bodyY + 0.1, tailZ);
    chassisGroup.add(strip);
  } else if (carSpec.taillightStyle === 'tribar') {
    for (const side of [-1, 1]) {
      for (const offset of [-0.14, 0, 0.14]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.07), tailLightMat);
        bar.position.set(side * (dims.width * 0.34) + offset, bodyY + 0.09, tailZ);
        chassisGroup.add(bar);
      }
    }
  } else {
    for (const side of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.07), tailLightMat);
      tl.position.set(side * (dims.width * 0.34), bodyY + 0.1, tailZ);
      chassisGroup.add(tl);
    }
  }

  let underglowMesh = null;
  if (underglowColor) {
    const glowMat = new THREE.MeshBasicMaterial({
      color: underglowColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    underglowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(dims.width * 1.15, dims.length * 0.98),
      glowMat
    );
    underglowMesh.rotation.x = -Math.PI / 2;
    underglowMesh.position.y = 0.04;
    chassisGroup.add(underglowMesh);

    const underLight = new THREE.PointLight(underglowColor, 3.5, 6);
    underLight.position.set(0, 0.18, 0);
    chassisGroup.add(underLight);
  }

  const frontWheelSteerPivots = [];
  const allWheelSpinMeshes = [];
  const wheelZ = dims.length * 0.31;
  const wheelX = dims.width * 0.49;

  const wheelCoords = [
    { x: -wheelX, y: dims.wheelR, z: -wheelZ, isFront: true },
    { x: wheelX, y: dims.wheelR, z: -wheelZ, isFront: true },
    { x: -wheelX, y: dims.wheelR, z: wheelZ, isFront: false },
    { x: wheelX, y: dims.wheelR, z: wheelZ, isFront: false },
  ];

  for (const w of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(w.x, w.y - bodyPivotY, w.z);

    const spinGroup = buildWheelMesh(dims.wheelR, rimDesign, tireMat, rimMat, spokeAccentMat);
    steerPivot.add(spinGroup);

    bodyGroup.add(steerPivot);
    allWheelSpinMeshes.push(spinGroup);
    if (w.isFront) {
      frontWheelSteerPivots.push(steerPivot);
    }
  }

  return {
    root,
    bodyGroup,
    chassisGroup,
    hood,
    splitter,
    roof,
    spoilerGroup,
    frontWheelSteerPivots,
    allWheelSpinMeshes,
    nitroFlames,
    headLightMat,
    tailLightMat,
    paintMat,
    basePaintHex: paintHex,
    rimMat,
    glassMat,
    underglowMesh,
    wheelRadius: dims.wheelR,
  };
}
