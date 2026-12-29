import { useEffect, useRef } from 'react';
import { GameEngine } from '../game/GameEngine';

export function GameCanvas({
  onStatsUpdate,
  onGameOver,
  onEngineReady,
  initialCoins,
  initialBestDistance,
  graphicsQuality,
  initialCarSpec,
  initialCustomization,
  initialUpgrades,
  initialEnvironmentId,
  initialTimeOfDay,
  initialWeather,
  soundEnabled,
  steeringMode,
}) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const engine = new GameEngine(container, {
      onStatsUpdate,
      onGameOver,
      initialCoins,
      initialBestDistance,
      graphicsQuality,
      initialCarSpec,
      initialCustomization,
      initialUpgrades,
      initialEnvironmentId,
      initialTimeOfDay,
      initialWeather,
      soundEnabled,
      steeringMode,
    });
    if (onEngineReady) {
      onEngineReady(engine);
    }

    return () => {
      if (onEngineReady) {
        onEngineReady(null);
      }
      engine.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={containerRef} className="game-canvas-container" />;
}
