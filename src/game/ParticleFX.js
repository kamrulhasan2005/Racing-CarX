import * as THREE from 'three';

/**
 * Pooled 3D particle system for drift smoke, nitro sparks, damage smoke,
 * and severity-scaled crash collision bursts oriented along the 3D track.
 */
export class ParticleFX {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.poolSize = 96;
    this.smokeTimer = 0;
    this.nitroTimer = 0;
    this.damageSmokeTimer = 0;

    this.geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

    for (let i = 0; i < this.poolSize; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#cbd5e1',
        transparent: true,
        opacity: 0.7,
      });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);

      this.particles.push({
        mesh,
        mat,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        startScale: 1,
        endScale: 2,
      });
    }
  }

  spawnParticle({ x, y, z, vx, vy, vz, color, life, startScale, endScale }) {
    const slot = this.particles.find((p) => !p.active);
    if (!slot) return;

    slot.active = true;
    slot.life = life;
    slot.maxLife = life;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.startScale = startScale;
    slot.endScale = endScale;

    slot.mat.color.set(color);
    slot.mat.opacity = 0.85;
    slot.mesh.position.set(x, y, z);
    slot.mesh.scale.setScalar(startScale);
    slot.mesh.visible = true;
  }

  emitCrashBurst(pos, severity = 'medium') {
    const count = severity === 'heavy' ? 34 : severity === 'light' ? 12 : 22;
    const speedMax = severity === 'heavy' ? 14 : severity === 'light' ? 6 : 10;

    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * speedMax;
      const isSmoke = i % 3 === 0 && severity !== 'light';
      this.spawnParticle({
        x: pos.x + (Math.random() - 0.5) * 1.4,
        y: pos.y + 0.5 + Math.random() * 0.6,
        z: pos.z + (Math.random() - 0.5) * 1.4,
        vx: Math.cos(angle) * speed,
        vy: (isSmoke ? 2.2 : 3.5) + Math.random() * 6,
        vz: Math.sin(angle) * speed,
        color: isSmoke ? (severity === 'heavy' ? '#475569' : '#94a3b8') : i % 2 === 0 ? '#facc15' : '#f97316',
        life: isSmoke ? 0.65 + Math.random() * 0.35 : 0.35 + Math.random() * 0.3,
        startScale: isSmoke ? 1.5 : 0.85,
        endScale: isSmoke ? 4.2 : 0.15,
      });
    }
  }

  emitLandingDust(pos, impactSpeed = 10) {
    const count = Math.min(28, 12 + Math.round(impactSpeed * 0.8));
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.5 + Math.random() * 5.5;
      this.spawnParticle({
        x: pos.x + (Math.random() - 0.5) * 2.1,
        y: pos.y + 0.18,
        z: pos.z + (Math.random() - 0.5) * 2.4,
        vx: Math.cos(angle) * speed,
        vy: 0.7 + Math.random() * 1.6,
        vz: Math.sin(angle) * speed,
        color: i % 3 === 0 ? '#94a3b8' : '#d6d3d1',
        life: 0.45 + Math.random() * 0.25,
        startScale: 1.2,
        endScale: 3.4,
      });
    }
  }

  reset() {
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  update(playerCar, carState, dt) {
    const pos = playerCar.position;
    const fwd = playerCar.forwardDir;
    const right = playerCar.rightDir;
    const up = playerCar.upDir;

    // Tire smoke when braking hard, drifting, or slipping on oil (only when grounded)
    const needsSmoke =
      !carState.isAirborne &&
      ((carState.isBraking && carState.speedKmh > 55) ||
        carState.isDrifting ||
        carState.oilSlip ||
        (Math.abs(carState.steerFactor) > 0.68 && carState.speedKmh > 135));

    if (needsSmoke) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.045;
        for (const side of [-0.85, 0.85]) {
          this.spawnParticle({
            x: pos.x + right.x * side - fwd.x * 1.35 + up.x * 0.22,
            y: pos.y + right.y * side - fwd.y * 1.35 + up.y * 0.22,
            z: pos.z + right.z * side - fwd.z * 1.35 + up.z * 0.22,
            vx: -fwd.x * 2.5 + (Math.random() - 0.5) * 1.1,
            vy: 0.9 + Math.random() * 0.7,
            vz: -fwd.z * 2.5 + (Math.random() - 0.5) * 1.1,
            color: carState.oilSlip ? '#334155' : '#cbd5e1',
            life: 0.42,
            startScale: 0.9,
            endScale: 2.9,
          });
        }
      }
    }

    // Engine bay damage smoke when damageLevel > 45%
    if (carState.damageLevel > 45) {
      this.damageSmokeTimer -= dt;
      if (this.damageSmokeTimer <= 0) {
        this.damageSmokeTimer = carState.damageLevel > 75 ? 0.07 : 0.14;
        this.spawnParticle({
          x: pos.x + fwd.x * 1.1 + up.x * 0.85,
          y: pos.y + fwd.y * 1.1 + up.y * 0.85,
          z: pos.z + fwd.z * 1.1 + up.z * 0.85,
          vx: -fwd.x * 3 + (Math.random() - 0.5) * 1.2,
          vy: 1.6 + Math.random() * 0.9,
          vz: -fwd.z * 3 + (Math.random() - 0.5) * 1.2,
          color: carState.damageLevel > 75 ? '#334155' : '#64748b',
          life: 0.55,
          startScale: 1.0,
          endScale: 3.1,
        });
      }
    }

    // Nitro exhaust sparks oriented behind vehicle along -forwardDir
    if (carState.isNitroActive) {
      this.nitroTimer -= dt;
      if (this.nitroTimer <= 0) {
        this.nitroTimer = 0.035;
        const side = Math.random() > 0.5 ? 0.44 : -0.44;
        this.spawnParticle({
          x: pos.x + right.x * side - fwd.x * 2.25 + up.x * 0.34,
          y: pos.y + right.y * side - fwd.y * 2.25 + up.y * 0.34,
          z: pos.z + right.z * side - fwd.z * 2.25 + up.z * 0.34,
          vx: -fwd.x * (8 + Math.random() * 4) + (Math.random() - 0.5) * 1.6,
          vy: 0.4 + Math.random() * 1.1,
          vz: -fwd.z * (8 + Math.random() * 4) + (Math.random() - 0.5) * 1.6,
          color: Math.random() > 0.3 ? '#38bdf8' : '#22d3ee',
          life: 0.24,
          startScale: 0.72,
          endScale: 0.1,
        });
      }
    }

    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.vy -= 4.2 * dt;

      const t = 1 - p.life / p.maxLife;
      const scale = THREE.MathUtils.lerp(p.startScale, p.endScale, t);
      p.mesh.scale.setScalar(scale);
      p.mat.opacity = (1 - t) * 0.82;
    }
  }

  dispose() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    this.particles = [];
    this.geo.dispose();
  }
}
