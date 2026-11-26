export type SupportedLanguage = 'en' | 'es' | 'hi';

export interface LocalizationBundle {
  gameTitle: string;
  codename: string;
  playSolo: string;
  tutorialRange: string;
  playDuo: string;
  playSquad: string;
  onlineDevMatch: string;
  loadout: string;
  missionsRank: string;
  settings: string;
  docsAndApk: string;
  resume: string;
  restart: string;
  backToTitle: string;
  playAgain: string;
  pausedTitle: string;
  victoryTitle: string;
  defeatTitle: string;
  aliveLabel: string;
  elimsLabel: string;
  zoneLabel: string;
  zoneShrinking: string;
  zoneHolding: string;
  outsideZoneWarning: string;
  supplyDropIncoming: string;
  reloadHint: string;
  interactPickup: string;
  reviveTeammate: string;
  offlinePracticeNotice: string;
  botBadge: string;
  tutorialStep1: string;
  tutorialStep2: string;
  tutorialStep3: string;
  tutorialComplete: string;
  subtitleGunshot: string;
  subtitleFootsteps: string;
  subtitleZoneAlarm: string;
  subtitleSupplyDrop: string;
  subtitleGrenade: string;
  connectionOffline: string;
  connectionConnecting: string;
  connectionConnected: string;
  connectionReconnecting: string;
  connectionError: string;
  muteLabel: string;
  pauseLabel: string;
  pingLabel: string;
  reportPlayer: string;
  mutePlayer: string;
  blockPlayer: string;
}

export const LOCALIZATION: Record<SupportedLanguage, LocalizationBundle> = {
  en: {
    gameTitle: 'EMBERFALL',
    codename: 'Project Fire Fire · Milestone 1 + Local Auth Server',
    playSolo: 'Play Solo',
    tutorialRange: 'Tutorial & Range',
    playDuo: 'Duo (Bot Ally)',
    playSquad: 'Squad (Bot Team)',
    onlineDevMatch: 'Local Auth Match',
    loadout: 'Weapons & Loadout',
    missionsRank: 'Missions & Rank',
    settings: 'Settings & Touch HUD',
    docsAndApk: 'Docs, Safety & APK',
    resume: 'Resume Match',
    restart: 'Restart Match',
    backToTitle: 'Exit to Title',
    playAgain: 'Play Again',
    pausedTitle: 'Match Paused',
    victoryTitle: 'Caldera Champion',
    defeatTitle: 'Eliminated',
    aliveLabel: 'ALIVE',
    elimsLabel: 'ELIMS',
    zoneLabel: 'CALDERA ZONE',
    zoneShrinking: 'RING CLOSING',
    zoneHolding: 'NEXT RING',
    outsideZoneWarning: 'OUTSIDE SAFE ZONE — TAKING THERMAL DAMAGE',
    supplyDropIncoming: 'AIRDROP FLARE SPOTTED IN CALDERA',
    reloadHint: 'Press R or tap Reload',
    interactPickup: 'Press E or tap Loot',
    reviveTeammate: 'Hold F to Revive Ally',
    offlinePracticeNotice: 'Offline Bot Practice · Local Progress Only',
    botBadge: '[BOT]',
    tutorialStep1: 'Move with WASD or Left Stick and reach the Signal Relay checkpoint.',
    tutorialStep2: 'Open a Supply Crate (E) and eliminate 2 Range Targets.',
    tutorialStep3: 'Use a Medkit (4) or throw an Arc Frag (G) to finish training.',
    tutorialComplete: 'Training Complete — Ready for Solo Deployment!',
    subtitleGunshot: '[SFX] Weapon fire nearby',
    subtitleFootsteps: '[SFX] Combatant footsteps approaching',
    subtitleZoneAlarm: '[ALARM] Caldera containment ring shifting',
    subtitleSupplyDrop: '[FLARE] Supply drop descending',
    subtitleGrenade: '[DANGER] Arc Frag fuse lit nearby',
    connectionOffline: 'Offline Solo/Bot Mode',
    connectionConnecting: 'Connecting to local authoritative server...',
    connectionConnected: 'Local Authoritative Server',
    connectionReconnecting: 'Connection interrupted — attempting reconnect...',
    connectionError: 'Server unavailable — switched safely to Offline Bot Mode',
    muteLabel: 'Mute Audio',
    pauseLabel: 'Pause',
    pingLabel: 'Ping Marker',
    reportPlayer: 'Report',
    mutePlayer: 'Mute',
    blockPlayer: 'Block',
  },
  es: {
    gameTitle: 'EMBERFALL',
    codename: 'Proyecto Fire Fire · Prototipo Sin Conexión + Servidor Local',
    playSolo: 'Jugar Solo',
    tutorialRange: 'Tutorial y Campo',
    playDuo: 'Dúo (Aliado Bot)',
    playSquad: 'Escuadrón (Bots)',
    onlineDevMatch: 'Partida Local Autoritativa',
    loadout: 'Armas y Equipo',
    missionsRank: 'Misiones y Rango',
    settings: 'Ajustes y Controles',
    docsAndApk: 'Docs, Seguridad y APK',
    resume: 'Reanudar',
    restart: 'Reiniciar Partida',
    backToTitle: 'Volver al Título',
    playAgain: 'Jugar de Nuevo',
    pausedTitle: 'Partida Pausada',
    victoryTitle: 'Campeón de Caldera',
    defeatTitle: 'Eliminado',
    aliveLabel: 'VIVOS',
    elimsLabel: 'BAJAS',
    zoneLabel: 'ZONA CALDERA',
    zoneShrinking: 'CIERRE DE ANILLO',
    zoneHolding: 'PRÓXIMO ANILLO',
    outsideZoneWarning: 'FUERA DE ZONA SEGURA — DAÑO TÉRMICO',
    supplyDropIncoming: 'SUMINISTRO AÉREO DETECTADO',
    reloadHint: 'Pulsa R o toca Recargar',
    interactPickup: 'Pulsa E o toca Botín',
    reviveTeammate: 'Mantén F para Reanimar',
    offlinePracticeNotice: 'Práctica Offline con Bots · Progreso Local',
    botBadge: '[BOT]',
    tutorialStep1: 'Muévete con WASD o Stick Izquierdo hasta la antena de señal.',
    tutorialStep2: 'Abre una caja (E) y elimina 2 objetivos de práctica.',
    tutorialStep3: 'Usa un Botiquín (4) o lanza una Granada (G) para terminar.',
    tutorialComplete: '¡Entrenamiento completo! Listo para Solo.',
    subtitleGunshot: '[SFX] Disparos cercanos',
    subtitleFootsteps: '[SFX] Pasos cercanos',
    subtitleZoneAlarm: '[ALARMA] Anillo térmico cerrándose',
    subtitleSupplyDrop: '[BENGALA] Suministro aéreo descendiendo',
    subtitleGrenade: '[PELIGRO] Granada activa cerca',
    connectionOffline: 'Modo Offline con Bots',
    connectionConnecting: 'Conectando al servidor local...',
    connectionConnected: 'Servidor Local Autoritativo',
    connectionReconnecting: 'Conexión perdida — reconectando...',
    connectionError: 'Servidor no disponible — usando Modo Offline',
    muteLabel: 'Silenciar',
    pauseLabel: 'Pausa',
    pingLabel: 'Señalar',
    reportPlayer: 'Reportar',
    mutePlayer: 'Silenciar',
    blockPlayer: 'Bloquear',
  },
  hi: {
    gameTitle: 'EMBERFALL',
    codename: 'प्रोजेक्ट Fire Fire · ऑफ़लाइन प्रोटोटाइप + लोकल सर्वर',
    playSolo: 'सोलो खेलें',
    tutorialRange: 'ट्यूटोरियल और अभ्यास',
    playDuo: 'डुओ (बॉट साथी)',
    playSquad: 'स्क्वाड (बॉट टीम)',
    onlineDevMatch: 'लोकल सर्वर मैच',
    loadout: 'हथियार और लोडआउट',
    missionsRank: 'मिशन और रैंक',
    settings: 'सेटिंग्स और टच HUD',
    docsAndApk: 'दस्तावेज़ और APK',
    resume: 'जारी रखें',
    restart: 'फिर से शुरू करें',
    backToTitle: 'मुख्य स्क्रीन',
    playAgain: 'फिर खेलें',
    pausedTitle: 'मैच रुका हुआ है',
    victoryTitle: 'काल्डेरा विजेता',
    defeatTitle: 'बाहर हो गए',
    aliveLabel: 'जीवित',
    elimsLabel: 'एलिमिनेशन',
    zoneLabel: 'सेफ़ ज़ोन',
    zoneShrinking: 'ज़ोन सिकुड़ रहा है',
    zoneHolding: 'अगला ज़ोन',
    outsideZoneWarning: 'सेफ़ ज़ोन से बाहर — लगातार नुकसान हो रहा है',
    supplyDropIncoming: 'सप्लाई ड्रॉप आ रहा है',
    reloadHint: 'रीलोड करने के लिए R दबाएँ',
    interactPickup: 'लूट उठाने के लिए E दबाएँ',
    reviveTeammate: 'साथी को बचाने के लिए F दबाए रखें',
    offlinePracticeNotice: 'ऑफ़लाइन बॉट अभ्यास · केवल लोकल प्रगति',
    botBadge: '[बॉट]',
    tutorialStep1: 'WASD या लेफ़्ट जॉयस्टिक से सिग्नल टॉवर चेकपॉइंट तक जाएँ।',
    tutorialStep2: 'सप्लाई क्रेट खोलें (E) और 2 अभ्यास टारगेट गिराएँ।',
    tutorialStep3: 'मेडकिट (4) इस्तेमाल करें या ग्रेनेड (G) फेंकें।',
    tutorialComplete: 'प्रशिक्षण पूरा हुआ — सोलो मैच के लिए तैयार!',
    subtitleGunshot: '[ध्वनि] पास में गोलीबारी',
    subtitleFootsteps: '[ध्वनि] पास में कदमों की आहट',
    subtitleZoneAlarm: '[अलार्म] सेफ़ ज़ोन बदल रहा है',
    subtitleSupplyDrop: '[संकेत] सप्लाई ड्रॉप उतर रहा है',
    subtitleGrenade: '[खतरा] पास में ग्रेनेड सक्रिय',
    connectionOffline: 'ऑफ़लाइन बॉट मोड',
    connectionConnecting: 'लोकल सर्वर से जुड़ रहा है...',
    connectionConnected: 'लोकल सर्वर सक्रिय',
    connectionReconnecting: 'कनेक्शन टूटा — पुनः जुड़ रहा है...',
    connectionError: 'सर्वर उपलब्ध नहीं — ऑफ़लाइन मोड चालू',
    muteLabel: 'आवाज़ बंद',
    pauseLabel: 'रोकें',
    pingLabel: 'पिंग',
    reportPlayer: 'रिपोर्ट',
    mutePlayer: 'म्यूट',
    blockPlayer: 'ब्लॉक',
  },
};

export function getText(lang: SupportedLanguage): LocalizationBundle {
  return LOCALIZATION[lang] ?? LOCALIZATION.en;
}
