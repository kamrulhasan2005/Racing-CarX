/**
 * Lightweight vector circuit Mini-Map rendering the actual closed-loop track geometry,
 * start/finish line, checkpoints, 5 AI opponent dots, and directional player marker.
 */
export function MiniMap({ minimap }) {
  if (!minimap || !minimap.points || minimap.points.length < 3) return null;

  const size = 108;
  const toSvg = (pt) => `${(pt.x * size).toFixed(1)},${(pt.y * size).toFixed(1)}`;
  const pathData =
    minimap.points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toSvg(pt)}`).join(' ') + ' Z';

  const px = minimap.player.x * size;
  const py = minimap.player.y * size;
  const deg = (minimap.player.angle * 180) / Math.PI;

  return (
    <div className="hud-minimap-box" aria-label="Track Mini-Map">
      <svg viewBox={`0 0 ${size} ${size}`} className="hud-minimap-svg">
        {/* Outer track border */}
        <path
          d={pathData}
          fill="none"
          stroke="rgba(15, 23, 42, 0.9)"
          strokeWidth="8.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {/* Inner asphalt path */}
        <path
          d={pathData}
          fill="none"
          stroke="rgba(226, 232, 240, 0.8)"
          strokeWidth="4.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Checkpoint dots */}
        {minimap.checkpoints?.map((cp, idx) => (
          <circle
            key={idx}
            cx={cp.x * size}
            cy={cp.y * size}
            r="2.4"
            fill="#38bdf8"
          />
        ))}

        {/* Start/Finish checkered beacon */}
        {minimap.start && (
          <rect
            x={minimap.start.x * size - 3.5}
            y={minimap.start.y * size - 3.5}
            width="7"
            height="7"
            rx="1.5"
            fill="#facc15"
            stroke="#0f172a"
            strokeWidth="1.2"
          />
        )}

        {/* AI Opponent Dots */}
        {minimap.rivals?.map((rival) => (
          <circle
            key={rival.id}
            cx={rival.x * size}
            cy={rival.y * size}
            r="3.4"
            fill={rival.color || '#ef4444'}
            stroke="#0f172a"
            strokeWidth="1.2"
          />
        ))}

        {/* Player Directional Arrow */}
        <g transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
          <polygon
            points="0,-6 4.8,4.5 0,2 -4.8,4.5"
            fill="#22c55e"
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </g>
      </svg>
    </div>
  );
}
