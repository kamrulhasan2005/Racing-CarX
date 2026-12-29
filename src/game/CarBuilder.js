import * as THREE from 'three';
import { getCarPBRTextures } from './pbrTextures';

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

/**
 * Creates a sculpted extruded side-profile body centered in X,
 * with aerodynamic sloped nose, wheel-arch cutouts, and tapered rear tail.
 */
function createSculptedChassisGeo(dims, shapeType) {
  const halfL = dims.length * 0.5;
  const wheelZ = dims.length * 0.31;
  const archR = dims.wheelR + 0.085;
  const baseBottom = dims.wheelR * 0.58;
  const noseY = dims.wheelR + dims.height * (shapeType === 'wedge' || shapeType === 'trackhyper' ? 0.44 : 0.62);
  const beltY = dims.wheelR + dims.height * 0.94;
  const tailY = dims.wheelR + dims.height * (shapeType === 'suv' ? 0.98 : 1.02);

  // Side silhouette in (x = +Z rear.. -Z front, y = height) then rotated cleanly onto vehicle axes
  const shape = new THREE.Shape();
  shape.moveTo(-halfL + 0.08, baseBottom + 0.06);
  // Front bumper chin -> nose
  shape.lineTo(-halfL, baseBottom + 0.18);
  shape.quadraticCurveTo(-halfL + 0.06, noseY + 0.04, -halfL + 0.65, beltY - 0.08);
  // Hood shoulder line -> rear deck
  shape.lineTo(-0.35, beltY);
  shape.quadraticCurveTo(0.45, beltY + 0.05, halfL - 0.25, tailY);
  // Rear fascia & diffuser undercut
  shape.lineTo(halfL, tailY - 0.12);
  shape.lineTo(halfL - 0.06, baseBottom + 0.18);
  shape.lineTo(halfL - 0.28, baseBottom);

  // Rear wheel arch cutout
  shape.lineTo(wheelZ + archR, baseBottom);
  shape.absarc(wheelZ, dims.wheelR * 0.95, archR, 0, Math.PI, false);

  // Side rocker sill between wheels
  shape.lineTo(-wheelZ + archR, baseBottom);
  shape.absarc(-wheelZ, dims.wheelR * 0.95, archR, 0, Math.PI, false);

  shape.lineTo(-halfL + 0.08, baseBottom + 0.06);

  const extrudeW = dims.width - 0.16;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeW,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.04,
    bevelSegments: 1,
    curveSegments: 8,
  });
  // rotateY(-PI/2) maps silhouette -X (front) -> -Z, +X (rear) -> +Z, extrude +Z -> -X
  geo.rotateY(-Math.PI / 2);
  geo.translate(extrudeW * 0.5, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a sleek aerodynamic greenhouse canopy with sloped windshield and fastback rear glass.
 */
function createSculptedCabinGeo(dims, shapeType) {
  const beltY = dims.wheelR + dims.height * 0.84;
  const topY = beltY + dims.cabinH + 0.05;
  const fZ = dims.cabinZ - dims.cabinL * 0.5;
  const rZ = dims.cabinZ + dims.cabinL * 0.5;
  const roofStart = fZ + dims.cabinL * (shapeType === 'suv' ? 0.28 : 0.42);
  const roofEnd = rZ - dims.cabinL * (shapeType === 'suv' ? 0.16 : 0.34);

  const shape = new THREE.Shape();
  shape.moveTo(fZ, beltY);
  shape.quadraticCurveTo((fZ + roofStart) * 0.5, topY - 0.03, roofStart, topY);
  shape.lineTo(roofEnd, topY);
  shape.quadraticCurveTo((roofEnd + rZ) * 0.52, topY - 0.04, rZ, beltY + 0.02);
  shape.closePath();

  const cabinW = dims.width * (shapeType === 'suv' ? 0.78 : 0.66);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: cabinW,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.032,
    bevelSegments: 1,
    curveSegments: 6,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(cabinW * 0.5, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function buildWheelMesh(wheelR, rimDesign, tireMat, rimMat, accentMat, rotorMat) {
  const spinGroup = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.3, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  spinGroup.add(tire);

  // Inner tire sidewall chamfer rings
  const sideGeo = new THREE.TorusGeometry(wheelR * 0.82, wheelR * 0.11, 8, 20);
  sideGeo.rotateY(Math.PI / 2);
  for (const sx of [-0.11, 0.11]) {
    const wall = new THREE.Mesh(sideGeo, tireMat);
    wall.position.x = sx;
    spinGroup.add(wall);
  }

  // Dark inner barrel backing so bright machined spokes stand out sharply & spin clearly!
  const barrelGeo = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, 0.27, 18);
  barrelGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(barrelGeo, accentMat));

  // Cross-drilled metallic brake rotor inside wheel barrel
  const rotorGeo = new THREE.CylinderGeometry(wheelR * 0.48, wheelR * 0.48, 0.14, 16);
  rotorGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(rotorGeo, rotorMat));

  // Outer metallic rim lip ring
  const lipGeo = new THREE.TorusGeometry(wheelR * 0.64, wheelR * 0.055, 8, 20);
  lipGeo.rotateY(Math.PI / 2);
  for (const sx of [-0.145, 0.145]) {
    const lip = new THREE.Mesh(lipGeo, rimMat);
    lip.position.x = sx;
    spinGroup.add(lip);
  }

  // High-contrast bright alloy spokes (clearly visible spinning at all speeds!)
  const rimRadius = wheelR * 0.64;
  const spokeCount = rimDesign === 'mesh' ? 6 : rimDesign === 'deepdish' ? 3 : 5;
  const spokeThick = rimDesign === 'deepdish' ? 0.075 : 0.05;
  const spokeGeo = new THREE.BoxGeometry(0.32, rimRadius * 1.82, spokeThick);
  for (let i = 0; i < spokeCount; i += 1) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / spokeCount;
    spinGroup.add(spoke);
  }

  // Center lock lug nut + red rotation marker on one spoke tip so wheel spin is unmistakable
  const hubGeo = new THREE.CylinderGeometry(rimRadius * 0.22, rimRadius * 0.26, 0.34, 12);
  hubGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(hubGeo, accentMat));

  const markerMat = new THREE.MeshBasicMaterial({ color: '#ef4444' });
  const marker = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.06), markerMat);
  marker.position.set(0, wheelR * 0.56, 0);
  spinGroup.add(marker);

  return spinGroup;
}

/**
 * Builds a sculpted 3D vehicle assembly for any car in CAR_CATALOG with full customization support.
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
  const bodyPivotY = dims.wheelR + 0.38;
  const bodyGroup = new THREE.Group();
  bodyGroup.position.y = bodyPivotY;
  root.add(bodyGroup);

  const chassisGroup = new THREE.Group();
  chassisGroup.position.y = -bodyPivotY;
  bodyGroup.add(chassisGroup);

  const pbr = getCarPBRTextures();
  // Pure crisp solid automotive lacquer without glaring white clearcoat streaks
  const paintMat = new THREE.MeshStandardMaterial({
    color: paintHex,
    metalness: 0.22,
    roughness: 0.44,
    envMapIntensity: 0.22,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: '#252b36',
    map: pbr.carbonMap,
    normalMap: pbr.carbonNormalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    metalness: 0.18,
    roughness: 0.62,
    envMapIntensity: 0.22,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: windowTint > 0.94 ? '#05080f' : windowTint > 0.8 ? '#0a101d' : '#1e293b',
    metalness: 0.3,
    roughness: 0.18,
    envMapIntensity: 0.35,
    transparent: windowTint < 0.95,
    opacity: windowTint,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    normalMap: pbr.metalNormalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughnessMap: pbr.metalRoughnessMap,
    metalness: 0.92,
    roughness: 0.95,
    envMapIntensity: 1.5,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimHex,
    normalMap: pbr.metalNormalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: pbr.metalRoughnessMap,
    metalness: 0.88,
    roughness: 0.95,
    envMapIntensity: 1.45,
  });
  const spokeAccentMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    metalness: 0.6,
    roughness: 0.35,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: '#94a3b8',
    normalMap: pbr.metalNormalMap,
    roughnessMap: pbr.metalRoughnessMap,
    metalness: 0.82,
    roughness: 0.95,
  });
  const caliperMat = new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.4, roughness: 0.32 });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#18181b',
    normalMap: pbr.tireNormalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: pbr.tireRoughnessMap,
    roughness: 0.98,
  });
  const headLightMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.2, 2.05, 1.45),
    toneMapped: false,
  });
  const tailLightMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.05, 0.12, 0.12),
    toneMapped: false,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.35, 1.75, 3.2),
    toneMapped: false,
    transparent: true,
    opacity: 0.92,
  });

  const bodyY = dims.wheelR + dims.height * 0.34;
  const wheelZ = dims.length * 0.31;
  const wheelX = dims.width * 0.505;

  // Sculpted extruded aerodynamic chassis with arched wheel wells
  const mainBody = new THREE.Mesh(
    createSculptedChassisGeo(dims, carSpec.shape),
    paintMat
  );
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  chassisGroup.add(mainBody);

  // Wheel arch fender flares & sculpted side rocker skirts
  const archFlareGeo = new THREE.TorusGeometry(dims.wheelR + 0.08, 0.045, 8, 16, Math.PI);
  archFlareGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const wz of [-wheelZ, wheelZ]) {
      const flare = new THREE.Mesh(archFlareGeo, carbonMat);
      flare.position.set(side * (dims.width * 0.48), dims.wheelR * 0.96, wz);
      chassisGroup.add(flare);
    }
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.1, dims.length * 0.42),
      carbonMat
    );
    skirt.position.set(side * (dims.width * 0.49), dims.wheelR * 0.62, 0);
    chassisGroup.add(skirt);

    // Hard-surface side character crease blade & front fender extractor vent
    const crease = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.045, dims.length * 0.38),
      carbonMat
    );
    crease.position.set(side * (dims.width * 0.5), bodyY + 0.02, -0.05);
    chassisGroup.add(crease);

    const fenderVent = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.2, 0.18),
      carbonMat
    );
    fenderVent.position.set(side * (dims.width * 0.49), bodyY + 0.04, -wheelZ + dims.wheelR + 0.22);
    fenderVent.rotation.y = side * -0.18;
    chassisGroup.add(fenderVent);

    // Front corner aero canard (dive plane)
    const canard = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.035, 0.26),
      carbonMat
    );
    canard.position.set(side * (dims.width * 0.51), dims.wheelR * 0.86, -dims.length / 2 + 0.28);
    canard.rotation.z = side * 0.18;
    canard.rotation.x = 0.22;
    chassisGroup.add(canard);

    // Sculpted side air intake pods behind doors on mid-engine supercars
    if (carSpec.shape === 'supercar' || carSpec.shape === 'hypercar' || carSpec.shape === 'trackhyper' || carSpec.shape === 'wedge') {
      const intake = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.24, 0.68),
        carbonMat
      );
      intake.position.set(side * (dims.width * 0.47), bodyY + 0.08, 0.35);
      chassisGroup.add(intake);
    }
  }

  // Front aerodynamic carbon chin splitter + twin metallic tie-rods + intake grille mesh
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width + 0.06, 0.075, 0.42),
    carbonMat
  );
  splitter.position.set(0, dims.wheelR * 0.62, -dims.length / 2 + 0.1);
  chassisGroup.add(splitter);

  const rodGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.24, 6);
  for (const rx of [-0.42, 0.42]) {
    const rod = new THREE.Mesh(rodGeo, chromeMat);
    rod.position.set(rx, dims.wheelR * 0.74, -dims.length / 2 - 0.02);
    rod.rotation.x = -0.25;
    chassisGroup.add(rod);
  }

  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width * 0.56, 0.16, 0.12),
    carbonMat
  );
  grille.position.set(0, dims.wheelR * 0.88, -dims.length / 2 + 0.02);
  chassisGroup.add(grille);

  // Sculpted contoured hood mesh (also animates on heavy engine damage!)
  const hoodY = bodyY + dims.height * 0.44;
  const hood = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width * 0.72, 0.09, dims.length * 0.3),
    paintMat
  );
  hood.position.set(0, hoodY, -dims.length * 0.27);
  hood.rotation.x = carSpec.shape === 'wedge' || carSpec.shape === 'trackhyper' ? 0.16 : 0.1;
  hood.userData.baseY = hoodY;
  hood.userData.baseRotX = hood.rotation.x;
  hood.castShadow = true;
  chassisGroup.add(hood);

  // Sport twin racing stripe livery down hood & roof for richer color design
  const paintColObj = new THREE.Color(paintHex);
  const paintLuma = paintColObj.r * 0.299 + paintColObj.g * 0.587 + paintColObj.b * 0.114;
  const stripeMat = new THREE.MeshStandardMaterial({
    color: paintLuma > 0.58 ? '#18181b' : '#f8fafc',
    metalness: 0.18,
    roughness: 0.38,
    envMapIntensity: 0.25,
  });
  for (const sx of [-0.15, 0.15]) {
    const hStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.015, dims.length * 0.295),
      stripeMat
    );
    hStripe.position.set(sx, 0.052, 0);
    hood.add(hStripe);
  }

  if (carSpec.shape === 'muscle') {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.72), carbonMat);
    scoop.position.set(0, hoodY + 0.08, -dims.length * 0.24);
    chassisGroup.add(scoop);
  } else if (carSpec.shape === 'supercar' || carSpec.shape === 'trackhyper' || carSpec.shape === 'hypercar' || carSpec.shape === 'wedge') {
    // Hard-surface recessed hood heat-extractor louver slats
    for (let li = 0; li < 3; li += 1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.032, 0.1), carbonMat);
      slat.position.set(0, hoodY + 0.045 - li * 0.012, -dims.length * 0.31 + li * 0.14);
      slat.rotation.x = 0.28;
      chassisGroup.add(slat);
    }
  }

  // Sculpted aerodynamic fastback glasshouse canopy + roof skin
  const cabin = new THREE.Mesh(
    createSculptedCabinGeo(dims, carSpec.shape),
    glassMat
  );
  cabin.castShadow = true;
  chassisGroup.add(cabin);

  const beltY = dims.wheelR + dims.height * 0.84;
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width * (carSpec.shape === 'suv' ? 0.72 : 0.58), 0.06, dims.cabinL * 0.42),
    carSpec.shape === 'hypercar' || carSpec.shape === 'trackhyper' ? carbonMat : paintMat
  );
  roof.position.set(0, beltY + dims.cabinH + 0.075, dims.cabinZ + 0.04);
  chassisGroup.add(roof);
  for (const sx of [-0.15, 0.15]) {
    const rStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.012, dims.cabinL * 0.415),
      stripeMat
    );
    rStripe.position.set(sx, 0.036, 0);
    roof.add(rStripe);
  }

  // Hard-surface roof shark-fin antenna + rear engine bay deck louvers
  const sharkFin = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.22), carbonMat);
  sharkFin.position.set(0, beltY + dims.cabinH + 0.15, dims.cabinZ + 0.28);
  sharkFin.rotation.x = -0.35;
  chassisGroup.add(sharkFin);

  if (carSpec.shape === 'supercar' || carSpec.shape === 'hypercar' || carSpec.shape === 'trackhyper' || carSpec.shape === 'wedge') {
    for (let ei = 0; ei < 4; ei += 1) {
      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(dims.width * 0.46 - ei * 0.05, 0.032, 0.1),
        carbonMat
      );
      louver.position.set(0, beltY + 0.075, dims.cabinZ + dims.cabinL * 0.48 + ei * 0.17);
      louver.rotation.x = -0.18;
      chassisGroup.add(louver);
    }
  }

  // Aerodynamic side mirrors on stems
  for (const side of [-1, 1]) {
    const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.05), carbonMat);
    mirrorStem.position.set(side * (dims.width * 0.46), beltY + 0.05, dims.cabinZ - dims.cabinL * 0.36);
    chassisGroup.add(mirrorStem);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.14), carbonMat);
    mirror.position.set(side * (dims.width * 0.53), beltY + 0.08, dims.cabinZ - dims.cabinL * 0.35);
    chassisGroup.add(mirror);
  }

  // Multi-part Aero Wing Spoiler with side endplates
  const spoilerGroup = new THREE.Group();
  const rearZ = dims.length / 2 - 0.18;
  const deckY = dims.wheelR + dims.height * 0.98;
  if (spoilerStyle === 'gt') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.96, 0.065, 0.36), carbonMat);
    wing.position.set(0, deckY + 0.34, rearZ);
    wing.rotation.x = 0.08;
    wing.castShadow = true;
    spoilerGroup.add(wing);

    for (const side of [-1, 1]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.22, 0.44), paintMat);
      endplate.position.set(side * (dims.width * 0.48), deckY + 0.33, rearZ);
      spoilerGroup.add(endplate);
    }
    for (const sx of [-0.46, 0.46]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.32, 0.18), carbonMat);
      strut.position.set(sx, deckY + 0.17, rearZ - 0.04);
      strut.rotation.x = 0.22;
      spoilerGroup.add(strut);
    }
  } else if (spoilerStyle === 'active') {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.84, 0.055, 0.3), paintMat);
    wing.position.set(0, deckY + 0.22, rearZ);
    wing.rotation.x = 0.08;
    spoilerGroup.add(wing);
    for (const sx of [-0.4, 0.4]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.2, 0.14), chromeMat);
      strut.position.set(sx, deckY + 0.11, rearZ);
      spoilerGroup.add(strut);
    }
  } else if (spoilerStyle === 'ducktail') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.86, 0.12, 0.22), paintMat);
    lip.position.set(0, deckY + 0.07, rearZ);
    lip.rotation.x = -0.38;
    spoilerGroup.add(lip);
  }
  chassisGroup.add(spoilerGroup);

  // Rear Diffuser + 4 Vertical Aero Strakes + Quad Chrome Exhausts
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(dims.width * 0.86, 0.18, 0.18),
    carbonMat
  );
  diffuser.position.set(0, dims.wheelR * 0.78, dims.length / 2 - 0.03);
  chassisGroup.add(diffuser);
  for (const fx of [-0.3, -0.1, 0.1, 0.3]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.2), carbonMat);
    fin.position.set(fx, dims.wheelR * 0.76, dims.length / 2 + 0.02);
    chassisGroup.add(fin);
  }
  // Central F1 vertical LED rain light inside rear diffuser
  const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.06), tailLightMat);
  rainLight.position.set(0, dims.wheelR * 0.78, dims.length / 2 + 0.05);
  chassisGroup.add(rainLight);

  const exhaustGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.18, 12);
  exhaustGeo.rotateX(Math.PI / 2);
  const flameGeo = new THREE.ConeGeometry(0.11, 0.85, 10);
  flameGeo.rotateX(Math.PI / 2);

  const nitroFlames = [];
  for (const exX of [-0.54, -0.37, 0.37, 0.54]) {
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

  // Headlight bezels + glowing LED DRLs
  for (const side of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.1), carbonMat);
    bezel.position.set(side * (dims.width * 0.33), bodyY + 0.06, -dims.length / 2 + 0.02);
    chassisGroup.add(bezel);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.09), headLightMat);
    hl.position.set(side * (dims.width * 0.33), bodyY + 0.06, -dims.length / 2 + 0.01);
    chassisGroup.add(hl);
  }

  // Rear Taillights
  const tailZ = dims.length / 2 + 0.01;
  if (carSpec.taillightStyle === 'strip') {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(dims.width * 0.8, 0.085, 0.08),
      tailLightMat
    );
    strip.position.set(0, bodyY + 0.12, tailZ);
    chassisGroup.add(strip);
  } else if (carSpec.taillightStyle === 'tribar') {
    for (const side of [-1, 1]) {
      for (const offset of [-0.14, 0, 0.14]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.15, 0.08), tailLightMat);
        bar.position.set(side * (dims.width * 0.33) + offset, bodyY + 0.11, tailZ);
        chassisGroup.add(bar);
      }
    }
  } else {
    for (const side of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.08), tailLightMat);
      tl.position.set(side * (dims.width * 0.33), bodyY + 0.12, tailZ);
      chassisGroup.add(tl);
    }
  }

  let underglowMesh = null;
  if (underglowColor) {
    const hdrGlow = new THREE.Color(underglowColor).multiplyScalar(1.85);
    const glowMat = new THREE.MeshBasicMaterial({
      color: hdrGlow,
      toneMapped: false,
      transparent: true,
      opacity: 0.72,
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

  const wheelCoords = [
    { x: -wheelX, y: dims.wheelR, z: -wheelZ, isFront: true },
    { x: wheelX, y: dims.wheelR, z: -wheelZ, isFront: true },
    { x: -wheelX, y: dims.wheelR, z: wheelZ, isFront: false },
    { x: wheelX, y: dims.wheelR, z: wheelZ, isFront: false },
  ];

  const caliperGeo = new THREE.BoxGeometry(0.11, 0.18, 0.13);
  for (const w of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(w.x, w.y - bodyPivotY, w.z);

    // Non-spinning brake caliper visible behind alloy spokes
    const caliper = new THREE.Mesh(caliperGeo, caliperMat);
    caliper.position.set(w.x < 0 ? 0.04 : -0.04, 0.02, 0.11);
    steerPivot.add(caliper);

    const spinGroup = buildWheelMesh(dims.wheelR, rimDesign, tireMat, rimMat, spokeAccentMat, rotorMat);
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
    flameMeshes: nitroFlames,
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
