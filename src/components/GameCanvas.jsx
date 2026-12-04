import { useEffect, useRef } from 'react';
import { GameEngine } from '../game/GameEngine';

export function GameCanvas({ onStatsUpdate }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const engine = new GameEngine(container, onStatsUpdate);
    return () => {
      engine.dispose();
    };
  }, [onStatsUpdate]);

  return <div ref={containerRef} className="game-canvas-container" />;
}
