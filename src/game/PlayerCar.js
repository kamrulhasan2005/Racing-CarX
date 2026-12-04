import * as THREE from 'three';
import { ROAD_CONFIG } from './RoadManager';

/**
 * Player-controlled 3D sports car with smooth steering, acceleration, braking,
 * nitro boost, suspension body roll/pitch, headlights, brake lights, and exhaust flames.
 */
export class PlayerCar {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.bodyChassisGroup = new THREE.Group();
    this.group.add(this.bodyChassisGroup);

    this.frontWheelSteerPivots = [];
    this.allWheelSpinMeshes = [];
    this.nitroFlames = [];

    // Driving physics parameters
    this.speedKmh = 45; // Start rolling smoothly on the highway
    this.minSpeedKmh = 0;
    this.baseTopSpeedKmh = 235;
    this.nitroTopSpeedKmh = 310;
    this.accelRate = 68; // km/h per sec
    this.nitroAccelRate = 125;
    this.brakeRate = 145;
    this.coastDragRate = 22;

    this.nitro = 100; // 0..100
    this.isNitroActive = false;
    this.isBraking = false;
    this.steerFactor = 0; // -1 (left) to +1 (right)
    this.lateralVelocity = 0;
    this.pitchAngle = 0;
    this.rollAngle = 0;

    this.maxLateralOffset = ROAD_CONFIG.roadWidth / 2 - 1.15;

    this.buildMesh();
    this.reset();
    this.scene.add(this.group);
  }

  buildMesh() {
    this.paintMat = new THREE.MeshStandardMaterial({
      color: '#dc2626',
      metalness: 0.78,
      roughness: 0.18,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
      color: '#0f172a',
      metalness: 0.5,
      roughness: 0.38,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#020617',
      metalness: 0.95,
      roughness: 0.08,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      metalness: 0.9,
      roughness: 0.15,
    });
    const headLightMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
    this.tailLightMat = new THREE.MeshBasicMaterial({ color: '#b91c1c' });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.78 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.85, roughness: 0.2 });
    const flameMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.9,
    });

    // Lower sculpted body
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.48, 4.35), this.paintMat);
    mainBody.position.y = 0.48;
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    this.bodyChassisGroup.add(mainBody);

    // Front splitter
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.1, 0.45), carbonMat);
    splitter.position.set(0, 0.25, -2.06);
    this.bodyChassisGroup.add(splitter);

    // Aerodynamic sloped hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 1.45), this.paintMat);
    hood.position.set(0, 0.72, -1.18);
    hood.rotation.x = 0.09;
    hood.castShadow = true;
    this.bodyChassisGroup.add(hood);

    // Rear deck
    const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 1.05), this.paintMat);
    rearDeck.position.set(0, 0.74, 1.55);
    rearDeck.castShadow = true;
    this.bodyChassisGroup.add(rearDeck);

    // Cabin / cockpit glass
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.44, 1.95), glassMat);
    cabin.position.set(0, 0.93, 0.14);
    cabin.castShadow = true;
    this.bodyChassisGroup.add(cabin);

    // Roof cap
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.07, 1.2), this.paintMat);
    roof.position.set(0, 1.15, 0.18);
    this.bodyChassisGroup.add(roof);

    // Side mirrors
    for (const side of [-1, 1]) {
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.16), carbonMat);
      mirror.position.set(side * 1.02, 0.8, -0.45);
      this.bodyChassisGroup.add(mirror);
    }

    // Rear GT wing & struts
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.07, 0.34), carbonMat);
    wing.position.set(0, 1.06, 1.96);
    wing.castShadow = true;
    this.bodyChassisGroup.add(wing);

    for (const side of [-0.52, 0.52]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.16), carbonMat);
      strut.position.set(side, 0.91, 1.96);
      this.bodyChassisGroup.add(strut);
    }

    // Rear diffuser & twin exhaust pipes
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.22, 0.16), carbonMat);
    diffuser.position.set(0, 0.31, 2.15);
    this.bodyChassisGroup.add(diffuser);

    const exhaustGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.16, 12);
    exhaustGeo.rotateX(Math.PI / 2);
    const flameGeo = new THREE.ConeGeometry(0.11, 0.85, 10);
    flameGeo.rotateX(Math.PI / 2);

    for (const exX of [-0.56, -0.36, 0.36, 0.56]) {
      const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
      pipe.position.set(exX, 0.31, 2.22);
      this.bodyChassisGroup.add(pipe);
    }

    for (const fx of [-0.46, 0.46]) {
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(fx, 0.31, 2.72);
      flame.visible = false;
      this.bodyChassisGroup.add(flame);
      this.nitroFlames.push(flame);
    }

    // Headlights & Taillights
    for (const side of [-0.68, 0.68]) {
      const headLight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.08), headLightMat);
      headLight.position.set(side, 0.53, -2.17);
      this.bodyChassisGroup.add(headLight);

      const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.08), this.tailLightMat);
      tailLight.position.set(side, 0.58, 2.17);
      this.bodyChassisGroup.add(tailLight);
    }

    // Front headlight beam SpotLight (subtle illumination on road ahead)
    const beam = new THREE.SpotLight('#fef9c3', 1.6, 28, Math.PI / 5, 0.45, 1.5);
    beam.position.set(0, 0.65, -2.1);
    const beamTarget = new THREE.Object3D();
    beamTarget.position.set(0, 0.1, -18);
    this.bodyChassisGroup.add(beamTarget);
    beam.target = beamTarget;
    this.bodyChassisGroup.add(beam);

    // Wheels (front wheels have steer pivots)
    const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.29, 12);
    rimGeo.rotateZ(Math.PI / 2);

    const wheelCoords = [
      { x: -0.96, y: 0.36, z: -1.32, isFront: true },
      { x: 0.96, y: 0.36, z: -1.32, isFront: true },
      { x: -0.96, y: 0.36, z: 1.32, isFront: false },
      { x: 0.96, y: 0.36, z: 1.32, isFront: false },
    ];

    for (const w of wheelCoords) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(w.x, w.y, w.z);

      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      spinGroup.add(tire, rim);
      steerPivot.add(spinGroup);

      this.group.add(steerPivot);
      this.allWheelSpinMeshes.push(spinGroup);
      if (w.isFront) {
        this.frontWheelSteerPivots.push(steerPivot);
      }
    }
  }

  reset() {
    this.group.position.set(1.8, 0, 0);
    this.speedKmh = 45;
    this.nitro = 100;
    this.isNitroActive = false;
    this.isBraking = false;
    this.steerFactor = 0;
    this.lateralVelocity = 0;
    this.pitchAngle = 0;
    this.rollAngle = 0;
  }

  update(input, dt) {
    // Nitro activation & regeneration
    const canUseNitro = input.nitro && this.nitro > 1 && this.speedKmh > 15 && !input.brake;
    this.isNitroActive = canUseNitro;
    if (this.isNitroActive) {
      this.nitro = Math.max(0, this.nitro - 26 * dt);
    } else {
      this.nitro = Math.min(100, this.nitro + 8.5 * dt);
    }

    // Longitudinal acceleration / braking / coasting
    this.isBraking = input.brake && this.speedKmh > 0.5;
    const topSpeed = this.isNitroActive ? this.nitroTopSpeedKmh : this.baseTopSpeedKmh;

    let targetPitch = 0;
    if (input.brake) {
      this.speedKmh = Math.max(this.minSpeedKmh, this.speedKmh - this.brakeRate * dt);
      targetPitch = -0.025; // Nose dips forward under braking
    } else if (this.isNitroActive) {
      this.speedKmh = Math.min(topSpeed, this.speedKmh + this.nitroAccelRate * dt);
      targetPitch = 0.032; // Nose lifts under nitro launch
    } else if (input.accelerate) {
      if (this.speedKmh > topSpeed) {
        this.speedKmh = Math.max(topSpeed, this.speedKmh - this.coastDragRate * 1.5 * dt);
      } else {
        this.speedKmh = Math.min(topSpeed, this.speedKmh + this.accelRate * dt);
      }
      targetPitch = 0.016;
    } else {
      this.speedKmh = Math.max(this.minSpeedKmh, this.speedKmh - this.coastDragRate * dt);
    }

    // Lateral steering (responsiveness scales smoothly with speed)
    let rawSteer = 0;
    if (input.left) rawSteer -= 1;
    if (input.right) rawSteer += 1;

    const steerLerp = 1 - Math.exp(-12 * dt);
    this.steerFactor = THREE.MathUtils.lerp(this.steerFactor, rawSteer, steerLerp);

    const speedRatio = Math.min(this.speedKmh / 140, 1);
    const minSteerAuthority = this.speedKmh > 2 ? 0.35 : 0;
    const lateralSpeed = (minSteerAuthority + speedRatio * 0.85) * 11.5;

    this.lateralVelocity = this.steerFactor * lateralSpeed;
    this.group.position.x += this.lateralVelocity * dt;

    // Clamp cleanly inside guardrails
    if (this.group.position.x < -this.maxLateralOffset) {
      this.group.position.x = -this.maxLateralOffset;
      this.steerFactor = Math.max(0, this.steerFactor);
    } else if (this.group.position.x > this.maxLateralOffset) {
      this.group.position.x = this.maxLateralOffset;
      this.steerFactor = Math.min(0, this.steerFactor);
    }

    // Forward travel along -Z
    const speedMs = this.speedKmh / 3.6;
    const forwardStep = speedMs * dt;
    this.group.position.z -= forwardStep;

    // Suspension roll & pitch + subtle yaw visual feedback
    const targetRoll = -this.steerFactor * 0.055 * (0.3 + speedRatio * 0.7);
    this.rollAngle = THREE.MathUtils.lerp(this.rollAngle, targetRoll, 1 - Math.exp(-10 * dt));
    this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, targetPitch, 1 - Math.exp(-10 * dt));

    this.bodyChassisGroup.rotation.z = this.rollAngle;
    this.bodyChassisGroup.rotation.x = this.pitchAngle;
    this.group.rotation.y = -this.steerFactor * 0.08 * (0.2 + speedRatio * 0.8);

    // Front wheel steer angle + all wheels rolling rotation
    const wheelSteerRad = -this.steerFactor * 0.32;
    for (const pivot of this.frontWheelSteerPivots) {
      pivot.rotation.y = wheelSteerRad;
    }

    const wheelRadius = 0.36;
    const wheelSpinDelta = forwardStep / wheelRadius;
    for (const spinMesh of this.allWheelSpinMeshes) {
      spinMesh.rotation.x -= wheelSpinDelta;
    }

    // Brake light glow & Nitro flame flicker
    this.tailLightMat.color.setHex(this.isBraking ? 0xff2222 : 0x991b1b);

    for (const flame of this.nitroFlames) {
      flame.visible = this.isNitroActive;
      if (this.isNitroActive) {
        const flicker = 0.85 + Math.random() * 0.55;
        flame.scale.set(1, 1, flicker);
      }
    }

    return {
      distanceDelta: forwardStep,
      speedKmh: this.speedKmh,
      nitro: this.nitro,
      isNitroActive: this.isNitroActive,
      isBraking: this.isBraking,
      steerFactor: this.steerFactor,
    };
  }

  get position() {
    return this.group.position;
  }

  dispose() {
    this.scene.remove(this.group);
  }
}
