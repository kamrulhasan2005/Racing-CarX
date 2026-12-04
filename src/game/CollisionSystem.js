/**
 * Efficient AABB collision, coin pickup, and near-miss detection system.
 */
export class CollisionSystem {
  constructor() {
    // Player sports car hitbox (slightly inset for fair arcade feel)
    this.playerHalfW = 0.84;
    this.playerHalfL = 1.98;
  }

  check(playerPos, playerSpeedKmh, trafficVehicles, coins, onCoinCollect) {
    let crashedVehicle = null;
    let nearMissCount = 0;

    for (const vehicle of trafficVehicles) {
      const vx = vehicle.mesh.position.x;
      const vz = vehicle.mesh.position.z;
      const vHalfW = vehicle.spec.width * 0.44;
      const vHalfL = vehicle.spec.length * 0.46;

      const dx = Math.abs(playerPos.x - vx);
      const dz = Math.abs(playerPos.z - vz);

      if (dx < this.playerHalfW + vHalfW && dz < this.playerHalfL + vHalfL) {
        crashedVehicle = vehicle;
        break;
      }

      // Near miss: close lateral pass while overtaking at decent speed
      if (
        !vehicle.nearMissAwarded &&
        playerSpeedKmh > 75 &&
        dz < this.playerHalfL + vHalfL + 1.2 &&
        dx < this.playerHalfW + vHalfW + 1.35 &&
        playerPos.z <= vz + 0.5
      ) {
        vehicle.nearMissAwarded = true;
        nearMissCount += 1;
      }
    }

    let coinsPicked = 0;
    for (const coin of coins) {
      const dx = Math.abs(playerPos.x - coin.mesh.position.x);
      const dz = Math.abs(playerPos.z - coin.mesh.position.z);
      if (dx < this.playerHalfW + 0.75 && dz < this.playerHalfL + 0.8) {
        onCoinCollect(coin);
        coinsPicked += 1;
      }
    }

    return {
      crashed: crashedVehicle !== null,
      nearMissCount,
      coinsPicked,
    };
  }
}
