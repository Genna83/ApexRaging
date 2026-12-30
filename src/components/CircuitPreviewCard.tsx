import { memo, useMemo } from 'react';
import { getCircuit } from '../game/circuits';
import { LEVELS } from '../game/types';

const CIRCUIT_DESCRIPTIONS: { style: string; summary: string }[] = [
  { style: 'CIRCUITO VELOCE · SALISCENDI', summary: 'Tornante iniziale, sequenza a S in salita, lungo rettilineo e chicane finale.' },
  { style: 'CIRCUITO NEL DESERTO · STACCATE', summary: 'Tre lunghi rettilinei con staccate violente, doppio apex e vento laterale.' },
  { style: 'TEMPIO DELLA VELOCITÀ · ALPI', summary: 'Rettilineo lunghissimo, varianti veloci, doppia curva in quota e parabolica.' },
  { style: 'CIRCUITO CITTADINO · MURETTI', summary: 'Curve tecniche a 90°, tornante stretto, chicane del porto e lungo rettilineo.' },
  { style: 'CIRCUITO VELOCE · GHIACCIO', summary: 'Sequenza ritmica di curve ad ampio raggio dove gestire il sovrasterzo.' },
  { style: 'CIRCUITO A 8 · PONTE SOPRAELEVATO', summary: 'Serpentina tecnica a S, ponte 3D con sottopasso e curvone veloce finale.' },
  { style: 'ROLLERCOASTER · BASSA GRAVITÀ', summary: 'Scollinamenti ciechi, compressioni nei crateri e salto Mass-Driver.' },
  { style: 'CANYON GP · ALTA VELOCITÀ', summary: 'Esse veloci nel canyon marziano, staccata pesante e chicane finale.' },
];

export const CircuitPreviewCard = memo(function CircuitPreviewCard({ levelIndex }: { levelIndex: number }) {
  const { pathD, startPt, circuit } = useMemo(() => {
    const c = getCircuit(levelIndex);
    const pts = c.samples;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < pts.length; i += 4) {
      const p = pts[i].pos;
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanZ = Math.max(1, maxZ - minZ);
    const pad = 12;
    const w = 180 - pad * 2;
    const h = 114 - pad * 2;
    const scale = Math.min(w / spanX, h / spanZ);
    const offX = (180 - spanX * scale) * 0.5;
    const offY = (114 - spanZ * scale) * 0.5;
    const mapX = (x: number) => offX + (x - minX) * scale;
    const mapY = (z: number) => offY + (z - minZ) * scale;

    let d = '';
    for (let i = 0; i < pts.length; i += 4) {
      const p = pts[i].pos;
      d += `${i === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY(p.z).toFixed(1)} `;
    }
    d += 'Z';
    const s0 = pts[0].pos;
    return {
      pathD: d,
      startPt: { x: mapX(s0.x), y: mapY(s0.z) },
      circuit: c,
    };
  }, [levelIndex]);

  const info = CIRCUIT_DESCRIPTIONS[levelIndex % CIRCUIT_DESCRIPTIONS.length];
  const theme = LEVELS[levelIndex % LEVELS.length];

  return (
    <div className="circuit-preview-card">
      <div className="circuit-svg-wrap">
        <svg viewBox="0 0 180 114" className="circuit-svg" aria-label={`Mappa circuito ${circuit.name}`}>
          <path d={pathD} fill="none" stroke="rgba(92,225,230,0.22)" strokeWidth="7" strokeLinejoin="round" />
          <path d={pathD} fill="none" stroke="#5ce1e6" strokeWidth="2.6" strokeLinejoin="round" />
          <circle cx={startPt.x} cy={startPt.y} r="4.2" fill="#f2c14e" stroke="#0d141f" strokeWidth="1.5" />
        </svg>
        {circuit.hasOverpass && <span className="overpass-badge">PONTE 3D</span>}
      </div>
      <div className="circuit-meta">
        <div className="circuit-meta-head">
          <strong>{circuit.name}</strong>
          <span className="circuit-len-pill">{Math.round(circuit.totalLength)} m</span>
        </div>
        <span className="circuit-style-tag">{info.style}</span>
        <p>{info.summary}</p>
        <small>{theme.physics.label}</small>
      </div>
    </div>
  );
});
