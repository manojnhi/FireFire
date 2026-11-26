import { useRef, useState } from 'react';
import type { GameSettings } from '../game/settings';

interface TouchControlsProps {
  settings: GameSettings;
  canLoot: boolean;
  canRevive: boolean;
  onJoystickMove: (x: number, y: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onAction: (
    action:
      | 'fire_down'
      | 'fire_up'
      | 'ads_toggle'
      | 'jump'
      | 'crouch'
      | 'reload'
      | 'interact'
      | 'heal'
      | 'grenade'
      | 'revive',
  ) => void;
}

export function TouchControls({
  settings,
  canLoot,
  canRevive,
  onJoystickMove,
  onLookDelta,
  onAction,
}: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const joyOriginRef = useRef<{ x: number; y: number } | null>(null);
  const lookPosRef = useRef<{ x: number; y: number } | null>(null);

  const mirrorX = (xPct: number) => (settings.leftHandedLayout ? 100 - xPct : xPct);
  const slots = settings.touchSlots;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none">
      {/* Touch Look Swipe Zone (right half in standard, left half in left-handed) */}
      <div
        aria-hidden="true"
        className={`pointer-events-auto absolute top-16 bottom-24 w-1/2 ${
          settings.leftHandedLayout ? 'left-0' : 'right-0'
        }`}
        style={{ touchAction: 'none' }}
        onPointerDown={(e) => {
          lookPosRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!lookPosRef.current) return;
          const dx = e.clientX - lookPosRef.current.x;
          const dy = e.clientY - lookPosRef.current.y;
          lookPosRef.current = { x: e.clientX, y: e.clientY };
          onLookDelta(dx, dy);
        }}
        onPointerUp={() => {
          lookPosRef.current = null;
        }}
        onPointerCancel={() => {
          lookPosRef.current = null;
        }}
      />

      {/* Virtual Movement Stick */}
      <div
        role="application"
        aria-label="Movement Joystick"
        style={{
          left: `${mirrorX(slots.joystick.xPct)}%`,
          top: `${slots.joystick.yPct}%`,
          transform: `translate(-50%, -50%) scale(${slots.joystick.scale})`,
          touchAction: 'none',
        }}
        className="pointer-events-auto absolute flex h-28 w-28 items-center justify-center rounded-full border-2 border-stone-300/45 bg-stone-950/55"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          joyOriginRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!joyOriginRef.current) return;
          const maxR = 42;
          const dx = e.clientX - joyOriginRef.current.x;
          const dy = e.clientY - joyOriginRef.current.y;
          const dist = Math.hypot(dx, dy);
          const clamped = dist > maxR ? maxR / dist : 1;
          const nx = dx * clamped;
          const ny = dy * clamped;
          setKnobOffset({ x: nx, y: ny });
          onJoystickMove(nx / maxR, -ny / maxR);
        }}
        onPointerUp={() => {
          joyOriginRef.current = null;
          setKnobOffset({ x: 0, y: 0 });
          onJoystickMove(0, 0);
        }}
        onPointerCancel={() => {
          joyOriginRef.current = null;
          setKnobOffset({ x: 0, y: 0 });
          onJoystickMove(0, 0);
        }}
      >
        <div
          style={{ transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)` }}
          className="h-12 w-12 rounded-full bg-orange-500/85 border border-orange-200"
        />
      </div>

      {/* Primary Fire Button */}
      <button
        type="button"
        aria-label="Fire Weapon"
        style={{
          left: `${mirrorX(slots.fire.xPct)}%`,
          top: `${slots.fire.yPct}%`,
          transform: `translate(-50%, -50%) scale(${slots.fire.scale})`,
          touchAction: 'none',
        }}
        onPointerDown={() => onAction('fire_down')}
        onPointerUp={() => onAction('fire_up')}
        onPointerCancel={() => onAction('fire_up')}
        className="pointer-events-auto absolute flex h-16 w-16 items-center justify-center rounded-full border-2 border-orange-300 bg-orange-600/85 text-xs font-bold text-white active:scale-95"
      >
        FIRE
      </button>

      {/* Secondary Buttons (Hidden extra clutter when simplifiedControls is enabled) */}
      {!settings.simplifiedControls && (
        <button
          type="button"
          aria-label="Aim Down Sights"
          style={{
            left: `${mirrorX(slots.ads.xPct)}%`,
            top: `${slots.ads.yPct}%`,
            transform: `translate(-50%, -50%) scale(${slots.ads.scale})`,
          }}
          onClick={() => onAction('ads_toggle')}
          className="pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border border-stone-300/55 bg-stone-900/80 text-[11px] font-semibold text-stone-100"
        >
          ADS
        </button>
      )}

      <button
        type="button"
        aria-label="Jump or Vault"
        style={{
          left: `${mirrorX(slots.jump.xPct)}%`,
          top: `${slots.jump.yPct}%`,
          transform: `translate(-50%, -50%) scale(${slots.jump.scale})`,
        }}
        onClick={() => onAction('jump')}
        className="pointer-events-auto absolute flex h-12 w-12 items-center justify-center rounded-full border border-stone-300/55 bg-stone-900/80 text-[11px] font-semibold text-stone-100"
      >
        JUMP
      </button>

      {!settings.simplifiedControls && (
        <button
          type="button"
          aria-label="Crouch"
          style={{
            left: `${mirrorX(slots.crouch.xPct)}%`,
            top: `${slots.crouch.yPct}%`,
            transform: `translate(-50%, -50%) scale(${slots.crouch.scale})`,
          }}
          onClick={() => onAction('crouch')}
          className="pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border border-stone-300/55 bg-stone-900/80 text-[10px] font-semibold text-stone-100"
        >
          DUCK
        </button>
      )}

      <button
        type="button"
        aria-label="Reload Weapon"
        style={{
          left: `${mirrorX(slots.reload.xPct)}%`,
          top: `${slots.reload.yPct}%`,
          transform: `translate(-50%, -50%) scale(${slots.reload.scale})`,
        }}
        onClick={() => onAction('reload')}
        className="pointer-events-auto absolute flex h-11 w-11 items-center justify-center rounded-full border border-stone-300/55 bg-stone-900/80 text-[10px] font-semibold text-stone-100"
      >
        RLD
      </button>

      {(canLoot || canRevive) && (
        <button
          type="button"
          aria-label={canRevive ? 'Revive Ally' : 'Loot Container'}
          style={{
            left: `${mirrorX(slots.interact.xPct)}%`,
            top: `${slots.interact.yPct}%`,
            transform: `translate(-50%, -50%) scale(${slots.interact.scale})`,
          }}
          onClick={() => onAction(canRevive ? 'revive' : 'interact')}
          className="pointer-events-auto absolute rounded-lg border border-amber-300 bg-amber-600/90 px-4 py-2.5 text-xs font-bold text-white"
        >
          {canRevive ? 'REVIVE' : 'LOOT'}
        </button>
      )}
    </div>
  );
}
