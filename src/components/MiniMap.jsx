/**
 * Multi-level vector circuit Mini-Map rendering main closed-loop road,
 * elevated overpass/bridge sections, upper split-level flyover branches,
 * checkpoints, 5 AI opponent dots, and directional player marker.
 */
export function MiniMap({ minimap }) {
  if (!minimap || !minimap.points || minimap.points.length < 3) return null;

  const size = 108;
  const toSvg = (pt) => `${(pt.x * size).toFixed(1)},${(pt.y * size).toFixed(1)}`;
  const pathData =
    minimap.points.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toSvg(pt)}`).join(' ') + ' Z';

  // Extract elevated overpass/bridge spans from main track for clear visual layering
  const elevatedSpans = [];
  let currentSpan = [];
  minimap.points.forEach((pt, idx) => {
    const isElevated = pt.zone === 'overpass' || pt.zone === 'bridge' || (pt.elev || 0) >= 8;
    if (isElevated) {
      currentSpan.push(pt);
    } else if (currentSpan.length > 0) {
      if (currentSpan.length >= 2) elevatedSpans.push(currentSpan);
      currentSpan = [];
    }
    if (idx === minimap.points.length - 1 && currentSpan.length >= 2) {
      elevatedSpans.push(currentSpan);
    }
  });

  const px = minimap.player.x * size;
  const py = minimap.player.y * size;
  const deg = (minimap.player.angle * 180) / Math.PI;
  const isUpperRoute = Boolean(minimap.playerSegment && minimap.playerSegment !== 'main');

  return (
    <div className="hud-minimap-box" aria-label="Multi-Level Track Mini-Map">
      <svg viewBox={`0 0 ${size} ${size}`} className="hud-minimap-svg">
        {/* Main lower/surface road casing */}
        <path
          d={pathData}
          fill="none"
          stroke="rgba(15, 23, 42, 0.92)"
          strokeWidth="8.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d={pathData}
          fill="none"
          stroke="rgba(148, 163, 184, 0.72)"
          strokeWidth="4.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {/* Upper split-level flyover branches (cyan/amber highlight) */}
        {minimap.branches?.map((branch) => {
          if (!branch.points || branch.points.length < 2) return null;
          const bPath = branch.points
            .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toSvg(pt)}`)
            .join(' ');
          return (
            <g key={branch.id}>
              <path
                d={bPath}
                fill="none"
                stroke="rgba(2, 6, 23, 0.95)"
                strokeWidth="7.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d={bPath}
                fill="none"
                stroke="#38bdf8"
                strokeWidth="3.6"
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray="6 2.5"
              />
            </g>
          );
        })}

        {/* Main track elevated overpasses & bridges drawn ABOVE surface road */}
        {elevatedSpans.map((span, idx) => {
          const ePath = span.map((pt, i) => `${i === 0 ? 'M' : 'L'} ${toSvg(pt)}`).join(' ');
          return (
            <g key={`elev-${idx}`}>
              <path
                d={ePath}
                fill="none"
                stroke="rgba(15, 23, 42, 0.96)"
                strokeWidth="7.8"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d={ePath}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="4.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Checkpoint dots */}
        {minimap.checkpoints?.map((cp, idx) => (
          <circle
            key={idx}
            cx={cp.x * size}
            cy={cp.y * size}
            r="2.4"
            fill="#38bdf8"
            stroke="#0f172a"
            strokeWidth="0.8"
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
            r="3.2"
            fill={rival.color || '#ef4444'}
            stroke={rival.segmentId === 'upper_branch' ? '#38bdf8' : '#0f172a'}
            strokeWidth="1.3"
          />
        ))}

        {/* Player Directional Arrow */}
        <g transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
          <polygon
            points="0,-6 4.8,4.5 0,2 -4.8,4.5"
            fill={isUpperRoute ? '#38bdf8' : '#22c55e'}
            stroke="#ffffff"
            strokeWidth="1.2"
          />
        </g>
      </svg>
    </div>
  );
}
