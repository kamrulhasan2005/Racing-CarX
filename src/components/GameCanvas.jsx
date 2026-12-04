import { useEffect, useRef } from 'react';
import { GameEngine } from '../game/GameEngine';

export function GameCanvas({ onStatsUpdate, onEngineReady }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const engine = new GameEngine(container, onStatsUpdate);
    if (onEngineReady) {
      onEngineReady(engine);
    }

    return () => {
      if (onEngineReady) {
        onEngineReady(null);
      }
      engine.dispose();
    };
  }, [onStatsUpdate, onEngineReady]);

  return <div ref={containerRef} className="game-canvas-container" />;
}
