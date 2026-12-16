/**
 * Multi-level 3D spline & height-aware collision, impact severity,
 * obstacle/container/oil hazard, coin pickup, and near-miss detection.
 */
export class CollisionSystem {
  constructor() {
    this.playerHalfW = 0.86;
    this.playerHalfL = 2.0;
  }

  check({
    playerSegmentId = 'main',
    playerWorldPos = null,
    playerS,
    playerLat,
    playerAirY = 0,
    playerSpeedKmh,
    trackSystem,
    trafficVehicles = [],
    obstacles = [],
    coins = [],
    onCoinCollect,
  }) {
    let trafficHit = null;
    const obstacleHits = [];
    let oilHit = false;
    let nearMissCount = 0;
    let coinsPicked = 0;

    // 1. Traffic Vehicles (always on 'main'; strictly check vertical height separation!)
    for (const vehicle of trafficVehicles) {
      if (playerWorldPos && Math.abs(playerWorldPos.y - vehicle.mesh.position.y) > vehicle.spec.height + 0.8) {
        continue;
      }
      if (playerSegmentId !== 'main') continue;

      const ds = trackSystem.signedDeltaS(playerS, vehicle.trackS, 'main');
      const dl = playerLat - vehicle.lateralOffset;
      const absDs = Math.abs(ds);
      const absDl = Math.abs(dl);
      const sumW = this.playerHalfW + vehicle.spec.width * 0.44;
      const sumL = this.playerHalfL + vehicle.spec.length * 0.46;

      if (absDl < sumW && absDs < sumL && playerAirY < vehicle.spec.height - 0.15) {
        if (vehicle.hitCooldown <= 0) {
          vehicle.hitCooldown = 0.55;
          const relSpeed = Math.max(0, playerSpeedKmh - vehicle.speedKmh);
          const isSideScrape = absDl > sumW * 0.68 && absDs < sumL * 0.85;
          const isHeavyMass = vehicle.type === 'bus' || vehicle.type === 'truck';

          let severity = 'medium';
          if (isSideScrape && relSpeed < 70 && !isHeavyMass) {
            severity = 'light';
          } else if (relSpeed > 105 || (isHeavyMass && relSpeed > 60) || (!isSideScrape && relSpeed > 75)) {
            severity = 'heavy';
          }

          trafficHit = {
            vehicle,
            severity,
            relSpeed,
            isSideScrape,
            pushDir: dl >= 0 ? 1 : -1,
          };
        }
        break;
      }

      if (
        !vehicle.nearMissAwarded &&
        playerSpeedKmh > 75 &&
        playerAirY < 1.5 &&
        absDs < sumL + 1.2 &&
        absDl < sumW + 1.35 &&
        ds >= -0.6
      ) {
        vehicle.nearMissAwarded = true;
        nearMissCount += 1;
      }
    }

    // 2. Static & Knockable Obstacles (segmentId + true 3D height check!)
    for (const obs of obstacles) {
      if (obs.knocked || obs.hitCooldown > 0) continue;
      if (obs.segmentId !== playerSegmentId) continue;
      if (playerWorldPos && Math.abs(playerWorldPos.y - obs.mesh.position.y) > 2.4) continue;

      const ds = trackSystem.signedDeltaS(playerS, obs.s, obs.segmentId);
      const dl = playerLat - obs.lateralOffset;
      const absDs = Math.abs(ds);
      const absDl = Math.abs(dl);
      const sumW = this.playerHalfW + obs.halfW;
      const sumL = this.playerHalfL + obs.halfL;
      const maxHitAir = obs.type === 'container' ? 2.4 : 1.2;

      if (absDl < sumW && absDs < sumL && playerAirY < maxHitAir) {
        obs.hitCooldown = 0.7;
        if (obs.type === 'oil') {
          oilHit = true;
        } else {
          const isGlancing = absDl > sumW * 0.72;
          let severity = 'light';
          if (obs.type === 'cone') {
            severity = 'light';
          } else if (obs.type === 'crate') {
            severity = playerSpeedKmh > 195 && !isGlancing ? 'medium' : 'light';
          } else if (obs.type === 'construction') {
            severity = playerSpeedKmh > 175 && !isGlancing ? 'heavy' : 'medium';
          } else if (obs.type === 'roadblock' || obs.type === 'container') {
            severity = playerSpeedKmh > 145 && !isGlancing ? 'heavy' : 'medium';
          }

          obstacleHits.push({
            obstacle: obs,
            severity,
            pushDir: dl >= 0 ? 1 : -1,
          });
        }
      }
    }

    // 3. Gold Coins
    for (const coin of coins) {
      if (playerSegmentId !== (coin.segmentId || 'main')) continue;
      const ds = Math.abs(trackSystem.signedDeltaS(playerS, coin.trackS, playerSegmentId));
      const dl = Math.abs(playerLat - coin.lateralOffset);
      const dy = Math.abs(playerAirY - (coin.airY || 0));
      if (dl < this.playerHalfW + 0.8 && ds < this.playerHalfL + 0.85 && dy < 1.65) {
        onCoinCollect(coin);
        coinsPicked += 1;
      }
    }

    return {
      trafficHit,
      obstacleHits,
      oilHit,
      nearMissCount,
      coinsPicked,
    };
  }
}
