import crypto from 'node:crypto';
import {
  WEAPONS,
  type WeaponId,
  calculateCombatHit,
  calculateEloDelta,
  type CombatantVitals,
} from '../src/game/rules.ts';

export interface AuthSession {
  token: string;
  playerId: string;
  displayName: string;
  mmr: number;
  issuedAt: number;
  expiresAt: number;
}

export interface AuthoritativeActor {
  id: string;
  name: string;
  teamId: string;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vitals: CombatantVitals;
  weaponId: WeaponId;
  ammoInMag: number;
  lastMoveAt: number;
  lastShotAt: number;
  connected: boolean;
  disconnectedAt: number | null;
  eliminations: number;
}

export interface SafetyReport {
  id: string;
  reporterId: string;
  targetId: string;
  reason: string;
  details: string;
  createdAt: number;
  status: 'pending' | 'reviewed';
}

export interface AuditLogEntry {
  at: number;
  actorRole: 'system' | 'moderator';
  action: string;
  summary: string;
}

const BANNED_NAME_TERMS = ['admin', 'moderator', 'staff', 'cheat', 'hack'];

export class AuthoritativeMatchServer {
  private readonly sessionSecret: string;
  private readonly sessions = new Map<string, AuthSession>();
  private readonly actors = new Map<string, AuthoritativeActor>();
  private readonly rateBuckets = new Map<string, { windowStart: number; count: number }>();
  private readonly reports: SafetyReport[] = [];
  private readonly auditLogs: AuditLogEntry[] = [];
  private readonly matchParticipants = 16;

  constructor(secret = crypto.randomBytes(32).toString('hex')) {
    this.sessionSecret = secret;
    this.seedDevArenaActors();
  }

  private seedDevArenaActors(): void {
    const botSpots: Array<{ id: string; name: string; x: number; z: number; weapon: WeaponId }> = [
      { id: 'bot_strider_1', name: '[BOT] Strider-01', x: -16, z: -22, weapon: 'viper_x4' },
      { id: 'bot_watcher_2', name: '[BOT] Watcher-02', x: 24, z: -30, weapon: 'obsidian_sr' },
      { id: 'bot_bastion_3', name: '[BOT] Bastion-03', x: -24, z: 18, weapon: 'cinder_12' },
    ];
    for (const bot of botSpots) {
      this.actors.set(bot.id, {
        id: bot.id,
        name: bot.name,
        teamId: bot.id,
        isBot: true,
        x: bot.x,
        y: 0,
        z: bot.z,
        yaw: 0,
        vitals: { hp: 100, maxHp: 100, armor: 40, maxArmor: 100, helmetTier: 1, vestTier: 1 },
        weaponId: bot.weapon,
        ammoInMag: WEAPONS[bot.weapon].magSize,
        lastMoveAt: Date.now(),
        lastShotAt: 0,
        connected: true,
        disconnectedAt: null,
        eliminations: 0,
      });
    }
  }

  public sanitizeDisplayName(rawName: string): { ok: boolean; name: string; reason?: string } {
    const trimmed = rawName.trim().replace(/[^a-zA-Z0-9_\- ]/g, '').slice(0, 18);
    if (trimmed.length < 3) {
      return { ok: false, name: '', reason: 'Display name must be 3–18 alphanumeric characters.' };
    }
    const lower = trimmed.toLowerCase();
    if (BANNED_NAME_TERMS.some((term) => lower.includes(term))) {
      return { ok: false, name: '', reason: 'Display name contains a restricted impersonation term.' };
    }
    return { ok: true, name: trimmed };
  }

  public createGuestSession(displayName: string, mmr = 1000): { ok: true; session: AuthSession } | { ok: false; error: string } {
    const check = this.sanitizeDisplayName(displayName);
    if (!check.ok) {
      return { ok: false, error: check.reason ?? 'Invalid name.' };
    }
    const playerId = `plr_${crypto.randomBytes(6).toString('hex')}`;
    const issuedAt = Date.now();
    const expiresAt = issuedAt + 60 * 60 * 1000; // 1 hour token expiry
    const payload = `${playerId}.${issuedAt}.${expiresAt}`;
    const sig = crypto.createHmac('sha256', this.sessionSecret).update(payload).digest('hex');
    const session: AuthSession = {
      token: `${payload}.${sig}`,
      playerId,
      displayName: check.name,
      mmr,
      issuedAt,
      expiresAt,
    };
    this.sessions.set(session.token, session);
    return { ok: true, session };
  }

  public verifyToken(token: string): AuthSession | null {
    const session = this.sessions.get(token);
    if (!session) return null;
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(token);
      return null;
    }
    const parts = token.split('.');
    if (parts.length !== 4) return null;
    const expectedSig = crypto
      .createHmac('sha256', this.sessionSecret)
      .update(`${parts[0]}.${parts[1]}.${parts[2]}`)
      .digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(parts[3]), Buffer.from(expectedSig))) {
      return null;
    }
    return session;
  }

  public checkRateLimit(clientKey: string, maxPerSecond = 25): boolean {
    const now = Date.now();
    const bucket = this.rateBuckets.get(clientKey);
    if (!bucket || now - bucket.windowStart >= 1000) {
      this.rateBuckets.set(clientKey, { windowStart: now, count: 1 });
      return true;
    }
    if (bucket.count >= maxPerSecond) {
      return false;
    }
    bucket.count += 1;
    return true;
  }

  public joinOrReconnectActor(session: AuthSession): AuthoritativeActor {
    const existing = this.actors.get(session.playerId);
    if (existing) {
      existing.connected = true;
      existing.disconnectedAt = null;
      return existing;
    }
    const actor: AuthoritativeActor = {
      id: session.playerId,
      name: session.displayName,
      teamId: session.playerId,
      isBot: false,
      x: 0,
      y: 0,
      z: 18,
      yaw: 0,
      vitals: { hp: 100, maxHp: 100, armor: 50, maxArmor: 100, helmetTier: 1, vestTier: 1 },
      weaponId: 'basalt_47',
      ammoInMag: WEAPONS.basalt_47.magSize,
      lastMoveAt: Date.now(),
      lastShotAt: 0,
      connected: true,
      disconnectedAt: null,
      eliminations: 0,
    };
    this.actors.set(actor.id, actor);
    return actor;
  }

  public markDisconnected(playerId: string): void {
    const actor = this.actors.get(playerId);
    if (actor) {
      actor.connected = false;
      actor.disconnectedAt = Date.now();
    }
  }

  public validateAndApplyMove(
    playerId: string,
    targetX: number,
    targetY: number,
    targetZ: number,
    yaw: number,
  ): { accepted: boolean; reason?: string; actor?: AuthoritativeActor } {
    const actor = this.actors.get(playerId);
    if (!actor || actor.vitals.hp <= 0) {
      return { accepted: false, reason: 'Actor unavailable or eliminated.' };
    }

    const now = Date.now();
    const elapsedSec = Math.max(0.05, Math.min(1.0, (now - actor.lastMoveAt) / 1000));
    const dx = targetX - actor.x;
    const dz = targetZ - actor.z;
    const planarDist = Math.hypot(dx, dz);
    // Max sprint speed 8.8 m/s + generous 35% jitter allowance
    const maxAllowedDist = 8.8 * 1.35 * elapsedSec + 1.2;

    if (!Number.isFinite(targetX) || !Number.isFinite(targetZ) || planarDist > maxAllowedDist) {
      this.auditLogs.push({
        at: now,
        actorRole: 'system',
        action: 'movement_rejected',
        summary: `Rejected speed spike for ${playerId}: dist=${planarDist.toFixed(2)}m > ${maxAllowedDist.toFixed(2)}m`,
      });
      return { accepted: false, reason: 'Movement speed outside authoritative threshold.', actor };
    }

    // Clamp to island perimeter (-95..95)
    actor.x = Math.max(-95, Math.min(95, targetX));
    actor.y = Math.max(-2, Math.min(35, targetY));
    actor.z = Math.max(-95, Math.min(95, targetZ));
    actor.yaw = yaw;
    actor.lastMoveAt = now;
    return { accepted: true, actor };
  }

  public validateAndApplyShot(
    shooterId: string,
    targetId: string,
    isHeadshot: boolean,
  ): {
    accepted: boolean;
    reason?: string;
    hpDamage?: number;
    eliminated?: boolean;
    targetVitals?: CombatantVitals;
  } {
    const shooter = this.actors.get(shooterId);
    const target = this.actors.get(targetId);
    if (!shooter || !target || shooter.vitals.hp <= 0 || target.vitals.hp <= 0) {
      return { accepted: false, reason: 'Invalid shooter or target.' };
    }
    if (shooter.teamId === target.teamId) {
      return { accepted: false, reason: 'Friendly fire disabled.' };
    }

    const weapon = WEAPONS[shooter.weaponId];
    const now = Date.now();
    const minIntervalMs = weapon.fireIntervalSec * 1000 * 0.85;
    if (now - shooter.lastShotAt < minIntervalMs) {
      return { accepted: false, reason: 'Fire rate exceeded authoritative weapon cooldown.' };
    }
    if (shooter.ammoInMag <= 0) {
      return { accepted: false, reason: 'Magazine empty; reload required.' };
    }

    const dist = Math.hypot(target.x - shooter.x, target.z - shooter.z);
    if (dist > weapon.rangeMeters * 1.1) {
      return { accepted: false, reason: 'Target outside authoritative weapon range.' };
    }

    shooter.ammoInMag -= 1;
    shooter.lastShotAt = now;

    const hit = calculateCombatHit({
      weapon,
      distanceMeters: dist,
      isHeadshot,
      target: target.vitals,
    });
    target.vitals = hit.nextTarget;
    if (hit.eliminated) {
      shooter.eliminations += 1;
    }

    return {
      accepted: true,
      hpDamage: hit.hpDamage,
      eliminated: hit.eliminated,
      targetVitals: target.vitals,
    };
  }

  public submitReport(
    reporterId: string,
    targetId: string,
    reason: string,
    details: string,
  ): SafetyReport {
    const report: SafetyReport = {
      id: `rpt_${crypto.randomBytes(5).toString('hex')}`,
      reporterId,
      targetId,
      reason: reason.slice(0, 64),
      details: details.slice(0, 240),
      createdAt: Date.now(),
      status: 'pending',
    };
    this.reports.push(report);
    this.auditLogs.push({
      at: Date.now(),
      actorRole: 'system',
      action: 'report_submitted',
      summary: `Report ${report.id} filed against ${targetId} (${report.reason})`,
    });
    return report;
  }

  public computeAuthoritativeRewards(session: AuthSession, placement: number, elims: number) {
    const mmrDelta = calculateEloDelta(session.mmr, placement, this.matchParticipants, elims);
    const xpEarned = Math.max(25, (this.matchParticipants - placement) * 14 + elims * 25);
    return {
      mmrDelta,
      nextMmr: session.mmr + mmrDelta,
      xpEarned,
      // Explicitly cosmetic-only rewards; zero combat advantage items
      combatAdvantageGranted: false,
    };
  }

  public getSnapshot() {
    return {
      actors: Array.from(this.actors.values()).map((a) => ({
        id: a.id,
        name: a.name,
        isBot: a.isBot,
        x: a.x,
        y: a.y,
        z: a.z,
        yaw: a.yaw,
        hp: a.vitals.hp,
        armor: a.vitals.armor,
        weaponId: a.weaponId,
        connected: a.connected,
        eliminations: a.eliminations,
      })),
      pendingReports: this.reports.length,
    };
  }
}
