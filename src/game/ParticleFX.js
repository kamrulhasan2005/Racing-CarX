import * as THREE from 'three';

/**
 * Pooled 3D particle system for tire smoke, nitro sparks, and crash collision bursts.
 */
export class ParticleFX {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.poolSize = 64;
    this.smokeTimer = 0;
    this.nitroTimer = 0;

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

  emitCrashBurst(pos) {
    for (let i = 0; i < 24; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 10;
      this.spawnParticle({
        x: pos.x + (Math.random() - 0.5) * 1.4,
        y: 0.6 + Math.random() * 0.6,
        z: pos.z + (Math.random() - 0.5) * 1.8,
        vx: Math.cos(angle) * speed,
        vy: 3 + Math.random() * 7,
        vz: Math.sin(angle) * speed,
        color: i % 2 === 0 ? '#facc15' : '#f97316',
        life: 0.45 + Math.random() * 0.35,
        startScale: 0.8,
        endScale: 0.15,
      });
    }
  }

  reset() {
    for (const p of this.particles) {
      p.active = false;
      p.mesh.visible = false;
    }
  }

  update(playerPos, carState, dt) {
    // Tire smoke when braking hard or sharp high-speed steering
    const needsSmoke =
      (carState.isBraking && carState.speedKmh > 55) ||
      (Math.abs(carState.steerFactor) > 0.65 && carState.speedKmh > 130);

    if (needsSmoke) {
      this.smokeTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.045;
        for (const side of [-0.9, 0.9]) {
          this.spawnParticle({
            x: playerPos.x + side,
            y: 0.22,
            z: playerPos.z + 1.4,
            vx: (Math.random() - 0.5) * 1.2,
            vy: 0.8 + Math.random() * 0.8,
            vz: 2.5,
            color: '#cbd5e1',
            life: 0.42,
            startScale: 0.9,
            endScale: 2.8,
          });
        }
      }
    }

    // Nitro exhaust sparks
    if (carState.isNitroActive) {
      this.nitroTimer -= dt;
      if (this.nitroTimer <= 0) {
        this.nitroTimer = 0.035;
        this.spawnParticle({
          x: playerPos.x + (Math.random() > 0.5 ? 0.45 : -0.45),
          y: 0.34,
          z: playerPos.z + 2.35,
          vx: (Math.random() - 0.5) * 1.8,
          vy: 0.4 + Math.random() * 1.1,
          vz: 8 + Math.random() * 4,
          color: Math.random() > 0.35 ? '#38bdf8' : '#facc15',
          life: 0.24,
          startScale: 0.7,
          endScale: 0.1,
        });
      }
    }

    // Step active particles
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
      p.vy -= 4.5 * dt;
      if (p.mesh.position.y < 0.1) p.mesh.position.y = 0.1;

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
