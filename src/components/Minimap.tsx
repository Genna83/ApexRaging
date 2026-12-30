import { memo } from 'react';
import type { MinimapState } from '../game/types';

export const Minimap = memo(function Minimap({ minimap }: { minimap: MinimapState }) {
  let circuitCenterX = 0;
  let circuitCenterZ = 0;
  let circuitScale = 0.2;
  if (minimap.isCircuit && minimap.roadPoints.length > 2) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const [rx, rz] of minimap.roadPoints) {
      if (rx < minX) minX = rx;
      if (rx > maxX) maxX = rx;
      if (rz < minZ) minZ = rz;
      if (rz > maxZ) maxZ = rz;
    }
    circuitCenterX = (minX + maxX) * 0.5;
    circuitCenterZ = (minZ + maxZ) * 0.5;
    circuitScale = Math.min(
      96 / Math.max(1, maxX - minX),
      112 / Math.max(1, maxZ - minZ),
    );
  }

  const toMinimapXY = (wx: number, wz: number): [number, number] => {
    if (minimap.isCircuit && minimap.roadPoints.length > 2) {
      const mx = 60 + (wx - circuitCenterX) * circuitScale;
      const my = 68 + (wz - circuitCenterZ) * circuitScale;
      return [mx, my];
    }
    const dx = wx - minimap.playerX;
    const dz = wz - minimap.playerZ;
    // Isotropic scale so highway curves aren't distorted
    const mx = 60 + dx * 0.46;
    const my = 110 + dz * 0.46;
    return [mx, my];
  };

  const [playerMapX, playerMapY] = minimap.isCircuit
    ? toMinimapXY(minimap.playerX, minimap.playerZ)
    : [60, 110];

  const toPolyline = (pts: [number, number][]) =>
    pts
      .map(([wx, wz]) => {
        const [mx, my] = toMinimapXY(wx, wz);
        return `${mx.toFixed(1)},${my.toFixed(1)}`;
      })
      .join(' ');

  return (
    <aside className="minimap-panel panel hud" aria-label="Radar tracciato">
      <span className="panel-label">RADAR</span>
      <svg viewBox="0 0 120 136" className="minimap-svg">
        {minimap.roadPoints.length > 1 && (
          <polyline
            points={toPolyline(minimap.roadPoints)}
            fill="none"
            stroke="rgba(244,241,222,0.75)"
            strokeWidth="7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {minimap.forkLeftPoints.length > 1 && (
          <polyline
            points={toPolyline(minimap.forkLeftPoints)}
            fill="none"
            stroke="#5ce1e6"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {minimap.forkRightPoints.length > 1 && (
          <polyline
            points={toPolyline(minimap.forkRightPoints)}
            fill="none"
            stroke="#ffd166"
            strokeWidth="5.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {minimap.aiPoints.map(([ax, az], idx) => {
          const [mx, my] = toMinimapXY(ax, az);
          return <circle key={idx} cx={mx} cy={my} r="2.6" fill="#ff5a36" />;
        })}
        {minimap.ghostPoint && (() => {
          const [gx, gy] = toMinimapXY(minimap.ghostPoint[0], minimap.ghostPoint[1]);
          return <circle cx={gx} cy={gy} r="3.2" fill="#5ce1e6" stroke="#fff" strokeWidth="1" />;
        })()}
        <g
          transform={`translate(${playerMapX.toFixed(1)}, ${playerMapY.toFixed(1)}) rotate(${(-minimap.playerHeading * 180) / Math.PI})`}
        >
          <polygon points="0,-5.5 4.2,4.5 0,2.2 -4.2,4.5" fill="#ffffff" stroke="#ff5a36" strokeWidth="1.2" />
        </g>
      </svg>
    </aside>
  );
});
