import { useEffect, useRef } from 'react';
import type { HudSnapshot } from '../game/engine';
import { ASHEN_CALDERA_LANDMARKS } from '../game/rules';

interface MinimapCanvasProps {
  snap: HudSnapshot;
  highContrast: boolean;
}

export function MinimapCanvas({ snap, highContrast }: MinimapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 124;
    const half = size / 2;
    const mapRadiusMeters = 105;
    const toPx = (wx: number, wz: number) => ({
      x: half + (wx / mapRadiusMeters) * (half - 6),
      y: half + (wz / mapRadiusMeters) * (half - 6),
    });

    ctx.clearRect(0, 0, size, size);

    // Water & Island Disc
    ctx.fillStyle = highContrast ? '#09090b' : '#0f172a';
    ctx.fillRect(0, 0, size, size);

    ctx.beginPath();
    ctx.arc(half, half, half - 4, 0, Math.PI * 2);
    ctx.fillStyle = highContrast ? '#1c1917' : '#2f3d28';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#57534e';
    ctx.stroke();

    // Connecting roads from Signal Relay Tower
    const center = toPx(0, -26);
    ctx.strokeStyle = '#6b655c';
    ctx.lineWidth = 2;
    for (const lm of ASHEN_CALDERA_LANDMARKS) {
      if (lm.id === 'relay') continue;
      const p = toPx(lm.x, lm.z);
      ctx.beginPath();
      ctx.moveTo(center.x, center.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }

    // Landmark dots
    ctx.fillStyle = '#a8a29e';
    for (const lm of ASHEN_CALDERA_LANDMARKS) {
      const p = toPx(lm.x, lm.z);
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }

    // Next safe zone (white dashed)
    const nextZ = toPx(snap.zone.nextCenterX, snap.zone.nextCenterZ);
    const nextR = Math.max(3, (snap.zone.nextRadius / mapRadiusMeters) * (half - 6));
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = '#e7e5e4';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(nextZ.x, nextZ.y, nextR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Current thermal containment ring (orange/red)
    const curZ = toPx(snap.zone.currentCenterX, snap.zone.currentCenterZ);
    const curR = Math.max(4, (snap.zone.currentRadius / mapRadiusMeters) * (half - 6));
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(curZ.x, curZ.y, curR, 0, Math.PI * 2);
    ctx.stroke();

    // Unopened crates & Supply drops
    for (const c of snap.minimapCrates) {
      const p = toPx(c.x, c.z);
      ctx.fillStyle = c.isSupplyDrop ? '#facc15' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, c.isSupplyDrop ? 3.2 : 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Team Pings
    for (const ping of snap.minimapPings) {
      const p = toPx(ping.x, ping.z);
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Allies
    for (const ally of snap.allies) {
      const p = toPx(ally.x, ally.z);
      ctx.fillStyle = ally.downed ? '#f59e0b' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player Marker + Heading Cone
    const pl = toPx(snap.playerX, snap.playerZ);
    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.rotate(-snap.playerYaw);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-7, -14);
    ctx.lineTo(7, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }, [snap, highContrast]);

  return (
    <canvas
      ref={canvasRef}
      width={124}
      height={124}
      aria-label="Ashen Caldera Minimap"
      className="h-20 w-20 sm:h-28 sm:w-28 rounded-lg border border-stone-700/80 shadow-md shrink-0"
    />
  );
}
