'use strict';
/* Stickman Showdown — a stickman fighting game.
   Screens: loading (intro video) -> title -> character select -> stage select -> fight (best of 3). */

const W = 1280, H = 720, GROUND = 600, GRAV = 2300;
const FONT = 'Impact, "Arial Black", sans-serif';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const video = document.getElementById('intro');
const touchUI = document.getElementById('touch');

// ---------------------------------------------------------------------------
// Skeleton & poses (angles in degrees; torso from straight up, limbs from straight
// down; + means toward the opponent). Same rig as the intro video.
// ---------------------------------------------------------------------------
const L = { torso: 72, head: 17, ua: 40, fa: 38, th: 50, sh: 50 };
const KEYS = ['t', 'fu', 'ff', 'bu', 'bf', 'fth', 'fsh', 'bth', 'bsh'];
const P = (...a) => Object.fromEntries(KEYS.map((k, i) => [k, a[i]]));
const POSES = {
  stance:   P(10, 35, 155, 15, 150, 30, 10, -20, -35),
  walk1:    P(12, 35, 155, 15, 150, 35, 15, -30, -45),
  walk2:    P(12, 35, 155, 15, 150, -10, -25, 22, 5),
  jab:      P(20, 88, 90, 20, 155, 38, 12, -30, -42),
  cross:    P(28, 40, 150, 88, 90, 38, 12, -32, -45),
  block:    P(4, 72, 176, 60, 170, 28, 8, -22, -36),
  kick:     P(-30, 60, 120, -30, 20, 105, 100, -5, -10),
  highkick: P(-38, 55, 120, -35, 15, 118, 128, -8, -12),
  crouch:   P(25, 40, 160, 20, 150, 75, -10, 10, -75),
  jump:     P(8, 50, 150, 10, 130, 75, -20, 35, -70),
  jumpkick: P(-15, 50, 140, -40, -10, 85, 85, 45, -75),
  duck:     P(52, 62, 172, 42, 165, 80, -5, 15, -65),
  uppercut: P(18, 162, 172, 25, 150, 32, 2, -32, -52),
  hurt:     P(-35, -50, -20, -30, 10, 22, 6, -35, -52),
  hurtair:  P(-75, -120, -150, 150, 120, 60, 20, 22, -22),
  lying:    P(-92, -150, -160, -112, -100, 88, 92, 80, 95),
  victory:  P(-5, 165, 175, -35, 45, 15, 5, -15, -10),
  push:     P(22, 82, 92, 78, 95, 40, 12, -30, -44),
  dash:     P(35, 92, 90, 10, 140, 50, 30, -40, -60),
  spinkick: P(-8, 100, 100, -95, -100, 95, 92, -12, -18),
  slam:     P(25, 170, 178, 160, 175, 70, -10, 25, -55),
};

const ACTIONS = {
  jab:      { keys: [[0, 'stance'], [0.05, 'jab'], [0.14, 'jab'], [0.24, 'stance']], dur: 0.24, active: [0.04, 0.13], limb: 'ff', dmg: 6, kb: 170, stun: 0.28, lunge: 120 },
  cross:    { keys: [[0, 'stance'], [0.07, 'cross'], [0.16, 'cross'], [0.30, 'stance']], dur: 0.30, active: [0.06, 0.15], limb: 'bf', dmg: 8, kb: 230, stun: 0.32, lunge: 140 },
  kick:     { keys: [[0, 'stance'], [0.10, 'kick'], [0.22, 'kick'], [0.38, 'stance']], dur: 0.38, active: [0.09, 0.21], limb: 'fs', dmg: 11, kb: 320, stun: 0.36 },
  highkick: { keys: [[0, 'stance'], [0.16, 'highkick'], [0.30, 'highkick'], [0.50, 'stance']], dur: 0.50, active: [0.14, 0.28], limb: 'fs', dmg: 15, kb: 420, stun: 0.45, lunge: 90 },
  uppercut: { keys: [[0, 'duck'], [0.09, 'uppercut'], [0.26, 'uppercut'], [0.44, 'stance']], dur: 0.44, active: [0.07, 0.17], limb: 'ff', dmg: 14, kb: 260, stun: 0.5, knockdown: true, launch: -780, lunge: 110 },
  jumpkick: { active: [0.05, 9], limb: 'fs', dmg: 12, kb: 360, stun: 0.42 },
};
// Special-move hits (special: true = they don't build the attacker's meter)
const SP = {
  dash:     { limb: 'ff', dmg: 17, kb: 520, stun: 0.5, knockdown: true, special: true },
  teleport: { limb: 'fs', dmg: 16, kb: 430, stun: 0.5, knockdown: true, special: true },
  spin:     { limb: 'fs', dmg: 5, kb: 140, stun: 0.32, special: true },
  spinEnd:  { limb: 'fs', dmg: 7, kb: 380, stun: 0.4, knockdown: true, special: true },
  fireball: { dmg: 15, kb: 380, stun: 0.45, special: true },
  ice:      { dmg: 11, kb: 150, stun: 1.3, freeze: 1.3, special: true },
  wave:     { dmg: 14, kb: 420, stun: 0.5, knockdown: true, special: true },
  orb:      { dmg: 8, kb: 260, stun: 0.4, special: true },
  spike:    { dmg: 11, kb: 300, stun: 0.5, knockdown: true, launch: -720, special: true },
  venom:    { dmg: 9, kb: 200, stun: 0.4, poison: 3.5, special: true },
  chi:      { dmg: 18, kb: 640, stun: 0.5, knockdown: true, launch: -520, special: true },
  star:     { dmg: 7, kb: 240, stun: 0.42, special: true },
  slash:    { dmg: 19, kb: 380, stun: 0.55, knockdown: true, special: true },
  barrage:  { limb: 'ff', dmg: 2.2, kb: 15, stun: 0.35, special: true },
  barrage2: { limb: 'bf', dmg: 2.2, kb: 15, stun: 0.35, special: true },
  barrageEnd: { limb: 'bf', dmg: 8, kb: 300, stun: 0.5, knockdown: true, launch: -820, special: true },
  boom:     { dmg: 8, kb: 50, stun: 0.5, special: true },
  counter:  { dmg: 20, kb: 560, stun: 0.55, knockdown: true, launch: -600, special: true },
  twister:  { dmg: 4, kb: 40, stun: 0.4, special: true },
  twisterEnd: { dmg: 8, kb: 260, stun: 0.5, knockdown: true, launch: -900, special: true },
  roll:     { dmg: 4.2, kb: 150, stun: 0.38, special: true },
  rollEnd:  { dmg: 9, kb: 460, stun: 0.5, knockdown: true, launch: -640, special: true },
  thorn:    { dmg: 12, kb: 40, stun: 1.15, special: true },
  breath:   { dmg: 2.6, kb: 70, stun: 0.3, special: true },
  sonic:    { dmg: 12, kb: 420, stun: 0.5, special: true },
  quake:    { dmg: 13, kb: 320, stun: 0.5, knockdown: true, launch: -460, special: true },
  meteor:   { dmg: 16, kb: 380, stun: 0.5, knockdown: true, launch: -520, special: true },
  magnet:   { dmg: 15, kb: 460, stun: 0.5, knockdown: true, launch: -420, special: true },
  petal:    { dmg: 3.2, kb: 60, stun: 0.32, special: true },
  petalEnd: { dmg: 9, kb: 380, stun: 0.5, knockdown: true, launch: -600, special: true },
  glitch:   { dmg: 6, kb: 120, stun: 0.45, special: true },
  glitchEnd: { dmg: 9, kb: 420, stun: 0.5, knockdown: true, special: true },
  rocket:   { dmg: 16, kb: 520, stun: 0.5, knockdown: true, launch: -700, special: true },
  howl:     { dmg: 2, kb: 0, stun: 0.95, special: true },
  bite:     { dmg: 15, kb: 480, stun: 0.5, knockdown: true, launch: -520, special: true },
  bloom:    { dmg: 11, kb: 520, stun: 0.5, knockdown: true, launch: -560, special: true },
  hook:     { dmg: 13, kb: 420, stun: 0.5, knockdown: true, launch: -480, special: true },
  drop:     { dmg: 5, kb: 160, stun: 0.4, special: true },
  dropEnd:  { dmg: 10, kb: 560, stun: 0.5, knockdown: true, launch: -620, special: true },
};

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------
const ROSTER = [
  { name: 'ACE', style: 'All-rounder', color: '#2d78f0', dark: '#19469f', alt: ['#5fd16b', '#2f8a3a'], accent: '#ff4b4b', acc: 'cap',
    sc: 1, line: 1, stats: { pow: 1, spd: 1.05, def: 1, jmp: 1.05 }, bars: [3, 4, 3, 4],
    special: 'spin', spName: 'CYCLONE KICK', spDesc: 'Spinning multi-hit kick that drives forward' },
  { name: 'BLAZE', style: 'Fire brawler', color: '#e63737', dark: '#961e23', alt: ['#ff8a3d', '#b4531c'], accent: '#ffcf3a', acc: 'headband',
    sc: 1, line: 1, stats: { pow: 1.1, spd: 1, def: 1, jmp: 1 }, bars: [4, 3, 3, 3],
    special: 'fireball', spName: 'INFERNO BALL', spDesc: 'Hurls a blazing fireball across the arena' },
  { name: 'VOLT', style: 'Speedster', color: '#f5c518', dark: '#a8840a', alt: ['#ff9de2', '#b0508f'], accent: '#fff1a0', acc: 'spiky',
    sc: 0.97, line: 1, stats: { pow: 0.9, spd: 1.25, def: 1.1, jmp: 1.1 }, bars: [2, 5, 2, 4],
    special: 'dash', spName: 'THUNDER RUSH', spDesc: 'Lightning-fast dash punch that knocks down' },
  { name: 'TITAN', style: 'Heavy hitter', color: '#8a5cd6', dark: '#563596', alt: ['#5a8f3c', '#355e1f'], accent: '#3a2a1a', acc: 'beard',
    sc: 1.15, line: 1.4, stats: { pow: 1.3, spd: 0.8, def: 0.75, jmp: 0.88 }, bars: [5, 1, 5, 2],
    special: 'slam', spName: 'QUAKE SLAM', spDesc: 'Leaps and smashes the ground — shockwaves both ways' },
  { name: 'SHADOW', style: 'Ninja', color: '#6b6b8c', dark: '#34344a', alt: ['#8b8fa3', '#555a6e'], accent: '#e8414f', acc: 'mask',
    sc: 0.95, line: 0.95, stats: { pow: 0.95, spd: 1.2, def: 1.12, jmp: 1.22 }, bars: [3, 5, 2, 5],
    special: 'teleport', spName: 'PHANTOM STEP', spDesc: 'Vanishes, reappears behind the foe and kicks' },
  { name: 'FROST', style: 'Ice controller', color: '#3cc8e6', dark: '#1f7f96', alt: ['#b6a2ff', '#6e5bc0'], accent: '#e8fbff', acc: 'ice',
    sc: 1, line: 1, stats: { pow: 1, spd: 0.95, def: 0.95, jmp: 1 }, bars: [3, 3, 4, 3],
    special: 'ice', spName: 'GLACIER SHOT', spDesc: 'Ice blast that freezes the opponent solid' },
  { name: 'VIPER', style: 'Poison striker', color: '#43c463', dark: '#257a3b', alt: ['#c9d63a', '#7f8a1e'], accent: '#7b2fd0', acc: 'hood',
    sc: 0.97, line: 1, stats: { pow: 0.95, spd: 1.12, def: 1.05, jmp: 1.05 }, bars: [3, 4, 2, 4],
    special: 'venom', spName: 'VENOM SPIT', spDesc: 'Toxic glob that keeps poisoning the foe' },
  { name: 'KAI', style: 'Monk', color: '#ff9a2e', dark: '#b05e14', alt: ['#e3d7c3', '#958a76'], accent: '#5a2a0a', acc: 'bun',
    sc: 1.02, line: 1.1, stats: { pow: 1.08, spd: 0.98, def: 0.9, jmp: 1 }, bars: [4, 3, 4, 3],
    special: 'palm', spName: 'CHI PALM', spDesc: 'Close-range spirit blast that sends foes flying' },
  { name: 'NOVA', style: 'Star mage', color: '#ff5fb7', dark: '#a52f6d', alt: ['#8a86ff', '#4844b8'], accent: '#fff07a', acc: 'tiara',
    sc: 0.96, line: 1, stats: { pow: 0.95, spd: 1, def: 1.05, jmp: 1.12 }, bars: [3, 3, 2, 5],
    special: 'meteor', spName: 'STARFALL', spDesc: 'Calls three falling stars down on the foe' },
  { name: 'RONIN', style: 'Swordsman', color: '#2bb3a0', dark: '#15705f', alt: ['#d0a52a', '#8a6b12'], accent: '#d9b36a', acc: 'kasa',
    sc: 1.03, line: 1.1, stats: { pow: 1.12, spd: 1.02, def: 1, jmp: 0.95 }, bars: [4, 4, 3, 2],
    special: 'slash', spName: 'IAI SLASH', spDesc: 'Dashes straight through the foe — the cut lands after' },
  { name: 'MARLON', style: 'Boxer', color: '#a8683a', dark: '#5f3a1e', alt: ['#e2c044', '#9a7f1e'], accent: '#e53935', acc: 'headgear',
    sc: 1.05, line: 1.15, stats: { pow: 1.15, spd: 1.05, def: 0.95, jmp: 0.9 }, bars: [5, 3, 3, 2],
    special: 'barrage', spName: 'KNOCKOUT RUSH', spDesc: 'A storm of punches finished by a huge haymaker' },
  { name: 'JEFFREY', style: 'Trickster', color: '#a3e635', dark: '#5f8a1a', alt: ['#38d0ff', '#1a7f9e'], accent: '#151515', acc: 'shades',
    sc: 0.98, line: 1, stats: { pow: 0.95, spd: 1.1, def: 1.05, jmp: 1.1 }, bars: [3, 4, 2, 4],
    special: 'boom', spName: 'BOOMERANG', spDesc: 'Hits on the way out — and again on the way back' },
  { name: 'CEMMER', style: 'Guardian', color: '#c2185b', dark: '#7a0e38', alt: ['#9fa8da', '#5c6bc0'], accent: '#cfd8dc', acc: 'helmet',
    sc: 1.08, line: 1.25, stats: { pow: 1, spd: 0.9, def: 0.82, jmp: 0.9 }, bars: [3, 2, 5, 2],
    special: 'counter', spName: 'IRON COUNTER', spDesc: 'Raises a shield — strike it and get struck back hard' },
  { name: 'MATTHEW', style: 'Wind dancer', color: '#e3e7ee', dark: '#8a96a8', alt: ['#ffb74d', '#b07a2a'], accent: '#00d8ff', acc: 'scarf',
    sc: 0.97, line: 1, stats: { pow: 0.95, spd: 1.15, def: 1.05, jmp: 1.18 }, bars: [3, 4, 2, 5],
    special: 'tornado', spName: 'CYCLONE GALE', spDesc: 'A slow tornado that traps foes and flings them up' },
  { name: 'ROCCO', style: 'Bruiser', color: '#46566b', dark: '#27313f', alt: ['#c0763a', '#7a4620'], accent: '#ff7043', acc: 'mohawk',
    sc: 1.12, line: 1.3, stats: { pow: 1.2, spd: 0.88, def: 0.8, jmp: 0.9 }, bars: [5, 2, 4, 2],
    special: 'roll', spName: 'WRECKING BALL', spDesc: 'Curls up and rolls through the foe — four crushing hits' },
  { name: 'IVY', style: 'Nature witch', color: '#6a9f3a', dark: '#3d6420', alt: ['#b388ff', '#6a4fb0'], accent: '#ff80ab', acc: 'flower',
    sc: 0.96, line: 1, stats: { pow: 0.95, spd: 1.05, def: 1.05, jmp: 1.1 }, bars: [3, 4, 2, 4],
    special: 'thorns', spName: 'THORN SNARE', spDesc: 'Thorns burst up under the foe and root them in place' },
  { name: 'DRAKE', style: 'Dragon knight', color: '#8e2a1e', dark: '#561510', alt: ['#2e6b8e', '#173f57'], accent: '#ffb300', acc: 'horns',
    sc: 1.06, line: 1.2, stats: { pow: 1.1, spd: 0.95, def: 0.92, jmp: 1 }, bars: [4, 3, 4, 3],
    special: 'flame', spName: 'DRAGON BREATH', spDesc: 'A roaring stream of fire that burns again and again' },
  { name: 'ECHO', style: 'Sonic DJ', color: '#3949ab', dark: '#1f2a6e', alt: ['#ff6e40', '#a8401f'], accent: '#00e5ff', acc: 'headphones',
    sc: 0.98, line: 1, stats: { pow: 1, spd: 1.08, def: 1.02, jmp: 1.08 }, bars: [3, 4, 3, 4],
    special: 'sonic', spName: 'SONIC BOOM', spDesc: 'A thunder clap — sound waves blast out both ways' },
  { name: 'BRUNO', style: 'Earthshaker', color: '#b5651d', dark: '#6e3b0f', alt: ['#5c6f7b', '#34424b'], accent: '#d7b46a', acc: 'cowboy',
    sc: 1.1, line: 1.3, stats: { pow: 1.15, spd: 0.9, def: 0.85, jmp: 0.92 }, bars: [5, 2, 4, 2],
    special: 'quake', spName: 'EARTHQUAKE', spDesc: 'Stomps the ground — the quake floors every foe nearby' },
  { name: 'LUNA', style: 'Moon oracle', color: '#9fa8da', dark: '#5c6bc0', alt: ['#f48fb1', '#ad5a7a'], accent: '#fff59d', acc: 'crescent',
    sc: 0.95, line: 1, stats: { pow: 0.95, spd: 1.08, def: 1.06, jmp: 1.15 }, bars: [3, 4, 2, 5],
    special: 'meteor', spName: 'MOONFALL', spDesc: 'Calls a meteor down from the sky onto the foe' },
  { name: 'MAGNUS', style: 'Magnet master', color: '#c62828', dark: '#7f1515', alt: ['#78909c', '#455a64'], accent: '#cfd8dc', acc: 'magnet',
    sc: 1.05, line: 1.15, stats: { pow: 1.1, spd: 0.95, def: 0.9, jmp: 0.95 }, bars: [4, 3, 4, 2],
    special: 'magnet', spName: 'MAGNET PULL', spDesc: 'Drags every foe in close, then smashes them away' },
  { name: 'ROSE', style: 'Petal dancer', color: '#ec407a', dark: '#ad1457', alt: ['#ffb74d', '#c77800'], accent: '#e53935', acc: 'rose',
    sc: 0.95, line: 1, stats: { pow: 0.95, spd: 1.12, def: 1.06, jmp: 1.1 }, bars: [3, 5, 2, 4],
    special: 'petals', spName: 'PETAL STORM', spDesc: 'A whirl of razor petals hits everyone close' },
  { name: 'GLITCH', style: 'Hacker', color: '#00bfa5', dark: '#00695c', alt: ['#d500f9', '#7b1fa2'], accent: '#00e5ff', acc: 'glitch',
    sc: 0.98, line: 1, stats: { pow: 1, spd: 1.1, def: 1, jmp: 1.05 }, bars: [3, 5, 3, 3],
    special: 'glitch', spName: 'GLITCH STRIKE', spDesc: 'Teleports around the foe for three quick hits' },
  { name: 'ASTRO', style: 'Space cadet', color: '#eceff1', dark: '#90a4ae', alt: ['#ffca28', '#c79a00'], accent: '#ff7043', acc: 'astro',
    sc: 1, line: 1.1, stats: { pow: 1.05, spd: 1, def: 0.97, jmp: 1.2 }, bars: [4, 3, 3, 5],
    special: 'rocket', spName: 'ROCKET RIDE', spDesc: 'Blasts forward on a jetpack and explodes on hit' },
  { name: 'FANG', style: 'Wild wolf', color: '#6d4c41', dark: '#3e2723', alt: ['#90a4ae', '#546e7a'], accent: '#ffca28', acc: 'wolf',
    sc: 1.03, line: 1.1, stats: { pow: 1.08, spd: 1.08, def: 0.94, jmp: 1.05 }, bars: [4, 4, 2, 3],
    special: 'howl', spName: 'MOON HOWL', spDesc: 'A howl that freezes foes in fear, then a savage lunge' },
  { name: 'SAGE', style: 'Forest healer', color: '#7cb342', dark: '#33691e', alt: ['#ba68c8', '#7b1fa2'], accent: '#fff59d', acc: 'leafcrown',
    sc: 0.98, line: 1, stats: { pow: 0.92, spd: 1, def: 1.12, jmp: 1 }, bars: [2, 3, 5, 3],
    special: 'bloom', spName: 'NATURE BLOOM', spDesc: 'Heals a chunk of health, then bursts foes away' },
  { name: 'KUSARI', style: 'Chain ninja', color: '#455a64', dark: '#263238', alt: ['#8d6e63', '#4e342e'], accent: '#b0bec5', acc: 'chainwrap',
    sc: 0.97, line: 1, stats: { pow: 1, spd: 1.12, def: 0.95, jmp: 1.1 }, bars: [3, 5, 2, 4],
    special: 'hook', spName: 'CHAIN HOOK', spDesc: 'Throws a chain across the stage and yanks the foe in' },
  { name: 'REMIX', style: 'Beat DJ', color: '#ffb300', dark: '#c67c00', alt: ['#00e676', '#00a152'], accent: '#ff4081', acc: 'dj',
    sc: 1, line: 1, stats: { pow: 1, spd: 1.03, def: 1, jmp: 1.02 }, bars: [3, 4, 3, 3],
    special: 'drop', spName: 'BASS DROP', spDesc: 'Three booming sound rings, each one bigger' },
];
const BAR_NAMES = ['POWER', 'SPEED', 'DEFENSE', 'JUMP'];

// The story-mode boss (not playable)
const BOSS = {
  name: 'VOID KING', style: 'Ruler of the Rift', color: '#4a2a7e', dark: '#26134a', alt: ['#4a2a7e', '#26134a'], accent: '#ffcf3a', acc: 'crown',
  sc: 1.5, line: 1.45, stats: { pow: 0.85, spd: 0.85, def: 0.62, jmp: 0.9 }, bars: [5, 2, 5, 1],
  special: 'none', spName: 'VOID STORM', spDesc: '', boss: true,
};

// ---------------------------------------------------------------------------
// Story mode script
// ---------------------------------------------------------------------------
const STORY = {
  // opponents: picked fresh for every story run (see pickStoryOpponents), so every fighter shows up over time
  chapters: [
    { title: 'CANYON AT DUSK', stage: 'SUNSET CANYON', diff: 'EASY' },
    { title: 'TEMPLE OF PETALS', stage: 'BAMBOO TEMPLE', diff: 'EASY' },
    { title: 'NEON NIGHTMARE', stage: 'NEON CITY', diff: 'NORMAL' },
    { title: 'SANDS OF SORROW', stage: 'DESERT RUINS', diff: 'NORMAL' },
    { title: 'THE FROZEN PEAK', stage: 'SNOW PEAK', diff: 'NORMAL' },
    { title: 'THE DROWNED REEF', stage: 'CORAL REEF', diff: 'NORMAL' },
    { title: 'STORM OVER THE HARBOR', stage: 'STORM HARBOR', diff: 'HARD' },
    { title: 'HEART OF THE FORGE', stage: 'MAGMA FORGE', diff: 'HARD' },
  ],
  possessed: {
    ACE: 'The Void sees everything... Join us, or fall!',
    BLAZE: 'My fire burns purple now. Feel it!',
    VOLT: 'Too slow! The Void made me faster than ever!',
    TITAN: 'The Void King commands. TITAN obeys.',
    SHADOW: 'You cannot escape the darkness. I AM the darkness.',
    FROST: 'Your heart will freeze... just like mine did.',
    VIPER: 'The Void\'s venom runs in my veins now... soon it will run in yours.',
    KAI: 'My mind was once calm. Now there is only... hunger.',
    NOVA: 'The stars have gone dark. Let me show you how dark!',
    RONIN: 'My blade serves the Void King now. Draw yours.',
    MARLON: 'Ding ding! Round one — and the Void is in MY corner!',
    JEFFREY: 'Heh... the Void taught me some new tricks. Catch!',
    CEMMER: 'My shield guards the Void King now. You shall not pass!',
    MATTHEW: 'The wind whispers his name... and it howls for you!',
    ROCCO: 'Nothing stops a rolling stone... and the Void keeps me rolling!',
    IVY: 'My garden grows thorns for you now. Stay... forever.',
    DRAKE: 'The dragon inside me answers to the Void King now. BURN!',
    ECHO: 'Turn it up! The Void\'s beat is the only beat I hear!',
    BRUNO: 'The ground shakes for the Void King now. Feel it crack!',
    LUNA: 'The moon has gone dark... and it falls on you tonight.',
    MAGNUS: 'You cannot escape the pull of the Void!',
    ROSE: 'Every petal is a blade now. Dance with me!',
    GLITCH: 'ERROR... ERROR... the Void rewrote my code!',
    ASTRO: 'I flew too close to the Rift... now I serve it.',
    FANG: 'The Void moon is full... and I am HUNGRY.',
    SAGE: 'The forest is withered. The Void is all that grows now.',
    KUSARI: 'My chain is bound to the Void. You cannot run.',
    REMIX: 'The Void dropped the beat... and now it drops YOU.',
  },
  replies: ['Snap out of it! I don\'t want to hurt you!', 'I know you\'re still in there. Let\'s go!',
            'Hang on — I\'ll break the spell!', 'Remember our showdowns? Fight it!',
            'Your friends are waiting for you. Wake up!', 'I won\'t leave anyone behind!',
            'Almost there... just hold on!', 'One more friend to save. Fight me!'],
  // after each win, the freed friend gives a tip for the boss fight
  freed: ['Ugh... my head. Thank you! The Void King grows stronger with every spirit he steals — hurry!',
          'His shadow orbs fly high and low. Duck the high ones, jump over the low ones!',
          'Watch the ground. When it glows red, MOVE — spikes erupt there!',
          'He vanishes into the sky before he strikes. Keep moving, then punish him when he lands!',
          'I felt him draining my strength... He grows weaker every time one of us breaks free!',
          'At half health he ROARS and goes wild. Stay calm and keep blocking his combos.',
          'Save your special meter for him — only a special move can knock the Void King down!',
          'We\'re all free now... Go! Finish him for all of us!'],
};
const stagePer = n => n > 24 ? 9 : n > 12 ? 8 : n > 10 ? 6 : n > 8 ? 5 : 4;
const pickStage = i => { const l = visibleStages(); return l[i] || l[Math.floor(Math.random() * l.length)]; };   // past the end = RANDOM
const stageByName = n => STAGES.find(s => s.name === n) || STAGES[0];
// pick the possessed friends for a story run: half from the newest fighters, the rest from everyone else, in random order
function pickStoryOpponents(me) {
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const n = STORY.chapters.length, others = ROSTER.map((_, i) => i).filter(i => i !== me);
  const fresh = shuffle(others.filter(i => i >= 6)).slice(0, Math.ceil(n / 2));
  const rest = shuffle(others.filter(i => !fresh.includes(i))).slice(0, n - fresh.length);
  return shuffle([...fresh, ...rest]);
}
const SAVE_KEY = 'stickman-showdown-save';
function loadSave() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } }
function writeSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* storage may be unavailable */ } }
const save = loadSave();
save.cleared = Array.isArray(save.cleared) ? save.cleared : [];

const lerp = (a, b, u) => a + (b - a) * u;
const ease = u => u * u * (3 - 2 * u);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// lighten (amt > 0) or darken (amt < 0) a #rrggbb colour
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16), ch = [n >> 16, (n >> 8) & 255, n & 255]
    .map(v => Math.round(amt > 0 ? v + (255 - v) * amt : v * (1 + amt)));
  return '#' + ch.map(v => v.toString(16).padStart(2, '0')).join('');
}
const lerpPose = (a, b, u) => { const o = {}; for (const k of KEYS) o[k] = lerp(a[k], b[k], u); return o; };

function sampleKeys(keys, t) {
  if (t <= keys[0][0]) return { ...POSES[keys[0][1]] };
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, p0] = keys[i], [t1, p1] = keys[i + 1];
    if (t <= t1) return lerpPose(POSES[p0], POSES[p1], ease((t - t0) / (t1 - t0)));
  }
  return { ...POSES[keys[keys.length - 1][1]] };
}
function idlePose(name, clock) {
  const o = { ...POSES[name] }, w = Math.sin(clock * 2 * Math.PI * 1.6);
  o.t += 2 * w; o.fth += 4 * w; o.fsh -= 4 * w; o.bth -= 3 * w; o.bsh -= 6 * w; o.fu += 3 * w;
  return o;
}

function skeleton(p, x, air, f, sc = 1, gy = GROUND) {
  const d = (a, up) => { const r = a * Math.PI / 180; return [f * Math.sin(r), up ? -Math.cos(r) : Math.cos(r)]; };
  const add = (a, v, l) => [a[0] + v[0] * l * sc, a[1] + v[1] * l * sc];
  const hip = [0, 0], td = d(p.t, true);
  const s = { hip, neck: add(hip, td, L.torso) };
  s.head = add(s.neck, td, L.head + 3);
  s.sh = add(hip, td, L.torso - 8);
  s.fe = add(s.sh, d(p.fu), L.ua); s.ff = add(s.fe, d(p.ff), L.fa);
  s.be = add(s.sh, d(p.bu), L.ua); s.bf = add(s.be, d(p.bf), L.fa);
  s.fk = add(hip, d(p.fth), L.th); s.fs = add(s.fk, d(p.fsh), L.sh);
  s.bk = add(hip, d(p.bth), L.th); s.bs = add(s.bk, d(p.bsh), L.sh);
  let low = s.head[1] + L.head * sc;
  for (const k in s) if (k !== 'head') low = Math.max(low, s[k][1]);
  const hy = gy - low - air;
  for (const k in s) s[k] = [s[k][0] + x, s[k][1] + hy];
  return s;
}

function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const u = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(p[0] - a[0] - dx * u, p[1] - a[1] - dy * u);
}

// ---------------------------------------------------------------------------
// Sound (synthesised with Web Audio, no files needed)
// ---------------------------------------------------------------------------
let actx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
let muted = false, musicOn = true;
const MUSIC_VOL = 0.34;
function initAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  actx = new AC();
  master = actx.createGain(); master.gain.value = 0.6; master.connect(actx.destination);
  sfxBus = actx.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
  musicBus = actx.createGain(); musicBus.gain.value = MUSIC_VOL; musicBus.connect(master);
  noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  music.sync();
}
function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.6, actx.currentTime, 0.02); }

// Leaving the game (home button, other app, other tab, screen locked, page closed): silence everything
// and pause a local fight; the sound comes back when the game is on screen again.
function audioAway() {
  if (actx) {
    // three locks, because phones differ: volume to zero now, stop the music clock, then freeze the audio engine
    master.gain.cancelScheduledValues(actx.currentTime); master.gain.setValueAtTime(0, actx.currentTime);
    clearInterval(music.timer); music.timer = null; music.track = null;
    if (actx.state === 'running') actx.suspend().catch(() => {});
  }
  held.clear();
  if (typeof game !== 'undefined' && game.screen === 'fight' && !net.role && game.phase === 'fight' && !game.paused) {
    game.paused = true; game.showGuide = false; music.duck(true);
  }
}
function audioBack() {
  if (!actx || document.hidden) return;
  const go = () => { master.gain.setValueAtTime(muted ? 0 : 0.6, actx.currentTime); music.sync(); };
  if (actx.state === 'suspended') actx.resume().then(go, () => {}); else go();
}
document.addEventListener('visibilitychange', () => document.hidden ? audioAway() : audioBack());
addEventListener('pagehide', audioAway);
addEventListener('pageshow', audioBack);
addEventListener('freeze', audioAway);
addEventListener('resume', audioBack);
// on a phone, the window losing focus means another app or the notification shade took over
addEventListener('blur', () => { if (isTouch) audioAway(); });
addEventListener('focus', () => { if (isTouch) audioBack(); });

// music on/off is remembered between visits
try { if (localStorage.getItem('stickman-music') === 'off') musicOn = false; } catch (e) {}
function setMusic(on) { musicOn = on; music.sync(); try { localStorage.setItem('stickman-music', on ? 'on' : 'off'); } catch (e) {} }

// One oscillator note. o = {freq, t, dur, peak, type, freq2, cutoff, attack, dest}
function voice(o) {
  if (!actx) return;
  const t = o.t ?? actx.currentTime, osc = actx.createOscillator(), g = actx.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.freq, t);
  if (o.freq2) osc.frequency.exponentialRampToValueAtTime(o.freq2, t + o.dur);
  let node = osc;
  if (o.cutoff) { const f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cutoff; osc.connect(f); node = f; }
  const a = o.attack || 0.006;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(o.dur, a + 0.02));
  node.connect(g).connect(o.dest || sfxBus);
  osc.start(t); osc.stop(t + o.dur + 0.05);
}
// One filtered-noise burst. o = {freq, t, dur, peak, type, q, freq2, dest}
function noiseV(o) {
  if (!actx) return;
  const t = o.t ?? actx.currentTime, src = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  src.buffer = noiseBuf; src.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
  f.frequency.setValueAtTime(o.freq, t);
  if (o.freq2) f.frequency.exponentialRampToValueAtTime(o.freq2, t + o.dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(o.peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(f).connect(g).connect(o.dest || sfxBus);
  src.start(t, Math.random() * 0.5); src.stop(t + o.dur + 0.05);
}
const noise = (dur, freq, peak, type = 'bandpass', q = 1, freq2) => noiseV({ dur, freq, peak, type, q, freq2 });
const tone = (freq, dur, peak, type = 'sine', freq2) => voice({ freq, dur, peak, type, freq2 });
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

const sfx = {
  whoosh: () => noise(0.14, 500, 0.10, 'bandpass', 2, 2200),
  hit: d => {
    noise(0.12, 1200, 0.5, 'bandpass', 0.8); tone(160, 0.14, 0.5, 'sine', 50);
    noise(0.05, 4000, 0.18, 'highpass');
    if (d > 12) { tone(90, 0.3, 0.45, 'triangle', 40); noise(0.25, 300, 0.3, 'lowpass'); }
  },
  block: () => { noise(0.05, 3500, 0.3, 'highpass', 1); tone(900, 0.05, 0.1, 'square', 600); tone(1400, 0.08, 0.05, 'triangle'); },
  jump: () => tone(260, 0.14, 0.07, 'square', 620),
  land: () => noise(0.08, 300, 0.25, 'lowpass', 1),
  thud: () => { tone(90, 0.25, 0.6, 'sine', 40); noise(0.15, 400, 0.3, 'lowpass'); },
  ko: () => { tone(220, 0.9, 0.25, 'sawtooth', 55); tone(110, 1.0, 0.3, 'square', 40); noise(0.8, 200, 0.3, 'lowpass'); },
  bell: () => { tone(1250, 0.8, 0.18, 'sine'); tone(1870, 0.6, 0.08, 'sine'); },
  fight: () => { for (const m of [57, 64, 69, 72]) voice({ freq: mtof(m), dur: 0.55, peak: 0.07, type: 'sawtooth', cutoff: 2400 }); noise(0.3, 900, 0.2, 'bandpass', 0.6, 3000); },
  combo: n => { tone(500 + n * 110, 0.09, 0.09, 'square'); tone(750 + n * 165, 0.12, 0.06, 'triangle'); },
  tick: () => tone(1100, 0.05, 0.08, 'square'),
  blip: () => tone(700, 0.06, 0.12, 'square'),
  select: () => tone(500, 0.1, 0.14, 'square', 950),
  lock: () => { tone(660, 0.08, 0.12, 'square'); voice({ freq: 990, t: actx && actx.currentTime + 0.08, dur: 0.18, peak: 0.12, type: 'square' }); },
  perfect: () => [72, 76, 79, 84, 88].forEach((m, i) => voice({ freq: mtof(m), t: actx && actx.currentTime + i * 0.07, dur: 0.25, peak: 0.08, type: 'triangle' })),
  ready: () => { tone(880, 0.08, 0.08, 'triangle'); voice({ freq: 1320, t: actx && actx.currentTime + 0.08, dur: 0.14, peak: 0.08, type: 'triangle' }); },
  super: () => { tone(200, 0.4, 0.12, 'sawtooth', 1200); noise(0.4, 400, 0.2, 'bandpass', 1, 4000); for (const m of [69, 76, 81]) voice({ freq: mtof(m), dur: 0.5, peak: 0.05, type: 'square', cutoff: 3000 }); },
  fireball: () => { noise(0.5, 700, 0.3, 'lowpass', 1, 200); tone(220, 0.35, 0.15, 'sawtooth', 70); },
  ice: () => { tone(1700, 0.3, 0.08, 'triangle', 700); noise(0.3, 6000, 0.14, 'highpass'); },
  frozen: () => { tone(2400, 0.2, 0.06, 'triangle', 3200); noise(0.2, 7000, 0.1, 'highpass'); },
  zap: () => { noise(0.3, 3000, 0.25, 'bandpass', 2, 800); tone(900, 0.25, 0.08, 'sawtooth', 120); },
  poof: () => noise(0.3, 900, 0.3, 'lowpass', 1, 150),
  quake: () => { tone(70, 0.7, 0.7, 'sine', 28); noise(0.6, 250, 0.5, 'lowpass'); },
  shatter: () => { noise(0.25, 5000, 0.3, 'highpass'); tone(2100, 0.15, 0.06, 'triangle'); tone(2700, 0.12, 0.05, 'triangle'); },
  orb: () => { tone(320, 0.3, 0.12, 'sawtooth', 110); noise(0.25, 600, 0.15, 'lowpass', 1, 200); },
  rumble: () => { tone(55, 0.6, 0.35, 'sine', 40); noise(0.6, 180, 0.25, 'lowpass'); },
  spike: () => { noise(0.2, 3000, 0.35, 'highpass'); tone(400, 0.2, 0.15, 'square', 90); },
  roar: () => { tone(90, 1.3, 0.5, 'sawtooth', 38); tone(135, 1.2, 0.25, 'square', 50); noise(1.3, 300, 0.45, 'lowpass', 1, 90); },
  vanish: () => { noise(0.35, 2000, 0.2, 'bandpass', 2, 200); tone(900, 0.3, 0.06, 'triangle', 200); },
  type: () => tone(880 + Math.random() * 120, 0.02, 0.025, 'square'),
};

// ---------------------------------------------------------------------------
// Background music: a small step sequencer, synthesised live
// ---------------------------------------------------------------------------
const MB = () => musicBus;
const drum = {
  kick: (t, p = 0.9) => voice({ freq: 150, freq2: 42, t, dur: 0.2, peak: p, dest: MB() }),
  snare: (t, p = 0.32) => { noiseV({ freq: 1800, t, dur: 0.13, peak: p, q: 0.7, dest: MB() }); voice({ freq: 210, freq2: 140, t, dur: 0.08, peak: p * 0.6, type: 'triangle', dest: MB() }); },
  hat: (t, p = 0.06) => noiseV({ freq: 8000, t, dur: 0.035, peak: p, type: 'highpass', dest: MB() }),
};
const TRACKS = {
  title: {
    bpm: 96,
    prog: [[45, [57, 60, 64]], [41, [57, 60, 65]], [48, [55, 60, 64]], [43, [55, 59, 62]]],
    step(s, t, spb) {
      const bar = Math.floor(s / 16), i = s % 16, [root, ch] = this.prog[bar % 4];
      if (i === 0) for (const m of ch) voice({ freq: mtof(m), t, dur: spb * 16, peak: 0.045, type: 'triangle', attack: 0.4, cutoff: 1400, dest: MB() });
      if (i === 0 || i === 8) voice({ freq: mtof(root - 12), t, dur: spb * 7, peak: 0.3, type: 'sine', attack: 0.02, dest: MB() });
      if (i % 2 === 0) {
        const n = ch[[0, 1, 2, 1, 2, 1, 0, 2][(i / 2) % 8]] + 12;
        voice({ freq: mtof(n), t, dur: spb * 3, peak: 0.06, type: 'sine', dest: MB() });
        if (bar % 8 >= 4) voice({ freq: mtof(n + 12), t: t + spb, dur: spb * 2, peak: 0.025, type: 'triangle', dest: MB() });
      }
      if (bar % 8 >= 2) {
        if (i === 0 || i === 10) drum.kick(t, 0.55);
        if (i === 8) drum.snare(t, 0.16);
        if (i % 4 === 2) drum.hat(t, 0.04);
      }
    },
  },
  fight: {
    bpm: 140,
    prog: [[45, [57, 60, 64]], [45, [57, 60, 64]], [41, [53, 57, 60]], [43, [55, 59, 62]],
           [41, [53, 57, 60]], [43, [55, 59, 62]], [45, [57, 60, 64]], [40, [52, 56, 59]]],
    melody: [76, -1, 76, 79, -1, 76, 74, -1, 72, -1, 74, -1, 76, -1, -1, -1],
    step(s, t, spb) {
      const nt = m => mtof(m + music.tr);
      const bar = Math.floor(s / 16), i = s % 16, [root, ch] = this.prog[bar % 8], phrase = Math.floor(bar / 8) % 2;
      if (i % 4 === 0) drum.kick(t);
      if (i === 4 || i === 12) drum.snare(t);
      if (bar % 8 === 7 && i >= 12) drum.snare(t, 0.2 + (i - 12) * 0.05);
      drum.hat(t, i % 2 ? 0.07 : 0.03);
      if (i % 2 === 0) voice({ freq: nt(root - 12 + (i % 4 === 2 ? 12 : 0)), t, dur: spb * 1.7, peak: 0.28, type: 'sawtooth', cutoff: 800, dest: MB() });
      if (i === 0 || i === 6 || i === 10) for (const m of ch) voice({ freq: nt(m), t, dur: spb * 1.5, peak: 0.035, type: 'sawtooth', cutoff: 1800, dest: MB() });
      const n = ch[[0, 1, 2, 1][i % 4]] + 12 + (i >= 8 ? 12 : 0);
      voice({ freq: nt(n), t, dur: spb * 0.8, peak: 0.035, type: 'square', cutoff: 3000, dest: MB() });
      if (phrase === 1 && bar % 4 < 2) {
        const m = this.melody[i];
        if (m > 0) voice({ freq: nt(m - (bar % 2 ? 2 : 0)), t, dur: spb * 1.8, peak: 0.07, type: 'square', cutoff: 2600, dest: MB() });
      }
    },
  },
};
// ominous boss theme (A phrygian: Am Bb F E); speeds up when the boss enrages
TRACKS.boss = {
  bpm: 156,
  prog: [[45, [57, 60, 64]], [46, [58, 62, 65]], [41, [53, 57, 60]], [40, [52, 56, 59]]],
  motif: [69, -1, 70, -1, 69, -1, 63, -1, 64, -1, -1, 63, 64, -1, 70, 69],
  step(s, t, spb) {
    const bar = Math.floor(s / 16), i = s % 16, [root, ch] = this.prog[bar % 4], hot = (music.bpm || this.bpm) > 165;
    if ([0, 3, 6, 8, 11, 14].includes(i)) drum.kick(t, 0.95);
    if (i === 4 || i === 12) drum.snare(t, 0.36);
    if (bar % 4 === 3 && i >= 8 && i % 2 === 0) voice({ freq: 160 - (i - 8) * 12, freq2: 60, t, dur: 0.18, peak: 0.4, dest: MB() });   // toms
    drum.hat(t, i % 4 === 2 ? 0.08 : 0.035);
    voice({ freq: mtof(root - 12 + (i % 4 === 3 ? 12 : 0)), t, dur: spb * 0.9, peak: 0.24, type: 'sawtooth', cutoff: 650, dest: MB() });
    if (i === 0 || i === 8) for (const m of ch) voice({ freq: mtof(m - 12), t, dur: spb * 6, peak: 0.04, type: 'sawtooth', cutoff: 1200, attack: 0.05, dest: MB() });
    if (bar % 2 === 1 || hot) { const m = this.motif[i]; if (m > 0) voice({ freq: mtof(m), t, dur: spb * 1.6, peak: 0.065, type: 'square', cutoff: 2200, dest: MB() }); }
    if (hot) voice({ freq: mtof(ch[i % 3] + 24), t, dur: spb * 0.6, peak: 0.03, type: 'square', cutoff: 3500, dest: MB() });
  },
};
const music = {
  want: null, track: null, step: 0, next: 0, timer: null, tr: 0, bpm: null,
  play(name) { this.want = name; this.sync(); },
  sync() {
    if (!actx) return;
    const name = musicOn ? this.want : null;
    if (name === this.track) return;
    this.track = name; this.step = 0; this.next = actx.currentTime + 0.1;
    musicBus.gain.cancelScheduledValues(actx.currentTime);
    musicBus.gain.setValueAtTime(MUSIC_VOL, actx.currentTime);
    if (!this.timer) this.timer = setInterval(() => this.tick(), 25);
  },
  tick() {
    if (!this.track || !actx || document.hidden) return;
    const T = TRACKS[this.track], spb = 60 / ((this.track !== 'title' && this.bpm) || T.bpm) / 4;
    while (this.next < actx.currentTime + 0.15) { T.step(this.step, this.next, spb); this.step++; this.next += spb; }
  },
  duck(on) { if (musicBus) musicBus.gain.setTargetAtTime(on ? MUSIC_VOL * 0.3 : MUSIC_VOL, actx.currentTime, 0.1); },
  jingle(win) {
    if (!actx) return;
    const t = actx.currentTime + 0.05;
    const notes = win ? [[67, 0], [72, 0.12], [76, 0.24], [79, 0.36], [84, 0.5]] : [[64, 0], [63, 0.3], [62, 0.6], [57, 0.95]];
    for (const [m, dt] of notes) voice({ freq: mtof(m), t: t + dt, dur: win ? 0.3 : 0.5, peak: 0.12, type: 'square', cutoff: 2600, dest: musicBus });
    const last = notes[notes.length - 1][1];
    for (const m of win ? [60, 64, 67, 72] : [45, 52, 57, 60]) voice({ freq: mtof(m), t: t + last, dur: 1.4, peak: 0.06, type: 'sawtooth', cutoff: 1600, attack: 0.03, dest: musicBus });
    if (win) { drum.kick(t + last); drum.snare(t + last, 0.25); }
  },
};

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
const held = new Set(), pressed = new Set();
const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab']);
addEventListener('keydown', e => {
  if (GAME_KEYS.has(e.code)) e.preventDefault();
  initAudio();
  if (isTouch && (GAME_KEYS.has(e.code) || e.code.startsWith('Key') || e.code === 'Enter')) { isTouch = false; touchUI.classList.remove('on'); }
  if (typeof game !== 'undefined' && game.screen === 'controls' && game.ctl.wait) {   // waiting for a new key
    e.preventDefault();
    if (!e.repeat) game.captureKey(e.code);
    return;
  }
  if (!e.repeat) pressed.add(e.code);
  held.add(e.code);
});
addEventListener('keyup', e => held.delete(e.code));
addEventListener('blur', () => held.clear());

for (const b of touchUI.querySelectorAll('button')) {
  const k = b.dataset.k;
  const on = e => { e.preventDefault(); initAudio(); if (!held.has(k)) pressed.add(k); held.add(k); b.classList.add('down'); };
  const off = e => { e.preventDefault(); held.delete(k); b.classList.remove('down'); };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointercancel', off);
  b.addEventListener('pointerleave', off);
}
let isTouch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && matchMedia('(hover: none)').matches);
// a phone or tablet: switch to touch controls the moment someone touches the screen, and go full screen where allowed
let triedFull = false;
addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  if (!isTouch) { isTouch = true; if (typeof game !== 'undefined' && game.screen === 'fight') touchUI.classList.toggle('on', !game.twoP); }
  if (!triedFull) {
    triedFull = true;
    const el = document.documentElement;
    try { if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch (err) { /* not allowed here */ }
  }
}, true);

// P1: A D move · W jump · S crouch · Z punch · X kick · C block · V special
// P2: ← → move · ↑ jump · ↓ crouch · J punch · K kick · L block · ; special
// Pause for both: Esc or P
const SCHEMES = {
  p1:   { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], punch: ['KeyZ'], kick: ['KeyX'], block: ['KeyC'], special: ['KeyV'] },
  p2:   { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
          punch: ['KeyJ'], kick: ['KeyK'], block: ['KeyL'], special: ['Semicolon'] },
  solo: { left: ['KeyA', 'T_left'], right: ['KeyD', 'T_right'], up: ['KeyW', 'T_up'], down: ['KeyS', 'T_down'],
          punch: ['KeyZ', 'T_punch'], kick: ['KeyX', 'T_kick'], block: ['KeyC', 'T_block'], special: ['KeyV', 'T_special'] },
};
const GUIDE = {
  rows: [['Move', 'A  D', '←  →'], ['Jump', 'W', '↑'], ['Crouch', 'S', '↓'], ['Punch', 'Z', 'J'],
         ['Kick', 'X', 'K'], ['Block', 'C', 'L'], ['Special', 'V', ';'], ['Pause', 'Esc  or  P', 'Esc  or  P']],
  moves: [['Jab → Cross', 'Punch, Punch'], ['Uppercut (knockdown)', 'Crouch + Punch'], ['High kick', 'Forward + Kick'],
          ['Flying kick', 'Jump, then Kick'], ['Duck / Block', 'Crouch under high attacks · hold Block'],
          ['Special move', 'Fill the yellow meter, then Special'], ['Meter', 'Fills when you hit or get hit']],
};
const CONFIRM_KEYS = ['Enter', 'NumpadEnter', 'Space', 'KeyZ', 'KeyJ'];

// Custom key bindings (one key per action per player), saved with the rest of the save data.
// The fight reads SCHEMES, so applyBinds() rewrites those arrays in place.
const ACTIONS_ORDER = ['left', 'right', 'up', 'down', 'punch', 'kick', 'block', 'special'];
const ACTION_NAMES = { left: 'Move left', right: 'Move right', up: 'Jump', down: 'Crouch', punch: 'Punch', kick: 'Kick', block: 'Block', special: 'Special' };
const DEFAULT_BINDS = {
  p1: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', punch: 'KeyZ', kick: 'KeyX', block: 'KeyC', special: 'KeyV' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', punch: 'KeyJ', kick: 'KeyK', block: 'KeyL', special: 'Semicolon' },
};
// keys the game already uses for itself: pause, quit, guide, sound, music, menus
const RESERVED_KEYS = new Set(['Escape', 'KeyP', 'KeyQ', 'Tab', 'KeyM', 'KeyN', 'Enter', 'NumpadEnter', 'MetaLeft', 'MetaRight', 'ContextMenu', 'CapsLock']);
const okBindKey = c => typeof c === 'string' && /^[A-Za-z0-9]{2,20}$/.test(c) && !RESERVED_KEYS.has(c) && !/^F\d+$/.test(c);
const BIND = { p1: { ...DEFAULT_BINDS.p1 }, p2: { ...DEFAULT_BINDS.p2 } };
(function loadBinds() {
  const k = save.keys; if (!k || typeof k !== 'object') return;
  const used = new Set();
  for (const p of ['p1', 'p2']) for (const a of ACTIONS_ORDER) {
    const c = k[p] && k[p][a];
    if (okBindKey(c) && !used.has(c)) BIND[p][a] = c;
  }
  // a broken save could leave two actions on one key: fall back to the defaults then
  const all = ['p1', 'p2'].flatMap(p => ACTIONS_ORDER.map(a => BIND[p][a]));
  if (new Set(all).size !== all.length) { BIND.p1 = { ...DEFAULT_BINDS.p1 }; BIND.p2 = { ...DEFAULT_BINDS.p2 }; }
})();
const KEY_NAMES = { ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Semicolon: ';', Quote: "'", Comma: ',', Period: '.',
  Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', Space: 'Space',
  ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'L-Alt', AltRight: 'R-Alt',
  Backspace: 'Bksp', Delete: 'Del', Insert: 'Ins', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', IntlBackslash: '\\' };
function keyLabel(c) {
  if (!c) return '?';
  if (KEY_NAMES[c]) return KEY_NAMES[c];
  if (/^Key[A-Z]$/.test(c)) return c.slice(3);
  if (/^Digit\d$/.test(c)) return c.slice(5);
  if (/^Numpad/.test(c)) return 'Num ' + c.slice(6).replace('Decimal', '.').replace('Add', '+').replace('Subtract', '-').replace('Multiply', '*').replace('Divide', '/');
  return c.length > 8 ? c.slice(0, 8) : c;
}
function applyBinds(persist) {
  for (const a of ACTIONS_ORDER) {
    SCHEMES.p1[a].splice(0, Infinity, BIND.p1[a]);
    SCHEMES.p2[a].splice(0, Infinity, BIND.p2[a]);
    SCHEMES.solo[a].splice(0, Infinity, BIND.p1[a], 'T_' + a);
  }
  CONFIRM_KEYS.splice(0, Infinity, ...new Set(['Enter', 'NumpadEnter', 'Space', 'KeyZ', 'KeyJ', BIND.p1.punch, BIND.p2.punch]));
  const L = (p, a) => keyLabel(BIND[p][a]);
  GUIDE.rows = [['Move', `${L('p1', 'left')}  ${L('p1', 'right')}`, `${L('p2', 'left')}  ${L('p2', 'right')}`],
    ...ACTIONS_ORDER.slice(2).map(a => [ACTION_NAMES[a], L('p1', a), L('p2', a)]), ['Pause', 'Esc  or  P', 'Esc  or  P']];
  for (const c of Object.values(BIND.p1).concat(Object.values(BIND.p2))) GAME_KEYS.add(c);
  if (persist) {
    const same = p => ACTIONS_ORDER.every(a => BIND[p][a] === DEFAULT_BINDS[p][a]);
    if (same('p1') && same('p2')) delete save.keys; else save.keys = { p1: { ...BIND.p1 }, p2: { ...BIND.p2 } };
    writeSave(save);
  }
}
// set one key; if another action already uses it, the two actions swap keys
function setBind(p, a, code) {
  const old = BIND[p][a];
  for (const q of ['p1', 'p2']) for (const b of ACTIONS_ORDER) if (BIND[q][b] === code && !(q === p && b === a)) BIND[q][b] = old;
  BIND[p][a] = code;
  applyBinds(true);
}
applyBinds(false);
const anyHeld = ks => ks.some(k => held.has(k));
const anyPressed = ks => ks.some(k => pressed.has(k));
function readInput(s) {
  return {
    left: anyHeld(s.left), right: anyHeld(s.right), down: anyHeld(s.down), block: anyHeld(s.block),
    upP: anyPressed(s.up), punchP: anyPressed(s.punch), kickP: anyPressed(s.kick), specialP: anyPressed(s.special),
  };
}
const NO_INPUT = { left: false, right: false, down: false, block: false, upP: false, punchP: false, kickP: false, specialP: false };

// Gamepads (standard mapping): stick/d-pad move, A jump, X punch, Y kick, B special, bumpers/triggers block, Start = menu.
// Each pad's buttons become virtual key codes like "G0_punch", so they share the keyboard's press buffering.
const PAD_ACTIONS = ['left', 'right', 'up', 'down', 'punch', 'kick', 'block', 'special', 'start'];
let padCount = 0;
function pollPads() {
  let list = [];
  try { list = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : []; } catch (e) { list = []; }
  padCount = list.length;
  list.forEach((gp, i) => {
    const b = k => !!(gp.buttons[k] && gp.buttons[k].pressed), ax = gp.axes || [];
    const st = { left: b(14) || ax[0] < -0.5, right: b(15) || ax[0] > 0.5, up: b(12) || b(0) || ax[1] < -0.65, down: b(13) || ax[1] > 0.65,
                 punch: b(2), kick: b(3), block: b(4) || b(5) || b(6) || b(7), special: b(1), start: b(9) };
    for (const a of PAD_ACTIONS) {
      const code = `G${i}_${a}`;
      if (st[a]) { if (!held.has(code)) pressed.add(code); held.add(code); } else held.delete(code);
    }
  });
}
const padScheme = i => Object.fromEntries(['left', 'right', 'up', 'down', 'punch', 'kick', 'block', 'special'].map(a => [a, [`G${i}_${a}`]]));
const readPad = i => readInput(padScheme(i));
const anyPadPressed = a => [0, 1, 2, 3].some(i => pressed.has(`G${i}_${a}`));

// ---------------------------------------------------------------------------
// Stages (backgrounds drawn once to offscreen canvases)
// ---------------------------------------------------------------------------
function seeded(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function stageCanvas(paint) {
  const c = document.createElement('canvas'); c.width = W + 80; c.height = H + 80;
  const g = c.getContext('2d'); g.translate(40, 40); paint(g); return c;
}
function hills(g, rnd, col, base, amp, step = [60, 140]) {
  g.fillStyle = col; g.beginPath(); g.moveTo(-40, H + 40);
  for (let x = -60; x < W + 120; x += step[0] + rnd() * (step[1] - step[0])) g.lineTo(x, base - rnd() * amp);
  g.lineTo(W + 40, H + 40); g.fill();
}
const STAGES = [
  { name: 'SUNSET CANYON', tr: 0, bpm: 140, shadow: '#1e121e', dust: '200,170,180',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#281e50'); sky.addColorStop(0.6, '#c85a6e'); sky.addColorStop(1, '#ffaa5a');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      g.fillStyle = '#ffd278'; g.beginPath(); g.arc(W * 0.72, GROUND - 110, 90, 0, Math.PI * 2); g.fill();
      const rnd = seeded(3);
      hills(g, rnd, '#783c64', 470, 70); hills(g, rnd, '#502850', 530, 50);
      g.fillStyle = '#2d1e2d'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.strokeStyle = '#ffbe78'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke();
      g.strokeStyle = '#463246'; g.lineWidth = 2;
      for (let x = -40; x < W + 40; x += 60) { g.beginPath(); g.moveTo(x, GROUND + 30); g.lineTo(x + 25, GROUND + 30); g.stroke(); }
    } },
  { name: 'NEON CITY', tr: 2, bpm: 150, shadow: '#07050c', dust: '150,120,190',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#090616'); sky.addColorStop(0.55, '#24104a'); sky.addColorStop(1, '#6b2a73');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(11);
      g.fillStyle = '#fff';
      for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + rnd() * 0.7; g.fillRect(rnd() * W, rnd() * 300 - 30, 2, 2); }
      g.globalAlpha = 1;
      g.fillStyle = '#f4eedd'; g.beginPath(); g.arc(W * 0.2, 130, 46, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ddd5c0';
      for (const [dx, dy, r] of [[-12, -8, 9], [14, 10, 7], [6, -20, 5]]) { g.beginPath(); g.arc(W * 0.2 + dx, 130 + dy, r, 0, Math.PI * 2); g.fill(); }
      for (const [col, minH, maxH, lit, litCols] of [['#1d1238', 140, 320, 0.25, ['#3a2a66', '#5b4a8f']], ['#120b24', 80, 230, 0.35, ['#ffcf6b', '#7fe9ff', '#ff7ad0']]]) {
        let x = -40;
        while (x < W + 40) {
          const bw = 60 + rnd() * 70, bh = minH + rnd() * (maxH - minH);
          g.fillStyle = col; g.fillRect(x, GROUND - bh, bw - 4, bh);
          for (let wy = GROUND - bh + 14; wy < GROUND - 16; wy += 20)
            for (let wx = x + 8; wx < x + bw - 16; wx += 15)
              if (rnd() < lit) { g.fillStyle = litCols[Math.floor(rnd() * litCols.length)]; g.fillRect(wx, wy, 7, 10); }
          x += bw;
        }
      }
      g.save(); g.shadowColor = '#ff3cac'; g.shadowBlur = 18; g.strokeStyle = '#ff3cac'; g.lineWidth = 4;
      g.strokeRect(W * 0.62, GROUND - 190, 120, 46); g.fillStyle = '#ff9be0'; g.font = `32px ${FONT}`; g.textAlign = 'center';
      g.fillText('FIGHT', W * 0.62 + 60, GROUND - 155); g.restore();
      g.save(); g.shadowColor = '#3cf0ff'; g.shadowBlur = 16; g.strokeStyle = '#3cf0ff'; g.lineWidth = 3;
      g.strokeRect(W * 0.12, GROUND - 120, 70, 70); g.restore();
      g.fillStyle = '#14101c'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.save(); g.shadowColor = '#ff3cac'; g.shadowBlur = 12; g.strokeStyle = '#ff3cac'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke(); g.restore();
      g.strokeStyle = '#2a2036'; g.lineWidth = 4;
      for (let x = -40; x < W + 40; x += 90) { g.beginPath(); g.moveTo(x, GROUND + 50); g.lineTo(x + 45, GROUND + 50); g.stroke(); }
    } },
  { name: 'SNOW PEAK', tr: -3, bpm: 132, shadow: '#9fb4c8', dust: '255,255,255', fx: 'snow',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#6f97c9'); sky.addColorStop(0.6, '#bfd6ef'); sky.addColorStop(1, '#eef5fb');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      g.fillStyle = 'rgba(255,251,232,.85)'; g.beginPath(); g.arc(W * 0.78, 140, 60, 0, Math.PI * 2); g.fill();
      const rnd = seeded(7);
      for (const [col, base, amp, cap] of [['#a9c0dc', 430, 190, 0.35], ['#8aa6c8', 500, 140, 0.3]]) {
        let x = -100;
        while (x < W + 100) {
          const w = 220 + rnd() * 200, h = amp * (0.6 + rnd() * 0.4), px = x + w / 2, py = base - h;
          g.fillStyle = col; g.beginPath(); g.moveTo(x, GROUND); g.lineTo(px, py); g.lineTo(x + w, GROUND); g.fill();
          g.fillStyle = '#f4f8fc'; g.beginPath(); g.moveTo(px, py);
          g.lineTo(px - w * cap * 0.5, py + h * cap); g.lineTo(px - w * 0.08, py + h * cap * 0.8);
          g.lineTo(px + w * 0.05, py + h * cap * 1.05); g.lineTo(px + w * cap * 0.5, py + h * cap); g.fill();
          x += w * 0.7;
        }
      }
      for (let i = 0; i < 26; i++) {
        const tx = rnd() * (W + 80) - 40, th = 40 + rnd() * 50, ty = GROUND + 2;
        g.fillStyle = '#2e4a5a';
        for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(tx, ty - th + k * th * 0.25); g.lineTo(tx - th * 0.3, ty - th * 0.35 + k * th * 0.25); g.lineTo(tx + th * 0.3, ty - th * 0.35 + k * th * 0.25); g.fill(); }
      }
      g.fillStyle = '#eef4f9'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.strokeStyle = '#9fb9d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke();
      g.fillStyle = '#d8e5f0';
      for (let x = 0; x < W; x += 140) { g.beginPath(); g.ellipse(x + rnd() * 60, GROUND + 40 + rnd() * 50, 60, 8, 0, 0, Math.PI * 2); g.fill(); }
    } },
  { name: 'BAMBOO TEMPLE', tr: 5, bpm: 136, shadow: '#3a2216', dust: '230,200,170', fx: 'petals',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#f6b7a6'); sky.addColorStop(0.55, '#ffd9b0'); sky.addColorStop(1, '#fff1d8');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      g.fillStyle = 'rgba(255,255,240,.9)'; g.beginPath(); g.arc(W * 0.5, 210, 70, 0, Math.PI * 2); g.fill();
      const rnd = seeded(31);
      hills(g, rnd, 'rgba(176,130,150,.55)', 430, 120, [120, 220]); hills(g, rnd, 'rgba(140,100,120,.6)', 480, 80, [100, 180]);
      // pagoda
      const px = W * 0.5, base = GROUND - 30;
      g.fillStyle = '#5a2a2a';
      for (let i = 0; i < 4; i++) {
        const y = base - 70 - i * 62, w = 190 - i * 34;
        g.fillRect(px - w * 0.32, y, w * 0.64, 62);
        g.fillStyle = '#2e1a1a'; g.beginPath(); g.moveTo(px - w * 0.62, y + 6); g.quadraticCurveTo(px - w * 0.4, y - 4, px - w * 0.3, y - 20);
        g.lineTo(px + w * 0.3, y - 20); g.quadraticCurveTo(px + w * 0.4, y - 4, px + w * 0.62, y + 6); g.closePath(); g.fill();
        g.fillStyle = '#ffcf6b'; g.fillRect(px - 8, y + 20, 16, 26); g.fillStyle = '#5a2a2a';
      }
      g.fillStyle = '#2e1a1a'; g.fillRect(px - 2, base - 70 - 3 * 62 - 50, 4, 32);
      g.fillStyle = '#5a2a2a'; g.fillRect(px - 70, base - 70, 140, 100);
      // bamboo groves at both sides
      for (const side of [0, 1]) for (let i = 0; i < 9; i++) {
        const bx = side ? W - 30 - rnd() * 260 : 30 + rnd() * 260, bw = 10 + rnd() * 8, top = -40 + rnd() * 120;
        g.fillStyle = i % 2 ? '#4f8a3a' : '#6aa84a'; g.fillRect(bx, top, bw, GROUND - top);
        g.fillStyle = '#2f5a24';
        for (let y = top + 40 + rnd() * 30; y < GROUND; y += 60 + rnd() * 20) g.fillRect(bx - 1, y, bw + 2, 4);
        g.fillStyle = '#5c9a40';
        for (let k = 0; k < 4; k++) {
          const ly = top + 30 + rnd() * 260, dir = rnd() < 0.5 ? -1 : 1;
          g.beginPath(); g.moveTo(bx + bw / 2, ly); g.quadraticCurveTo(bx + bw / 2 + dir * 30, ly - 14, bx + bw / 2 + dir * 60, ly + 6);
          g.quadraticCurveTo(bx + bw / 2 + dir * 30, ly + 2, bx + bw / 2, ly); g.fill();
        }
      }
      // lanterns on a rope
      g.strokeStyle = '#3a2216'; g.lineWidth = 2; g.beginPath(); g.moveTo(-40, 60); g.quadraticCurveTo(W / 2, 150, W + 40, 60); g.stroke();
      for (let i = 1; i < 8; i++) {
        const lx = i * W / 8, ly = 60 + 90 * (1 - Math.pow((lx - W / 2) / (W / 2 + 40), 2)) * 0.98;
        g.fillStyle = '#e8402f'; g.beginPath(); g.ellipse(lx, ly + 22, 14, 19, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,220,120,.6)'; g.beginPath(); g.ellipse(lx, ly + 22, 7, 12, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#2e1a1a'; g.fillRect(lx - 7, ly + 2, 14, 4); g.fillRect(lx - 7, ly + 39, 14, 4);
      }
      // wooden floor
      g.fillStyle = '#8a5a34'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.strokeStyle = '#6e4426'; g.lineWidth = 2;
      for (let y = GROUND + 22; y < H + 40; y += 24) { g.beginPath(); g.moveTo(-40, y); g.lineTo(W + 40, y); g.stroke(); }
      for (let y = GROUND; y < H + 40; y += 24) for (let x = -40 + (y / 24 % 2) * 70; x < W + 40; x += 140) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 22); g.stroke(); }
      g.strokeStyle = '#3a2216'; g.lineWidth = 4; g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke();
    } },
  { name: 'MAGMA FORGE', tr: -5, bpm: 160, shadow: '#1a0500', dust: '255,150,80', fx: 'embers',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#12040a'); sky.addColorStop(0.5, '#4a0f12'); sky.addColorStop(1, '#b8341a');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(47);
      // ash clouds
      for (let i = 0; i < 12; i++) { g.fillStyle = `rgba(30,10,12,${0.3 + rnd() * 0.3})`; g.beginPath(); g.ellipse(rnd() * W, 40 + rnd() * 140, 120 + rnd() * 120, 26 + rnd() * 20, 0, 0, Math.PI * 2); g.fill(); }
      // volcano with a glowing crater and lava streams
      const vx = W * 0.68;
      g.fillStyle = '#2a0f0e'; g.beginPath(); g.moveTo(vx - 430, GROUND); g.lineTo(vx - 70, 170); g.lineTo(vx + 70, 170); g.lineTo(vx + 430, GROUND); g.fill();
      g.save(); g.shadowColor = '#ff7a1a'; g.shadowBlur = 40; g.fillStyle = '#ffb02e'; g.beginPath(); g.ellipse(vx, 172, 72, 12, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ff6a1a'; g.lineWidth = 7;
      for (const dx of [-30, 20]) { g.beginPath(); g.moveTo(vx + dx, 178); let x = vx + dx; for (let y = 200; y < GROUND; y += 40) { x += (rnd() - 0.4) * 50; g.lineTo(x, y); } g.stroke(); }
      g.restore();
      g.fillStyle = 'rgba(80,30,25,.8)'; g.beginPath(); g.moveTo(vx - 10, 160); g.quadraticCurveTo(vx - 90, 60, vx - 30, -40); g.lineTo(vx + 70, -40); g.quadraticCurveTo(vx + 40, 70, vx + 20, 160); g.fill();
      hills(g, rnd, '#1c0808', 520, 70, [70, 150]);
      // forge chains and an anvil
      g.strokeStyle = '#3a2020'; g.lineWidth = 6;
      for (const cx of [140, 300]) { g.beginPath(); g.moveTo(cx, -40); g.lineTo(cx, 220 + (cx % 3) * 20); g.stroke(); }
      g.fillStyle = '#2a1414'; g.fillRect(170, GROUND - 60, 120, 22); g.fillRect(205, GROUND - 40, 50, 40); g.fillRect(150, GROUND - 60, 30, 12);
      // rocky floor with glowing cracks
      g.fillStyle = '#211010'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.save(); g.shadowColor = '#ff5a1a'; g.shadowBlur = 12; g.strokeStyle = '#ff8a2a'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke();
      g.lineWidth = 2;
      for (let i = 0; i < 12; i++) { let x = rnd() * W, y = GROUND + 6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - 0.5) * 50; y += 12 + rnd() * 14; g.lineTo(x, y); } g.stroke(); }
      g.restore();
    } },
  { name: 'CORAL REEF', tr: 3, bpm: 128, shadow: '#05283a', dust: '210,240,255', fx: 'bubbles',
    paint(g) {
      const sea = g.createLinearGradient(0, -40, 0, GROUND);
      sea.addColorStop(0, '#2fb7d6'); sea.addColorStop(0.5, '#137a9e'); sea.addColorStop(1, '#0b4a6e');
      g.fillStyle = sea; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(59);
      // light rays from the surface
      for (let i = 0; i < 7; i++) {
        const x = rnd() * W, w = 40 + rnd() * 60;
        g.fillStyle = 'rgba(220,255,255,.08)'; g.beginPath(); g.moveTo(x, -40); g.lineTo(x + w, -40); g.lineTo(x + w * 2 + 160, GROUND); g.lineTo(x + 160, GROUND); g.fill();
      }
      // a sunken ship far away
      g.fillStyle = 'rgba(8,50,72,.8)'; g.beginPath(); g.moveTo(760, 470); g.lineTo(1080, 440); g.lineTo(1040, 520); g.lineTo(790, 530); g.fill();
      g.fillRect(900, 330, 8, 120); g.fillRect(990, 360, 6, 85);
      hills(g, rnd, '#0e5a7a', 520, 50, [80, 160]);
      // fish
      for (let i = 0; i < 9; i++) {
        const fx = rnd() * W, fy = 80 + rnd() * 300, fs = 8 + rnd() * 8;
        g.fillStyle = ['#ffcf3a', '#ff7a5a', '#7ff0ff'][i % 3];
        g.beginPath(); g.ellipse(fx, fy, fs * 1.6, fs, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(fx - fs * 1.4, fy); g.lineTo(fx - fs * 2.6, fy - fs * 0.8); g.lineTo(fx - fs * 2.6, fy + fs * 0.8); g.fill();
      }
      // coral and kelp
      const coral = (x, h, col) => {
        g.strokeStyle = col; g.lineCap = 'round';
        const branch = (x0, y0, len, a, w) => {
          if (len < 12) return;
          const x1 = x0 + Math.sin(a) * len, y1 = y0 - Math.cos(a) * len;
          g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
          branch(x1, y1, len * 0.7, a - 0.5 + rnd() * 0.2, w * 0.7); branch(x1, y1, len * 0.7, a + 0.4 + rnd() * 0.2, w * 0.7);
        };
        branch(x, GROUND, h, (rnd() - 0.5) * 0.3, 12);
      };
      for (let i = 0; i < 8; i++) coral(i < 4 ? 30 + rnd() * 300 : W - 30 - rnd() * 300, 50 + rnd() * 40, ['#ff6f91', '#ff9a4d', '#c86bff', '#ffd23c'][i % 4]);
      g.lineCap = 'butt';
      g.strokeStyle = '#2f8a4a'; g.lineWidth = 6;
      for (let i = 0; i < 10; i++) { const kx = rnd() * W, kh = 120 + rnd() * 160; g.beginPath(); g.moveTo(kx, GROUND); for (let y = 0; y < kh; y += 20) g.lineTo(kx + Math.sin(y / 25 + i) * 12, GROUND - y); g.stroke(); }
      // sand
      g.fillStyle = '#e6d29a'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.strokeStyle = '#c9b276'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke();
      g.fillStyle = '#d4bd80';
      for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rnd() * W, GROUND + 15 + rnd() * 100, 10 + rnd() * 20, 3, 0, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#f7a8c0';
      for (let i = 0; i < 6; i++) { const sx = rnd() * W, sy = GROUND + 30 + rnd() * 80; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, r = k % 2 ? 4 : 10; g.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.6); } g.fill(); }
    } },
  { name: 'DESERT RUINS', tr: 2, bpm: 144, shadow: '#6a4a22', dust: '235,205,150', fx: 'sand',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#f6a94a'); sky.addColorStop(0.6, '#ffd27a'); sky.addColorStop(1, '#fff0c2');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      g.save(); g.shadowColor = '#fff6c8'; g.shadowBlur = 50; g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(W * 0.25, 150, 64, 0, Math.PI * 2); g.fill(); g.restore();
      const rnd = seeded(71);
      // pyramids
      for (const [px, pw, ph, col, sh] of [[W * 0.62, 420, 260, '#d9a85a', '#b5823a'], [W * 0.86, 260, 160, '#cf9a4c', '#a87432'], [W * 0.44, 200, 120, '#e0b46a', '#bb8a44']]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(px - pw / 2, GROUND - 70); g.lineTo(px, GROUND - 70 - ph); g.lineTo(px + pw / 2, GROUND - 70); g.fill();
        g.fillStyle = sh; g.beginPath(); g.moveTo(px, GROUND - 70 - ph); g.lineTo(px + pw / 2, GROUND - 70); g.lineTo(px + pw * 0.12, GROUND - 70); g.fill();
      }
      // dunes
      for (const [col, base, amp] of [['#e8bf72', 540, 40], ['#deb064', 575, 30]]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(-40, GROUND + 10);
        for (let x = -40; x <= W + 40; x += 20) g.lineTo(x, base - Math.sin(x / 160 + base) * amp);
        g.lineTo(W + 40, GROUND + 10); g.fill();
      }
      // broken columns
      for (const [cx, ch] of [[110, 260], [190, 170], [1180, 220]]) {
        g.fillStyle = '#c9a46a'; g.fillRect(cx - 20, GROUND - ch, 40, ch);
        g.fillStyle = '#a88446'; for (let y = GROUND - ch + 20; y < GROUND; y += 34) g.fillRect(cx - 20, y, 40, 3);
        g.fillStyle = '#d8b67c'; g.fillRect(cx - 28, GROUND - ch - 12, 56, 14);
      }
      g.fillStyle = '#c9a46a'; g.save(); g.translate(250, GROUND - 14); g.rotate(-0.15); g.fillRect(-60, -18, 120, 32); g.restore();
      // cacti
      g.fillStyle = '#5f8a3a';
      for (const cx of [380, 1010]) { g.fillRect(cx - 7, GROUND - 90, 14, 90); g.fillRect(cx - 26, GROUND - 60, 10, 30); g.fillRect(cx - 26, GROUND - 60, 22, 8); g.fillRect(cx + 16, GROUND - 74, 10, 34); g.fillRect(cx + 4, GROUND - 48, 22, 8); }
      g.fillStyle = '#e8c27a'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.strokeStyle = '#c99a52'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke();
      g.strokeStyle = '#d6ab64'; g.lineWidth = 2;
      for (let i = 0; i < 16; i++) { const x = rnd() * W, y = GROUND + 20 + rnd() * 90; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 6, x + 60, y); g.stroke(); }
    } },
  { name: 'STORM HARBOR', tr: -2, bpm: 152, shadow: '#0a1218', dust: '180,200,215', fx: 'rain',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#0c1422'); sky.addColorStop(0.6, '#233348'); sky.addColorStop(1, '#3d5268');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(83);
      for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(20,28,40,${0.5 + rnd() * 0.4})`; g.beginPath(); g.ellipse(rnd() * W, 20 + rnd() * 160, 140 + rnd() * 120, 34 + rnd() * 24, 0, 0, Math.PI * 2); g.fill(); }
      // lightning
      g.save(); g.shadowColor = '#cfe8ff'; g.shadowBlur = 24; g.strokeStyle = '#eaf4ff'; g.lineWidth = 4;
      g.beginPath(); let lx = W * 0.36, ly = 40; g.moveTo(lx, ly);
      while (ly < 330) { lx += (rnd() - 0.5) * 70; ly += 30 + rnd() * 30; g.lineTo(lx, ly); }
      g.stroke(); g.restore();
      // sea
      g.fillStyle = '#16283a'; g.fillRect(-40, 420, W + 80, GROUND - 420);
      g.strokeStyle = 'rgba(160,200,230,.35)'; g.lineWidth = 2;
      for (let y = 430; y < GROUND; y += 22) { g.beginPath(); for (let x = -40; x <= W + 40; x += 30) g.lineTo(x, y + Math.sin(x / 40 + y) * 5); g.stroke(); }
      // lighthouse with beam
      const lx0 = W * 0.82;
      g.fillStyle = 'rgba(255,240,170,.12)'; g.beginPath(); g.moveTo(lx0, 200); g.lineTo(lx0 - 600, 120); g.lineTo(lx0 - 600, 290); g.closePath(); g.fill();
      g.fillStyle = '#d8dde3'; g.beginPath(); g.moveTo(lx0 - 34, 440); g.lineTo(lx0 - 20, 210); g.lineTo(lx0 + 20, 210); g.lineTo(lx0 + 34, 440); g.fill();
      g.fillStyle = '#c0392b'; for (let y = 250; y < 440; y += 60) g.fillRect(lx0 - 28 - (y - 250) * 0.03, y, 56 + (y - 250) * 0.06, 22);
      g.fillStyle = '#ffe9a0'; g.fillRect(lx0 - 18, 184, 36, 26); g.fillStyle = '#2b2b2b'; g.fillRect(lx0 - 24, 176, 48, 8); g.fillRect(lx0 - 24, 210, 48, 6);
      // ship silhouette
      g.fillStyle = '#0d1824'; g.beginPath(); g.moveTo(200, 430); g.lineTo(460, 430); g.lineTo(430, 462); g.lineTo(225, 462); g.fill();
      g.fillRect(300, 330, 6, 100); g.fillRect(380, 350, 5, 80);
      // dock: planks, posts, crates
      g.fillStyle = '#4a3828'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.strokeStyle = '#33261a'; g.lineWidth = 3;
      for (let x = -40; x < W + 40; x += 46) { g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x, H + 40); g.stroke(); }
      g.fillStyle = '#2e2118';
      for (const px of [60, 620, 1220]) g.fillRect(px - 10, GROUND - 70, 20, 70);
      for (const [cx, cw] of [[150, 70], [210, 56], [1090, 80]]) { g.fillStyle = '#7a5a36'; g.fillRect(cx, GROUND - cw, cw, cw); g.strokeStyle = '#4e3a22'; g.lineWidth = 3; g.strokeRect(cx + 2, GROUND - cw + 2, cw - 4, cw - 4); g.beginPath(); g.moveTo(cx, GROUND - cw); g.lineTo(cx + cw, GROUND); g.stroke(); }
      g.strokeStyle = '#a3b8c8'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke();
    } },
  { name: 'JUNGLE FALLS', tr: 4, bpm: 138, shadow: '#0f2a14', dust: '170,210,150', fx: 'leaves',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#7fd3c4'); sky.addColorStop(0.55, '#3fa36a'); sky.addColorStop(1, '#1f6b3a');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(97);
      // cliffs and the waterfall
      g.fillStyle = '#3d5a3a'; g.fillRect(W * 0.38, -40, W * 0.24, 520);
      g.fillStyle = '#2f4a2e'; g.fillRect(W * 0.34, 120, W * 0.06, 400); g.fillRect(W * 0.6, 80, W * 0.06, 440);
      const fx0 = W * 0.43, fw = W * 0.14;
      g.fillStyle = '#bfefff'; g.fillRect(fx0, -40, fw, 520);
      g.fillStyle = 'rgba(255,255,255,.8)';
      for (let i = 0; i < 26; i++) g.fillRect(fx0 + rnd() * fw, -40 + rnd() * 480, 3 + rnd() * 4, 40 + rnd() * 80);
      g.fillStyle = 'rgba(255,255,255,.65)';
      for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(fx0 + rnd() * fw, 480 + rnd() * 30, 14 + rnd() * 18, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#4fa8c8'; g.fillRect(-40, 500, W + 80, 40);
      // jungle trees and leaves
      for (let i = 0; i < 12; i++) {
        const tx = i < 6 ? rnd() * 380 : W - rnd() * 380, th = 260 + rnd() * 200;
        g.fillStyle = '#3b2a1a'; g.fillRect(tx - 9, GROUND - th, 18, th);
        g.fillStyle = ['#2e7d32', '#388e3c', '#1b5e20'][i % 3];
        for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(tx + (rnd() - 0.5) * 140, GROUND - th + (rnd() - 0.3) * 60, 70 + rnd() * 40, 34 + rnd() * 20, 0, 0, Math.PI * 2); g.fill(); }
      }
      // vines
      g.strokeStyle = '#2e6b2e'; g.lineWidth = 4;
      for (let i = 0; i < 9; i++) { const vx = rnd() * W, vl = 100 + rnd() * 220; g.beginPath(); g.moveTo(vx, -40); g.quadraticCurveTo(vx + 30, vl / 2, vx - 10, vl); g.stroke(); }
      // big ferns in front
      g.fillStyle = '#1e5a26';
      for (const fx of [40, 330, 950, 1240]) for (let k = -3; k <= 3; k++) { g.save(); g.translate(fx, GROUND); g.rotate(k * 0.32); g.beginPath(); g.ellipse(0, -60, 12, 62, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
      // mossy stone floor
      g.fillStyle = '#56645a'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#4caf50'; g.fillRect(-40, GROUND, W + 80, 7);
      g.strokeStyle = '#46524a'; g.lineWidth = 2;
      for (let y = GROUND + 30; y < H + 40; y += 34) for (let x = -40 + ((y / 34) % 2) * 50; x < W + 40; x += 100) g.strokeRect(x, y - 30, 100, 34);
    } },
  { name: 'HAUNTED HILL', tr: -3, bpm: 132, shadow: '#0c0a14', dust: '150,140,170', fx: 'fireflies',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#0b0a1e'); sky.addColorStop(0.6, '#2a1f4a'); sky.addColorStop(1, '#4a3a5e');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(131);
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`; g.fillRect(rnd() * W, rnd() * 300, 2, 2); }
      const glow = g.createRadialGradient(W * 0.78, 150, 30, W * 0.78, 150, 190);
      glow.addColorStop(0, 'rgba(255,250,220,.5)'); glow.addColorStop(1, 'rgba(255,250,220,0)');
      g.fillStyle = glow; g.fillRect(W * 0.78 - 200, -50, 400, 400);
      g.fillStyle = '#fdf6d8'; g.beginPath(); g.arc(W * 0.78, 150, 74, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(200,190,160,.5)'; for (const [dx, dy, rr] of [[-20, -15, 14], [22, 10, 10], [-5, 30, 8]]) { g.beginPath(); g.arc(W * 0.78 + dx, 150 + dy, rr, 0, Math.PI * 2); g.fill(); }
      hills(g, rnd, '#241a36', 430, 60);
      // the manor on the hill
      const mx = 330, my = 360;
      g.fillStyle = '#140f22';
      g.fillRect(mx - 120, my - 90, 240, 140); g.fillRect(mx - 160, my - 40, 60, 90); g.fillRect(mx + 100, my - 60, 50, 110);
      g.beginPath(); g.moveTo(mx - 135, my - 90); g.lineTo(mx, my - 170); g.lineTo(mx + 135, my - 90); g.fill();
      g.beginPath(); g.moveTo(mx + 95, my - 60); g.lineTo(mx + 125, my - 130); g.lineTo(mx + 155, my - 60); g.fill();
      g.fillRect(mx + 40, my - 160, 14, 50);
      g.fillStyle = '#ffcf5a';
      for (const [wx, wy] of [[-80, -50], [-30, -50], [30, -50], [80, -50], [-55, 0], [55, 0], [120, -30], [-135, -10]]) if (rnd() < 0.7) g.fillRect(mx + wx - 7, my + wy - 10, 14, 20);
      hills(g, rnd, '#1a1328', 500, 45);
      // dead trees
      const branch = (x, y, len, ang, d) => {
        if (d <= 0 || len < 6) return;
        const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
        g.lineWidth = d * 2.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
        branch(x2, y2, len * 0.7, ang - 0.45 - rnd() * 0.3, d - 1); branch(x2, y2, len * 0.68, ang + 0.4 + rnd() * 0.3, d - 1);
      };
      g.strokeStyle = '#0d0916'; g.lineCap = 'round';
      branch(90, GROUND, 120, -Math.PI / 2 - 0.1, 6); branch(1180, GROUND, 140, -Math.PI / 2 + 0.12, 6); branch(870, GROUND, 80, -Math.PI / 2, 5);
      // fog
      for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(190,180,220,.08)'; g.beginPath(); g.ellipse(rnd() * W, 520 + rnd() * 60, 200 + rnd() * 150, 26, 0, 0, Math.PI * 2); g.fill(); }
      // ground and tombstones
      g.fillStyle = '#1c2218'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#2c3a24'; g.fillRect(-40, GROUND, W + 80, 6);
      for (const tx of [180, 470, 560, 760, 1010, 1100]) {
        const th = 46 + rnd() * 26, tw = 34 + rnd() * 12;
        g.fillStyle = '#4b4a5a'; g.beginPath(); g.moveTo(tx - tw / 2, GROUND); g.lineTo(tx - tw / 2, GROUND - th + tw / 2); g.arc(tx, GROUND - th + tw / 2, tw / 2, Math.PI, 0); g.lineTo(tx + tw / 2, GROUND); g.fill();
        g.fillStyle = '#353444'; g.fillRect(tx - 9, GROUND - th + 18, 18, 3); g.fillRect(tx - 2, GROUND - th + 10, 4, 18);
      }
      g.strokeStyle = '#2a3a22'; g.lineWidth = 2;
      for (let x = -40; x < W + 40; x += 14) { g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x + 3, GROUND - 6 - rnd() * 6); g.stroke(); }
    } },
  { name: 'MOON BASE', tr: 1, bpm: 146, shadow: '#1b1b22', dust: '200,200,210', fx: 'stars', grav: 0.72,
    paint(g) {
      g.fillStyle = '#04040c'; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(211);
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + rnd() * 0.75})`; const sz = rnd() < 0.1 ? 3 : 1.6; g.fillRect(rnd() * W, rnd() * 470, sz, sz); }
      // Earth
      const ex = 230, ey = 150;
      const eg = g.createRadialGradient(ex - 25, ey - 25, 10, ex, ey, 80);
      eg.addColorStop(0, '#5fb3ff'); eg.addColorStop(1, '#1a4f9e');
      g.fillStyle = eg; g.beginPath(); g.arc(ex, ey, 78, 0, Math.PI * 2); g.fill();
      g.save(); g.beginPath(); g.arc(ex, ey, 78, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#4caf50'; for (const [dx, dy, rx, ry] of [[-30, -20, 30, 20], [20, 25, 26, 14], [35, -35, 14, 10]]) { g.beginPath(); g.ellipse(ex + dx, ey + dy, rx, ry, 0.4, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,.7)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(ex - 60 + rnd() * 120, ey - 60 + rnd() * 120, 22, 5, 0.3, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(0,0,20,.45)'; g.beginPath(); g.arc(ex + 40, ey + 20, 80, 0, Math.PI * 2); g.fill();
      g.restore();
      // grey mountains
      hills(g, rnd, '#3a3a46', 430, 80); hills(g, rnd, '#55556a', 500, 40);
      // the base: domes, tower, solar panels
      const dome = (x, rr) => {
        g.fillStyle = '#c8cdd8'; g.beginPath(); g.arc(x, GROUND, rr, Math.PI, 0); g.fill();
        g.strokeStyle = '#8a93a6'; g.lineWidth = 2; for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(x, GROUND, rr * k / 4, Math.PI, 0); g.stroke(); }
        g.fillStyle = '#7fdcff'; g.fillRect(x - rr * 0.2, GROUND - rr * 0.5, rr * 0.4, rr * 0.22);
      };
      dome(980, 110); dome(1150, 70); dome(110, 80);
      g.fillStyle = '#9aa3b5'; g.fillRect(845, GROUND - 260, 10, 260);
      g.strokeStyle = '#9aa3b5'; g.lineWidth = 3; for (let y = GROUND - 250; y < GROUND; y += 30) { g.beginPath(); g.moveTo(838, y); g.lineTo(862, y + 30); g.stroke(); }
      g.fillStyle = '#ff3d3d'; g.beginPath(); g.arc(850, GROUND - 266, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#2a3f8f'; for (const sx of [380, 470]) { g.fillRect(sx, GROUND - 70, 70, 40); g.fillStyle = '#6a7fd0'; g.fillRect(sx + 4, GROUND - 66, 62, 2); g.fillStyle = '#2a3f8f'; }
      g.fillStyle = '#9aa3b5'; g.fillRect(412, GROUND - 30, 6, 30); g.fillRect(502, GROUND - 30, 6, 30);
      // lunar ground with craters
      g.fillStyle = '#8d8d99'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#a7a7b3'; g.fillRect(-40, GROUND, W + 80, 5);
      for (let i = 0; i < 16; i++) {
        const cx = rnd() * W, cy = GROUND + 25 + rnd() * 90, cr = 14 + rnd() * 30;
        g.fillStyle = '#74747f'; g.beginPath(); g.ellipse(cx, cy, cr, cr * 0.3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#a9a9b5'; g.beginPath(); g.ellipse(cx, cy - cr * 0.12, cr, cr * 0.18, 0, Math.PI, Math.PI * 2); g.fill();
      }
    } },
  { name: 'SKY CASTLE', tr: 3, bpm: 142, shadow: '#3a4a6a', dust: '235,240,255', fx: 'feathers',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#3e8ef7'); sky.addColorStop(0.6, '#8fd0ff'); sky.addColorStop(1, '#e6f6ff');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(307);
      g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(1080, 110, 60, 0, Math.PI * 2); g.fill();
      // rainbow
      ['#ff5252', '#ffab40', '#ffee58', '#66bb6a', '#42a5f5', '#7e57c2'].forEach((c, i) => {
        g.strokeStyle = c; g.globalAlpha = 0.35; g.lineWidth = 12; g.beginPath(); g.arc(640, 640, 520 - i * 12, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
      });
      g.globalAlpha = 1;
      const cloud = (x, y, k, col) => { g.fillStyle = col; for (const [dx, dy, rr] of [[0, 0, 40], [40, -14, 50], [90, 0, 42], [50, 16, 44], [-36, 12, 30], [128, 14, 30]]) { g.beginPath(); g.arc(x + dx * k, y + dy * k, rr * k, 0, Math.PI * 2); g.fill(); } };
      cloud(80, 120, 0.8, 'rgba(255,255,255,.85)'); cloud(420, 70, 0.6, 'rgba(255,255,255,.8)'); cloud(760, 160, 0.7, 'rgba(255,255,255,.8)');
      // floating islands with towers
      const island = (x, y, w) => {
        g.fillStyle = '#7a5a3a'; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x + w / 2, y); g.lineTo(x + w * 0.15, y + w * 0.5); g.lineTo(x - w * 0.1, y + w * 0.6); g.closePath(); g.fill();
        g.fillStyle = '#5fbf4a'; g.fillRect(x - w / 2, y - 8, w, 10);
      };
      island(300, 330, 160); island(1000, 290, 200);
      const tower = (x, base, w, h, roof) => {
        g.fillStyle = '#eef1f8'; g.fillRect(x - w / 2, base - h, w, h);
        g.fillStyle = '#c9d2e6'; for (let k = 0; k < 4; k++) g.fillRect(x - w / 2 + k * w / 3.5, base - h - 10, w / 7, 10);
        g.fillStyle = roof; g.beginPath(); g.moveTo(x - w / 2 - 6, base - h - 10); g.lineTo(x, base - h - w * 1.2); g.lineTo(x + w / 2 + 6, base - h - 10); g.fill();
        g.fillStyle = '#5a7bd8'; g.fillRect(x - 5, base - h * 0.6, 10, 16);
      };
      tower(1000, 282, 60, 150, '#3f6fd8'); tower(940, 282, 40, 100, '#e0567a'); tower(1065, 282, 40, 110, '#e0567a'); tower(300, 322, 44, 90, '#3f6fd8');
      // big cloud bank below the arena
      for (let i = 0; i < 14; i++) cloud(-60 + i * 100, 520 + rnd() * 30, 0.9, i % 2 ? '#ffffff' : '#eef6ff');
      // marble floor
      g.fillStyle = '#e8edf7'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#ffd54f'; g.fillRect(-40, GROUND, W + 80, 6);
      g.strokeStyle = '#c3cce0'; g.lineWidth = 2;
      for (let x = -40; x < W + 40; x += 80) { g.beginPath(); g.moveTo(x, GROUND + 6); g.lineTo(x - 40, H + 40); g.stroke(); }
      g.beginPath(); g.moveTo(-40, GROUND + 60); g.lineTo(W + 40, GROUND + 60); g.stroke();
    } },
  { name: 'CANDY LAND', tr: 4, bpm: 148, shadow: '#7a3a5a', dust: '255,200,230', fx: 'petals',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#9c7cf4'); sky.addColorStop(0.55, '#f6a6d8'); sky.addColorStop(1, '#ffe0f0');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(401);
      // cotton-candy clouds
      for (let i = 0; i < 7; i++) {
        const cx = rnd() * W, cy = 60 + rnd() * 160, k = 0.6 + rnd() * 0.6;
        g.fillStyle = i % 2 ? 'rgba(255,190,230,.8)' : 'rgba(190,220,255,.8)';
        for (const [dx, dy, rr] of [[0, 0, 34], [36, -10, 42], [76, 0, 34], [40, 14, 36]]) { g.beginPath(); g.arc(cx + dx * k, cy + dy * k, rr * k, 0, Math.PI * 2); g.fill(); }
      }
      // gumdrop hills
      const gum = ['#ff6f91', '#ffc75f', '#7ee8c7', '#c493ff', '#ff9671'];
      for (let i = 0; i < 9; i++) {
        const gx = -40 + i * 165 + rnd() * 40, gw = 90 + rnd() * 70, gh = 80 + rnd() * 90;
        g.fillStyle = gum[i % gum.length]; g.beginPath(); g.ellipse(gx, 480, gw, gh, 0, Math.PI, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,.55)';
        for (let k = 0; k < 6; k++) g.fillRect(gx - gw * 0.6 + rnd() * gw * 1.2, 480 - rnd() * gh * 0.8, 4, 4);
      }
      // giant lollipops and candy canes
      const lolly = (x, y, rr, a, b) => {
        g.fillStyle = '#fff'; g.fillRect(x - 5, y, 10, GROUND - y);
        g.fillStyle = a; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
        g.strokeStyle = b; g.lineWidth = rr * 0.22; g.beginPath();
        for (let k = 0; k < 60; k++) { const an = k * 0.35, rk = rr * k / 60; g.lineTo(x + Math.cos(an) * rk, y + Math.sin(an) * rk); }
        g.stroke();
      };
      lolly(170, 330, 62, '#ff5fa2', '#fff'); lolly(1110, 300, 74, '#5fd3ff', '#fff'); lolly(860, 410, 40, '#ffd84a', '#ff7a5f');
      const cane = x => {
        g.lineCap = 'round';
        g.strokeStyle = '#fff'; g.lineWidth = 18; g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x, 400); g.arc(x + 30, 400, 30, Math.PI, 0); g.stroke();
        g.strokeStyle = '#e53950'; g.lineWidth = 18; g.setLineDash([14, 14]); g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x, 400); g.arc(x + 30, 400, 30, Math.PI, 0); g.stroke();
        g.setLineDash([]); g.lineCap = 'butt';
      };
      cane(420); cane(640);
      // chocolate floor with pink frosting
      g.fillStyle = '#5d3a24'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#ff9ccc'; g.fillRect(-40, GROUND, W + 80, 10);
      for (let x = -40; x < W + 40; x += 46) { g.beginPath(); g.ellipse(x + 20, GROUND + 10, 14, 10 + (x * 7 % 9), 0, 0, Math.PI); g.fill(); }
      const spr = ['#fff', '#7ee8c7', '#ffd84a', '#5fd3ff'];
      for (let i = 0; i < 60; i++) { g.fillStyle = spr[i % 4]; g.fillRect(rnd() * W, GROUND + 34 + rnd() * 80, 9, 3); }
      g.strokeStyle = '#4a2c1a'; g.lineWidth = 3;
      for (let x = -40; x < W + 40; x += 120) { g.beginPath(); g.moveTo(x, GROUND + 30); g.lineTo(x, H + 40); g.stroke(); }
    } },
  { name: 'PIRATE SHIP', tr: -1, bpm: 138, shadow: '#2a1a10', dust: '210,190,160',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 430);
      sky.addColorStop(0, '#1b2a4a'); sky.addColorStop(0.6, '#c46a4a'); sky.addColorStop(1, '#f2b46a');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 470);
      const rnd = seeded(509);
      g.fillStyle = '#ffe2a8'; g.beginPath(); g.arc(300, 400, 70, 0, Math.PI * 2); g.fill();
      // sea
      const sea = g.createLinearGradient(0, 420, 0, GROUND);
      sea.addColorStop(0, '#2a5a7a'); sea.addColorStop(1, '#0f2a40');
      g.fillStyle = sea; g.fillRect(-40, 420, W + 80, GROUND - 420);
      g.strokeStyle = 'rgba(255,226,168,.5)'; g.lineWidth = 2;
      for (let i = 0; i < 26; i++) { const wx = rnd() * W, wy = 430 + rnd() * 150; g.beginPath(); g.moveTo(wx, wy); g.quadraticCurveTo(wx + 15, wy - 5, wx + 30, wy); g.stroke(); }
      // island with palm on the horizon
      g.fillStyle = '#1d3a2a'; g.beginPath(); g.ellipse(1060, 425, 120, 22, 0, Math.PI, 0); g.fill();
      g.strokeStyle = '#1d3a2a'; g.lineWidth = 6; g.beginPath(); g.moveTo(1060, 410); g.quadraticCurveTo(1070, 360, 1050, 330); g.stroke();
      g.fillStyle = '#1d3a2a'; for (const a of [-2.6, -2, -1.2, -0.5]) { g.beginPath(); g.ellipse(1050 + Math.cos(a) * 26, 330 + Math.sin(a) * 12, 30, 7, a, 0, Math.PI * 2); g.fill(); }
      // the ship: mast, sails, rigging
      g.strokeStyle = '#3a2412'; g.lineWidth = 3;
      for (const [x1, x2] of [[640, 120], [640, 1180], [640, 260], [640, 1040]]) { g.beginPath(); g.moveTo(640, 40); g.lineTo(x2, GROUND - 40); g.stroke(); }
      g.fillStyle = '#5a3a1e'; g.fillRect(628, 20, 24, GROUND - 20);
      const sail = (y, w, h) => {
        g.fillStyle = '#efe2c4'; g.beginPath(); g.moveTo(640 - w / 2, y); g.lineTo(640 + w / 2, y);
        g.quadraticCurveTo(640 + w / 2 + 20, y + h / 2, 640 + w / 2, y + h); g.lineTo(640 - w / 2, y + h); g.quadraticCurveTo(640 - w / 2 + 20, y + h / 2, 640 - w / 2, y); g.fill();
        g.fillStyle = '#4a2e16'; g.fillRect(640 - w / 2 - 10, y - 6, w + 20, 8);
      };
      sail(70, 300, 130); sail(230, 380, 150);
      // skull flag
      g.fillStyle = '#151515'; g.fillRect(652, 22, 70, 44);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(687, 40, 10, 0, Math.PI * 2); g.fill(); g.fillRect(681, 46, 12, 8);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(672, 52); g.lineTo(702, 62); g.moveTo(702, 52); g.lineTo(672, 62); g.stroke();
      // railing
      g.fillStyle = '#4a2e16'; g.fillRect(-40, GROUND - 46, W + 80, 10);
      for (let x = -20; x < W + 40; x += 48) g.fillRect(x, GROUND - 40, 8, 40);
      // deck planks
      g.fillStyle = '#8a5a30'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#6e4522'; g.fillRect(-40, GROUND, W + 80, 6);
      g.strokeStyle = '#5a381a'; g.lineWidth = 2;
      for (let y = GROUND + 26; y < H + 40; y += 24) { g.beginPath(); g.moveTo(-40, y); g.lineTo(W + 40, y); g.stroke(); }
      for (let i = 0; i < 40; i++) { const px = rnd() * W, py = GROUND + 6 + Math.floor(rnd() * 5) * 24; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py + 20); g.stroke(); }
      // barrels
      for (const bx of [90, 1190]) {
        g.fillStyle = '#7a4a22'; g.fillRect(bx - 28, GROUND - 70, 56, 70);
        g.fillStyle = '#3a3a3a'; g.fillRect(bx - 30, GROUND - 60, 60, 6); g.fillRect(bx - 30, GROUND - 18, 60, 6);
      }
    } },
  { name: 'RETRO GRID', tr: 2, bpm: 158, shadow: '#14002a', dust: '255,120,220', fx: 'stars',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 470);
      sky.addColorStop(0, '#0a0020'); sky.addColorStop(0.7, '#3a0a5e'); sky.addColorStop(1, '#ff3f9e');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 510);
      const rnd = seeded(611);
      g.fillStyle = '#fff'; for (let i = 0; i < 80; i++) { g.globalAlpha = 0.3 + rnd() * 0.7; g.fillRect(rnd() * W, rnd() * 300 - 30, 2, 2); }
      g.globalAlpha = 1;
      // striped sunset sun
      g.save(); g.beginPath(); g.arc(640, 400, 170, Math.PI, 0); g.clip();
      const sun = g.createLinearGradient(0, 230, 0, 400);
      sun.addColorStop(0, '#ffe45e'); sun.addColorStop(1, '#ff3f9e');
      g.fillStyle = sun; g.fillRect(460, 220, 360, 190);
      g.fillStyle = '#3a0a5e'; for (let k = 0; k < 7; k++) g.fillRect(460, 300 + k * 15, 360, 3 + k * 1.2);
      g.restore();
      // wireframe mountains
      for (const [col, base, amp] of [['#1b0a3a', 470, 120], ['#2a0f52', 470, 70]]) {
        g.fillStyle = col; g.strokeStyle = '#00e5ff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-40, 470);
        for (let x = -40; x <= W + 40; x += 80) g.lineTo(x, base - (x % 160 === 0 ? amp * (0.5 + rnd() * 0.5) : rnd() * amp * 0.4));
        g.lineTo(W + 40, 470); g.closePath(); g.fill(); g.stroke();
      }
      // neon floor grid in perspective
      g.fillStyle = '#12002a'; g.fillRect(-40, 470, W + 80, H - 470 + 40);
      g.save(); g.shadowColor = '#ff3fd2'; g.shadowBlur = 8; g.strokeStyle = '#ff3fd2'; g.lineWidth = 2;
      for (let k = -14; k <= 14; k++) { g.beginPath(); g.moveTo(640 + k * 30, 470); g.lineTo(640 + k * 190, H + 40); g.stroke(); }
      for (let k = 0; k < 9; k++) { const y = 470 + Math.pow(k / 8, 1.8) * (H - 430); g.beginPath(); g.moveTo(-40, y); g.lineTo(W + 40, y); g.stroke(); }
      g.restore();
      g.save(); g.shadowColor = '#00e5ff'; g.shadowBlur = 14; g.strokeStyle = '#00e5ff'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke(); g.restore();
    } },
  { name: 'TOXIC LAB', tr: -2, bpm: 150, shadow: '#05140a', dust: '120,255,120', fx: 'bubbles',
    paint(g) {
      g.fillStyle = '#10161c'; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(907);
      g.strokeStyle = '#1d2730'; g.lineWidth = 3; for (let x = -40; x < W + 40; x += 160) g.strokeRect(x, -40, 160, GROUND + 40);
      for (let i = 0; i < 40; i++) { g.fillStyle = '#26323c'; g.beginPath(); g.arc(rnd() * W, rnd() * GROUND, 3, 0, Math.PI * 2); g.fill(); }
      // pipes
      g.fillStyle = '#4a5a66'; g.fillRect(-40, 60, W + 80, 22); g.fillRect(-40, 100, W + 80, 12);
      for (const x of [140, 560, 1000]) { g.fillStyle = '#4a5a66'; g.fillRect(x, 82, 18, 200); g.fillStyle = '#6a7a86'; g.fillRect(x - 6, 270, 30, 14); }
      // big glowing tanks with something floating inside
      const tank = (x, col) => {
        g.fillStyle = '#2a3640'; g.fillRect(x - 70, 170, 140, 16); g.fillRect(x - 70, 500, 140, 20);
        g.save(); g.shadowColor = col; g.shadowBlur = 30; g.fillStyle = col; g.globalAlpha = 0.55; g.fillRect(x - 60, 240, 120, 260); g.restore();
        g.fillStyle = 'rgba(200,255,220,.18)'; g.fillRect(x - 60, 186, 120, 314);
        g.fillStyle = 'rgba(0,40,20,.5)'; g.beginPath(); g.arc(x, 320, 22, 0, Math.PI * 2); g.fill(); g.fillRect(x - 6, 340, 12, 90);
        g.strokeStyle = '#7a8a96'; g.lineWidth = 4; g.strokeRect(x - 60, 186, 120, 314);
        g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x - 48, 196, 10, 290);
        for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.arc(x - 40 + rnd() * 80, 260 + rnd() * 230, 3 + rnd() * 5, 0, Math.PI * 2); g.fill(); }
      };
      tank(330, '#39ff14'); tank(950, '#00e5ff');
      // control desk with screens and buttons
      g.fillStyle = '#2a3640'; g.fillRect(560, 400, 180, 130);
      for (let k = 0; k < 3; k++) {
        g.fillStyle = '#0a1a10'; g.fillRect(572 + k * 56, 412, 48, 36);
        g.strokeStyle = '#39ff14'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 8; i++) g.lineTo(574 + k * 56 + i * 6, 430 + Math.sin(i + k) * 10); g.stroke();
      }
      for (let k = 0; k < 10; k++) { g.fillStyle = ['#ff3d00', '#39ff14', '#ffcc00'][k % 3]; g.beginPath(); g.arc(580 + k * 16, 478, 4, 0, Math.PI * 2); g.fill(); }
      // hazard stripes along the wall
      for (let k = -1; k * 40 < W + 40; k++) { g.fillStyle = k % 2 ? '#ffcc00' : '#1a1a1a'; g.beginPath(); g.moveTo(k * 40, GROUND - 24); g.lineTo(k * 40 + 40, GROUND - 24); g.lineTo(k * 40 + 20, GROUND); g.lineTo(k * 40 - 20, GROUND); g.fill(); }
      // metal grate floor with glowing puddles
      g.fillStyle = '#232b31'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.strokeStyle = '#2f3a42'; g.lineWidth = 2;
      for (let x = -40; x < W + 40; x += 28) { g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x, H + 40); g.stroke(); }
      for (let y = GROUND + 28; y < H + 40; y += 28) { g.beginPath(); g.moveTo(-40, y); g.lineTo(W + 40, y); g.stroke(); }
      for (const [x, w] of [[200, 120], [760, 160], [1120, 90]]) { g.save(); g.shadowColor = '#39ff14'; g.shadowBlur = 20; g.fillStyle = 'rgba(57,255,20,.6)'; g.beginPath(); g.ellipse(x, GROUND + 40, w / 2, 12, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    } },
  { name: 'SAVANNA', tr: 3, bpm: 132, shadow: '#5a3010', dust: '230,180,110',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 470);
      sky.addColorStop(0, '#3a1c5c'); sky.addColorStop(0.45, '#e8603c'); sky.addColorStop(1, '#ffcf6a');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 510);
      const rnd = seeded(1003);
      g.fillStyle = '#fff1b8'; g.beginPath(); g.arc(640, 430, 120, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#b5562e'; g.beginPath(); g.moveTo(-40, 470);
      for (let x = -40; x <= W + 40; x += 60) g.lineTo(x, 440 - Math.sin(x / 170) * 22 - rnd() * 10);
      g.lineTo(W + 40, 470); g.fill();
      const gr = g.createLinearGradient(0, 460, 0, GROUND); gr.addColorStop(0, '#c8862e'); gr.addColorStop(1, '#a8621e');
      g.fillStyle = gr; g.fillRect(-40, 460, W + 80, GROUND - 460);
      const ink = '#2a1408';
      const acacia = (x, y, k) => {
        g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 8 * k; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 * k, y - 110 * k); g.lineTo(x - 30 * k, y - 150 * k); g.moveTo(x + 6 * k, y - 110 * k); g.lineTo(x + 40 * k, y - 150 * k); g.stroke();
        g.beginPath(); g.ellipse(x + 5 * k, y - 160 * k, 120 * k, 22 * k, 0, 0, Math.PI * 2); g.fill(); g.lineCap = 'butt';
      };
      acacia(180, 480, 1.1); acacia(1040, 470, 0.9); acacia(820, 462, 0.5);
      const giraffe = (x, y, k) => {
        g.fillStyle = ink; g.strokeStyle = ink;
        g.beginPath(); g.ellipse(x, y - 60 * k, 34 * k, 16 * k, 0, 0, Math.PI * 2); g.fill();
        g.lineWidth = 5 * k; for (const dx of [-24, -14, 14, 24]) { g.beginPath(); g.moveTo(x + dx * k, y - 56 * k); g.lineTo(x + dx * k, y); g.stroke(); }
        g.lineWidth = 8 * k; g.beginPath(); g.moveTo(x + 26 * k, y - 66 * k); g.lineTo(x + 48 * k, y - 140 * k); g.stroke();
        g.beginPath(); g.ellipse(x + 54 * k, y - 142 * k, 12 * k, 6 * k, 0.4, 0, Math.PI * 2); g.fill();
      };
      giraffe(420, 470, 0.8); giraffe(500, 474, 0.65);
      g.strokeStyle = ink; g.lineWidth = 2;
      for (let i = 0; i < 7; i++) { const bx = 850 + rnd() * 300, by = 120 + rnd() * 120; g.beginPath(); g.moveTo(bx - 8, by); g.quadraticCurveTo(bx - 4, by - 5, bx, by); g.quadraticCurveTo(bx + 4, by - 5, bx + 8, by); g.stroke(); }
      g.strokeStyle = '#8a4f16'; g.lineWidth = 2;
      for (let i = 0; i < 160; i++) { const x = rnd() * W, h = 10 + rnd() * 24; g.beginPath(); g.moveTo(x, GROUND); g.lineTo(x + (rnd() - 0.5) * 10, GROUND - h); g.stroke(); }
      g.fillStyle = '#9a5a26'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#b8743a'; g.fillRect(-40, GROUND, W + 80, 6);
      for (let i = 0; i < 70; i++) { g.fillStyle = rnd() < 0.5 ? '#86491c' : '#b0703a'; g.beginPath(); g.ellipse(rnd() * W, GROUND + 14 + rnd() * 100, 3 + rnd() * 8, 2, 0, 0, Math.PI * 2); g.fill(); }
    } },
  { name: 'MUSHROOM GROVE', tr: -1, bpm: 136, shadow: '#0a0a1e', dust: '150,255,220', fx: 'fireflies',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#060818'); sky.addColorStop(0.7, '#14223a'); sky.addColorStop(1, '#1e3a40');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(1201);
      for (let i = 0; i < 9; i++) { const x = -20 + i * 160 + rnd() * 60, w = 30 + rnd() * 40; g.fillStyle = i % 2 ? '#0d1424' : '#101a2c'; g.fillRect(x, -40, w, GROUND + 40); }
      g.strokeStyle = '#1d3a2a'; g.lineWidth = 3;
      for (let i = 0; i < 14; i++) { const x = rnd() * W; g.beginPath(); g.moveTo(x, -40); g.quadraticCurveTo(x + 20, 80 + rnd() * 80, x - 10, 140 + rnd() * 160); g.stroke(); }
      const shroom = (x, h, rr, col) => {
        g.fillStyle = '#d8e8e0'; g.fillRect(x - rr * 0.18, GROUND - h, rr * 0.36, h);
        g.save(); g.shadowColor = col; g.shadowBlur = 30; g.fillStyle = col;
        g.beginPath(); g.ellipse(x, GROUND - h, rr, rr * 0.6, 0, Math.PI, 0); g.fill(); g.restore();
        g.fillStyle = 'rgba(255,255,255,.6)';
        for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x - rr * 0.6 + rnd() * rr * 1.2, GROUND - h - rnd() * rr * 0.45, 2 + rnd() * rr * 0.08, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, GROUND - h, rr * 0.9, rr * 0.12, 0, 0, Math.PI * 2); g.fill();
      };
      shroom(150, 260, 110, '#00e5ff'); shroom(1120, 300, 130, '#e040fb'); shroom(880, 150, 60, '#69f0ae'); shroom(390, 120, 50, '#ffab40');
      shroom(640, 200, 70, '#40c4ff'); shroom(1000, 90, 34, '#ff80ab'); shroom(280, 70, 26, '#b2ff59');
      const fog = g.createLinearGradient(0, 470, 0, GROUND); fog.addColorStop(0, 'rgba(100,255,220,0)'); fog.addColorStop(1, 'rgba(100,255,220,.18)');
      g.fillStyle = fog; g.fillRect(-40, 470, W + 80, GROUND - 470);
      g.fillStyle = '#14281e'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#2e6b4a'; g.fillRect(-40, GROUND, W + 80, 7);
      for (let i = 0; i < 80; i++) { g.fillStyle = rnd() < 0.3 ? 'rgba(105,240,174,.7)' : '#1c3a2a'; g.beginPath(); g.arc(rnd() * W, GROUND + 12 + rnd() * 100, 1.5 + rnd() * 3, 0, Math.PI * 2); g.fill(); }
    } },
  { name: 'BULLET TRAIN', tr: 4, bpm: 162, shadow: '#5a6070', dust: '220,220,230',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 430); sky.addColorStop(0, '#2b5fa8'); sky.addColorStop(1, '#bfe0ff');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 470);
      const rnd = seeded(1303);
      // snowy mountain far away
      g.fillStyle = '#7a8fb0'; g.beginPath(); g.moveTo(700, 430); g.lineTo(930, 200); g.lineTo(1160, 430); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(880, 250); g.lineTo(930, 200); g.lineTo(980, 250); g.lineTo(955, 240); g.lineTo(930, 258); g.lineTo(905, 240); g.fill();
      // city rushing past
      for (let i = 0; i < 30; i++) { const x = rnd() * W, h = 40 + rnd() * 120; g.fillStyle = `rgba(70,90,130,${0.4 + rnd() * 0.3})`; g.fillRect(x, 430 - h, 30 + rnd() * 50, h); }
      g.fillStyle = '#4f7a4a'; g.fillRect(-40, 420, W + 80, GROUND - 420);
      g.fillStyle = '#5f8a54'; for (let i = 0; i < 18; i++) g.fillRect(rnd() * W, 440 + rnd() * 140, 120 + rnd() * 200, 4);
      // power-line poles and wire
      for (let x = 40; x < W + 40; x += 300) { g.fillStyle = '#3a3a44'; g.fillRect(x, 290, 10, GROUND - 290); g.fillRect(x - 30, 290, 70, 8); }
      g.strokeStyle = '#2a2a33'; g.lineWidth = 2; g.beginPath(); g.moveTo(-40, 296); g.lineTo(W + 40, 296); g.stroke();
      // speed lines
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
      for (let i = 0; i < 46; i++) { const y = rnd() * (GROUND - 20), x = rnd() * W; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 60 + rnd() * 160, y); g.stroke(); }
      // the train roof you fight on
      g.fillStyle = '#e8ecf2'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#ffffff'; g.fillRect(-40, GROUND, W + 80, 6);
      g.fillStyle = '#1e4fa8'; g.fillRect(-40, GROUND + 78, W + 80, 14);
      g.fillStyle = '#9aa3b0'; for (let x = 60; x < W; x += 260) { g.fillRect(x, GROUND + 22, 120, 22); g.fillStyle = '#b8c0cc'; g.fillRect(x + 10, GROUND + 16, 100, 6); g.fillStyle = '#9aa3b0'; }
      g.strokeStyle = '#aab2bf'; g.lineWidth = 2; for (let x = -40; x < W + 40; x += 320) { g.beginPath(); g.moveTo(x, GROUND + 6); g.lineTo(x, H + 40); g.stroke(); }
    } },
  { name: 'AURORA LAKE', tr: -4, bpm: 124, shadow: '#0a1a2a', dust: '220,240,255', fx: 'snow',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 460); sky.addColorStop(0, '#020814'); sky.addColorStop(1, '#0f2a44');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 500);
      const rnd = seeded(1409);
      g.fillStyle = '#fff'; for (let i = 0; i < 120; i++) { g.globalAlpha = 0.3 + rnd() * 0.7; g.fillRect(rnd() * W, rnd() * 400, 1.5, 1.5); }
      g.globalAlpha = 1;
      // aurora ribbons
      for (const [col, y0, amp] of [['rgba(80,255,170,', 120, 60], ['rgba(120,160,255,', 170, 50], ['rgba(200,120,255,', 90, 40]]) {
        for (let x = -40; x < W + 40; x += 6) {
          const y = y0 + Math.sin(x / 140) * amp + Math.sin(x / 53) * 14;
          const gr = g.createLinearGradient(0, y - 110, 0, y + 20);
          gr.addColorStop(0, col + '0)'); gr.addColorStop(0.8, col + '.35)'); gr.addColorStop(1, col + '0)');
          g.fillStyle = gr; g.fillRect(x, y - 110, 6, 130);
        }
      }
      g.fillStyle = '#1a2c44'; g.beginPath(); g.moveTo(-40, 456);
      for (let x = -40; x <= W + 40; x += 110) g.lineTo(x, 300 + rnd() * 120);
      g.lineTo(W + 40, 456); g.fill();
      const pine = (x, h) => {
        g.fillStyle = '#0c1a24';
        for (let k = 0; k < 3; k++) { const w = h * (0.45 - k * 0.1); g.beginPath(); g.moveTo(x - w, 456 - k * h * 0.28); g.lineTo(x, 456 - h - k * h * 0.05); g.lineTo(x + w, 456 - k * h * 0.28); g.fill(); }
      };
      for (let i = 0; i < 16; i++) pine(rnd() * W, 50 + rnd() * 60);
      // cabin with a warm window
      g.fillStyle = '#3a2416'; g.fillRect(1060, 400, 120, 56);
      g.fillStyle = '#e8f4ff'; g.beginPath(); g.moveTo(1050, 402); g.lineTo(1120, 360); g.lineTo(1190, 402); g.fill();
      g.fillStyle = '#ffcf5a'; g.fillRect(1085, 418, 24, 20);
      // frozen lake reflecting the lights
      const lake = g.createLinearGradient(0, 455, 0, GROUND); lake.addColorStop(0, '#2a5a6a'); lake.addColorStop(1, '#16303e');
      g.fillStyle = lake; g.fillRect(-40, 455, W + 80, GROUND - 455);
      g.fillStyle = 'rgba(80,255,170,.16)'; for (let i = 0; i < 10; i++) g.fillRect(rnd() * W, 470 + rnd() * 110, 80 + rnd() * 160, 3);
      g.fillStyle = '#dceaf5'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#ffffff'; g.fillRect(-40, GROUND, W + 80, 6);
      g.strokeStyle = 'rgba(120,160,200,.5)'; g.lineWidth = 1.5;
      for (let i = 0; i < 14; i++) { const x = rnd() * W, y = GROUND + 20 + rnd() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + rnd() * 40, y + (rnd() - 0.5) * 20); g.lineTo(x + 50 + rnd() * 60, y + (rnd() - 0.5) * 20); g.stroke(); }
    } },
  { name: 'SAKURA BRIDGE', tr: 2, bpm: 128, shadow: '#3a1028', dust: '255,190,220', fx: 'petals',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 470); sky.addColorStop(0, '#5c3a7a'); sky.addColorStop(0.6, '#f48fb1'); sky.addColorStop(1, '#ffe0b2');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 510);
      const rnd = seeded(1501);
      g.fillStyle = '#fff3e0'; g.beginPath(); g.arc(980, 170, 60, 0, Math.PI * 2); g.fill();
      for (const [col, base, amp] of [['#9a6b9e', 380, 120], ['#7a4f80', 430, 80]]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(-40, 470);
        for (let x = -40; x <= W + 40; x += 80) g.lineTo(x, base - Math.abs(Math.sin(x / 260 + base)) * amp - rnd() * 20);
        g.lineTo(W + 40, 470); g.fill();
      }
      // pagoda far away
      g.fillStyle = '#4a2a50';
      for (let k = 0; k < 4; k++) { const w = 70 - k * 12, y = 400 - k * 34; g.fillRect(170 - w * 0.35, y - 26, w * 0.7, 26); g.beginPath(); g.moveTo(170 - w, y - 22); g.lineTo(170, y - 40); g.lineTo(170 + w, y - 22); g.fill(); }
      // river
      const riv = g.createLinearGradient(0, 470, 0, GROUND); riv.addColorStop(0, '#80cbc4'); riv.addColorStop(1, '#4a8a96');
      g.fillStyle = riv; g.fillRect(-40, 465, W + 80, GROUND - 465);
      g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 18; i++) g.fillRect(rnd() * W, 480 + rnd() * 100, 30 + rnd() * 70, 2);
      // red arched bridge in the back
      g.strokeStyle = '#c62828'; g.lineWidth = 12; g.beginPath(); g.moveTo(420, 470); g.quadraticCurveTo(640, 360, 860, 470); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(420, 440); g.quadraticCurveTo(640, 330, 860, 440); g.stroke();
      for (let k = 0; k <= 8; k++) { const x = 420 + k * 55, y = 470 - Math.sin(k / 8 * Math.PI) * 55; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 30); g.stroke(); }
      // cherry trees
      const tree = (x, k) => {
        g.strokeStyle = '#3e2723'; g.lineCap = 'round';
        g.lineWidth = 16 * k; g.beginPath(); g.moveTo(x, GROUND); g.quadraticCurveTo(x + 20 * k, GROUND - 120 * k, x - 10 * k, GROUND - 220 * k); g.stroke();
        g.lineWidth = 7 * k; g.beginPath(); g.moveTo(x + 5 * k, GROUND - 150 * k); g.lineTo(x + 90 * k, GROUND - 230 * k); g.moveTo(x, GROUND - 180 * k); g.lineTo(x - 80 * k, GROUND - 250 * k); g.stroke();
        for (let i = 0; i < 26; i++) {
          g.fillStyle = ['#f8bbd0', '#f48fb1', '#fce4ec'][i % 3];
          g.beginPath(); g.arc(x - 120 * k + rnd() * 240 * k, GROUND - 300 * k + rnd() * 120 * k, (20 + rnd() * 26) * k, 0, Math.PI * 2); g.fill();
        }
        g.lineCap = 'butt';
      };
      tree(90, 1.1); tree(1190, 1); tree(1000, 0.55);
      // wooden deck
      g.fillStyle = '#8d5a3a'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#a86e48'; g.fillRect(-40, GROUND, W + 80, 7);
      g.strokeStyle = '#6d4228'; g.lineWidth = 2; for (let x = -40; x < W + 40; x += 64) { g.beginPath(); g.moveTo(x, GROUND + 7); g.lineTo(x, H + 40); g.stroke(); }
      g.fillStyle = '#f8bbd0'; for (let i = 0; i < 40; i++) { g.beginPath(); g.ellipse(rnd() * W, GROUND + 10 + rnd() * 100, 4, 2.5, rnd() * 3, 0, Math.PI * 2); g.fill(); }
    } },
  { name: 'COLOSSEUM', tr: 0, bpm: 140, shadow: '#5a3a1a', dust: '230,200,150', fx: 'sand',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 300); sky.addColorStop(0, '#3d7fd6'); sky.addColorStop(1, '#bfe3ff');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 360);
      const rnd = seeded(1601);
      g.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y] of [[200, 70], [760, 50], [1100, 100]]) for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 30, y + (k % 2) * 8, 24, 0, Math.PI * 2); g.fill(); }
      // the arena wall, three rows of arches
      g.fillStyle = '#d7b98a'; g.fillRect(-40, 140, W + 80, GROUND - 140);
      for (let row = 0; row < 3; row++) {
        const y = 170 + row * 110, w = 70, h = 80;
        for (let x = -20 + (row % 2) * 40; x < W + 40; x += 100) {
          g.fillStyle = '#5a4026'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.fill();
          if (rnd() < 0.8) for (let k = 0; k < 3; k++) { g.fillStyle = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#fff'][Math.floor(rnd() * 5)]; g.beginPath(); g.arc(x + 15 + k * 20, y + h - 14, 7, 0, Math.PI * 2); g.fill(); }
        }
        g.fillStyle = '#c4a374'; g.fillRect(-40, y + h, W + 80, 12);
      }
      g.fillStyle = '#b8955f'; g.fillRect(-40, 130, W + 80, 14);
      // banners
      for (const [x, col] of [[160, '#b71c1c'], [640, '#4a148c'], [1120, '#b71c1c']]) {
        g.fillStyle = col; g.beginPath(); g.moveTo(x - 30, 150); g.lineTo(x + 30, 150); g.lineTo(x + 30, 300); g.lineTo(x, 280); g.lineTo(x - 30, 300); g.fill();
        g.fillStyle = '#ffd54f'; g.beginPath(); g.arc(x, 200, 14, 0, Math.PI * 2); g.fill();
      }
      // low wall around the sand
      g.fillStyle = '#8a6a44'; g.fillRect(-40, GROUND - 40, W + 80, 40);
      g.fillStyle = '#a6845a'; g.fillRect(-40, GROUND - 44, W + 80, 6);
      // sand floor
      g.fillStyle = '#e2c48e'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#f0d6a4'; g.fillRect(-40, GROUND, W + 80, 6);
      for (let i = 0; i < 90; i++) { g.fillStyle = rnd() < 0.5 ? '#cfae74' : '#f3dcae'; g.beginPath(); g.ellipse(rnd() * W, GROUND + 14 + rnd() * 100, 2 + rnd() * 6, 1.5, 0, 0, Math.PI * 2); g.fill(); }
    } },
  { name: 'WILD WEST', tr: -3, bpm: 118, shadow: '#4a2a10', dust: '220,170,110', fx: 'sand',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 470); sky.addColorStop(0, '#ff8a3d'); sky.addColorStop(0.6, '#ffc46b'); sky.addColorStop(1, '#ffe7a8');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 510);
      const rnd = seeded(1709);
      g.fillStyle = '#fff4c2'; g.beginPath(); g.arc(240, 330, 70, 0, Math.PI * 2); g.fill();
      // mesas
      g.fillStyle = '#c0582c';
      for (const [x, w, h] of [[80, 260, 130], [520, 180, 90], [900, 320, 160]]) { g.beginPath(); g.moveTo(x, 470); g.lineTo(x + 30, 470 - h); g.lineTo(x + w - 30, 470 - h); g.lineTo(x + w, 470); g.fill(); }
      g.fillStyle = '#d9824a'; g.fillRect(-40, 460, W + 80, GROUND - 460);
      // saloon
      const sx = 720, sy = 300;
      g.fillStyle = '#7a4a26'; g.fillRect(sx, sy, 300, GROUND - sy);
      g.fillStyle = '#8f5a30'; g.fillRect(sx - 10, sy - 60, 320, 70);
      g.fillStyle = '#f3e3b0'; g.fillRect(sx + 50, sy - 48, 220, 44);
      g.fillStyle = '#4a2a10'; g.font = 'bold 34px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('SALOON', sx + 160, sy - 13);
      g.fillStyle = '#5a3418'; g.fillRect(sx - 20, sy + 90, 340, 12);
      for (let k = 0; k < 6; k++) g.fillRect(sx - 10 + k * 64, sy + 100, 8, GROUND - sy - 100);
      g.fillStyle = '#2a1608'; g.fillRect(sx + 40, sy + 20, 60, 50); g.fillRect(sx + 200, sy + 20, 60, 50);
      g.fillStyle = '#ffcc66'; g.fillRect(sx + 45, sy + 25, 50, 40); g.fillRect(sx + 205, sy + 25, 50, 40);
      g.fillStyle = '#a0662e'; g.fillRect(sx + 120, sy + 170, 26, 60); g.fillRect(sx + 154, sy + 170, 26, 60);           // swing doors
      // water tower
      g.strokeStyle = '#5a3418'; g.lineWidth = 6;
      for (const dx of [-30, 30]) { g.beginPath(); g.moveTo(440 + dx, GROUND); g.lineTo(440 + dx * 0.7, 330); g.stroke(); }
      g.fillStyle = '#7a4a26'; g.fillRect(395, 260, 90, 75); g.fillStyle = '#5a3418'; g.beginPath(); g.moveTo(390, 262); g.lineTo(440, 230); g.lineTo(490, 262); g.fill();
      // cacti
      const cactus = (x, k) => {
        g.fillStyle = '#2e7d32'; g.fillRect(x - 9 * k, GROUND - 110 * k, 18 * k, 110 * k);
        g.fillRect(x - 32 * k, GROUND - 70 * k, 23 * k, 10 * k); g.fillRect(x - 32 * k, GROUND - 95 * k, 10 * k, 30 * k);
        g.fillRect(x + 9 * k, GROUND - 55 * k, 20 * k, 10 * k); g.fillRect(x + 19 * k, GROUND - 80 * k, 10 * k, 30 * k);
      };
      cactus(120, 1.2); cactus(1180, 0.9); cactus(600, 0.6);
      // tumbleweed
      g.strokeStyle = '#8a5a2a'; g.lineWidth = 2; for (let k = 0; k < 10; k++) { g.beginPath(); g.arc(300, GROUND - 22, 18 - k, rnd() * 6, rnd() * 6 + 3); g.stroke(); }
      g.fillStyle = '#b8743a'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#cf8a4a'; g.fillRect(-40, GROUND, W + 80, 6);
      g.strokeStyle = 'rgba(90,50,20,.4)'; g.lineWidth = 3; for (const y of [GROUND + 40, GROUND + 70]) { g.beginPath(); g.moveTo(-40, y); g.lineTo(W + 40, y); g.stroke(); }
      for (let i = 0; i < 50; i++) { g.fillStyle = rnd() < 0.5 ? '#9a5e2a' : '#d49a5a'; g.beginPath(); g.arc(rnd() * W, GROUND + 12 + rnd() * 100, 1.5 + rnd() * 3, 0, Math.PI * 2); g.fill(); }
    } },
  { name: 'CRYSTAL CAVE', tr: -5, bpm: 130, shadow: '#0a0618', dust: '200,160,255', fx: 'fireflies',
    paint(g) {
      const bg = g.createLinearGradient(0, -40, 0, GROUND); bg.addColorStop(0, '#0a0614'); bg.addColorStop(1, '#241640');
      g.fillStyle = bg; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(1811);
      // back rock wall shapes
      g.fillStyle = '#1a1030'; g.beginPath(); g.moveTo(-40, GROUND);
      for (let x = -40; x <= W + 40; x += 70) g.lineTo(x, 300 + rnd() * 160);
      g.lineTo(W + 40, GROUND); g.fill();
      // stalactites
      g.fillStyle = '#2a1c44';
      for (let x = -20; x < W + 40; x += 45 + rnd() * 40) { const h = 40 + rnd() * 130, w = 14 + rnd() * 24; g.beginPath(); g.moveTo(x - w, -40); g.lineTo(x + w, -40); g.lineTo(x, h); g.fill(); }
      // glowing crystal clusters
      const crystal = (x, y, k, col) => {
        g.save(); g.shadowColor = col; g.shadowBlur = 26;
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i - 2) * 0.35, h = (70 + rnd() * 60) * k, w = 13 * k;
          g.fillStyle = i % 2 ? col : shade(col, 0.35);
          g.beginPath(); g.moveTo(x - w * Math.sin(a + Math.PI / 2), y); g.lineTo(x + Math.cos(a) * h, y + Math.sin(a) * h); g.lineTo(x + w * Math.sin(a + Math.PI / 2), y); g.fill();
        }
        g.restore();
      };
      crystal(130, GROUND, 1.4, '#b388ff'); crystal(1150, GROUND, 1.2, '#18ffff'); crystal(520, 470, 0.7, '#ff80ab'); crystal(860, 440, 0.8, '#b388ff'); crystal(330, 400, 0.5, '#18ffff');
      // underground pool
      g.save(); g.shadowColor = '#18ffff'; g.shadowBlur = 30; g.fillStyle = 'rgba(24,255,255,.25)'; g.beginPath(); g.ellipse(700, GROUND - 6, 240, 18, 0, 0, Math.PI * 2); g.fill(); g.restore();
      // rock floor
      g.fillStyle = '#2a2040'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#3c2e5a'; g.fillRect(-40, GROUND, W + 80, 6);
      for (let i = 0; i < 60; i++) { g.fillStyle = rnd() < 0.2 ? 'rgba(179,136,255,.8)' : '#1e1632'; g.beginPath(); g.arc(rnd() * W, GROUND + 14 + rnd() * 100, 2 + rnd() * 5, 0, Math.PI * 2); g.fill(); }
    } },
  { name: 'CITY ROOFTOP', tr: 1, bpm: 154, shadow: '#05060c', dust: '180,200,255', fx: 'rain',
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, 470); sky.addColorStop(0, '#05070f'); sky.addColorStop(1, '#1a2240');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, 510);
      const rnd = seeded(1907);
      g.fillStyle = '#e8eaf6'; g.beginPath(); g.arc(1080, 110, 40, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#05070f'; g.beginPath(); g.arc(1095, 100, 36, 0, Math.PI * 2); g.fill();
      // far and near skylines with lit windows
      for (const [col, minH, maxH, wcol] of [['#111830', 120, 280, 'rgba(255,230,150,.35)'], ['#0a0f20', 60, 200, 'rgba(255,220,120,.7)']]) {
        for (let x = -40; x < W + 40;) {
          const w = 50 + rnd() * 90, h = minH + rnd() * (maxH - minH), y = 470 - h;
          g.fillStyle = col; g.fillRect(x, y, w, h);
          for (let wy = y + 10; wy < 460; wy += 16) for (let wx = x + 6; wx < x + w - 8; wx += 12) if (rnd() < 0.35) { g.fillStyle = wcol; g.fillRect(wx, wy, 5, 8); }
          x += w + 4;
        }
      }
      // neon sign
      g.save(); g.shadowColor = '#ff4081'; g.shadowBlur = 20; g.strokeStyle = '#ff4081'; g.lineWidth = 4; g.strokeRect(120, 330, 220, 70);
      g.fillStyle = '#ff80ab'; g.font = 'bold 40px Impact, sans-serif'; g.textAlign = 'center'; g.fillText('NOODLES', 230, 380); g.restore();
      g.fillStyle = '#222'; g.fillRect(150, 400, 8, 70); g.fillRect(300, 400, 8, 70);
      // rooftop water tank and antenna
      g.strokeStyle = '#2a2f40'; g.lineWidth = 6; for (const dx of [-26, 26]) { g.beginPath(); g.moveTo(1000 + dx, GROUND); g.lineTo(1000 + dx, 470); g.stroke(); }
      g.fillStyle = '#3a3028'; g.fillRect(950, 390, 100, 80); g.beginPath(); g.moveTo(945, 392); g.lineTo(1000, 360); g.lineTo(1055, 392); g.fill();
      g.strokeStyle = '#3a3f50'; g.lineWidth = 3; g.beginPath(); g.moveTo(620, GROUND - 40); g.lineTo(620, 330); g.moveTo(600, 360); g.lineTo(640, 360); g.moveTo(606, 390); g.lineTo(634, 390); g.stroke();
      g.fillStyle = '#ff1744'; g.beginPath(); g.arc(620, 326, 5, 0, Math.PI * 2); g.fill();
      // parapet
      g.fillStyle = '#2c3142'; g.fillRect(-40, GROUND - 30, W + 80, 30); g.fillStyle = '#3a4054'; g.fillRect(-40, GROUND - 34, W + 80, 6);
      // vents
      for (const x of [420, 780]) { g.fillStyle = '#4a5064'; g.fillRect(x, GROUND - 70, 70, 40); g.fillStyle = '#2a2f40'; for (let k = 0; k < 4; k++) g.fillRect(x + 6, GROUND - 64 + k * 9, 58, 4); }
      g.fillStyle = '#30343f'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.fillStyle = '#41465a'; g.fillRect(-40, GROUND, W + 80, 5);
      for (let i = 0; i < 120; i++) { g.fillStyle = rnd() < 0.5 ? '#262a33' : '#3c4150'; g.fillRect(rnd() * W, GROUND + 8 + rnd() * 110, 3, 3); }
      for (const [x, w] of [[260, 140], [900, 180]]) { g.fillStyle = 'rgba(120,150,255,.18)'; g.beginPath(); g.ellipse(x, GROUND + 50, w / 2, 9, 0, 0, Math.PI * 2); g.fill(); }
    } },
  { name: 'VOID RIFT', tr: 0, bpm: 156, track: 'boss', shadow: '#05020a', dust: '180,120,255', secret: true,
    paint(g) {
      const sky = g.createLinearGradient(0, -40, 0, GROUND);
      sky.addColorStop(0, '#05010c'); sky.addColorStop(0.55, '#1d0838'); sky.addColorStop(1, '#4a0d45');
      g.fillStyle = sky; g.fillRect(-40, -40, W + 80, GROUND + 40);
      const rnd = seeded(23);
      g.fillStyle = '#fff';
      for (let i = 0; i < 70; i++) { g.globalAlpha = 0.2 + rnd() * 0.6; g.fillRect(rnd() * W, rnd() * 420 - 30, 2, 2); }
      g.globalAlpha = 1;
      // the rift: a glowing crack in the sky
      g.save(); g.shadowColor = '#ff3cd2'; g.shadowBlur = 40; g.fillStyle = '#ff9cf0';
      g.beginPath(); let y = -40, x = W * 0.5; g.moveTo(x, y);
      const pts = [];
      while (y < 330) { y += 25 + rnd() * 25; x += (rnd() - 0.5) * 70; pts.push([x, y]); }
      pts.forEach(([px, py], i) => g.lineTo(px + 10 + (i % 2) * 8, py));
      pts.reverse().forEach(([px, py], i) => g.lineTo(px - 10 - (i % 2) * 8, py));
      g.closePath(); g.fill(); g.restore();
      // floating rocks
      for (let i = 0; i < 9; i++) {
        const rx = rnd() * W, ry = 120 + rnd() * 300, rs = 14 + rnd() * 30;
        g.fillStyle = '#1a0f26'; g.beginPath();
        g.moveTo(rx - rs, ry); g.lineTo(rx - rs * 0.4, ry - rs * 0.6); g.lineTo(rx + rs * 0.6, ry - rs * 0.5); g.lineTo(rx + rs, ry); g.lineTo(rx + rs * 0.2, ry + rs * 1.1); g.closePath(); g.fill();
        g.strokeStyle = '#b44cff'; g.lineWidth = 2; g.beginPath(); g.moveTo(rx - rs * 0.4, ry - rs * 0.6); g.lineTo(rx + rs * 0.6, ry - rs * 0.5); g.stroke();
      }
      // spires
      for (let i = 0; i < 14; i++) {
        const sx = rnd() * (W + 80) - 40, sh = 80 + rnd() * 200, sw = 20 + rnd() * 30;
        g.fillStyle = i % 2 ? '#150a22' : '#1e0f30';
        g.beginPath(); g.moveTo(sx - sw, GROUND); g.lineTo(sx, GROUND - sh); g.lineTo(sx + sw, GROUND); g.fill();
      }
      g.fillStyle = '#120a1c'; g.fillRect(-40, GROUND, W + 80, H - GROUND + 40);
      g.save(); g.shadowColor = '#b44cff'; g.shadowBlur = 14; g.strokeStyle = '#b44cff'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-40, GROUND); g.lineTo(W + 40, GROUND); g.stroke(); g.restore();
      g.strokeStyle = '#3a1f55'; g.lineWidth = 2;
      for (let i = 0; i < 10; i++) { const cx = rnd() * W; g.beginPath(); g.moveTo(cx, GROUND + 4); g.lineTo(cx + 20, GROUND + 30); g.lineTo(cx + 5, GROUND + 60); g.stroke(); }
    } },
];
for (const s of STAGES) s.bg = stageCanvas(s.paint);
const VOID_STAGE = STAGES.find(s => s.secret);
const visibleStages = () => STAGES.filter(s => !s.secret || save.cleared.length > 0);

// ---------------------------------------------------------------------------
// Fighter
// ---------------------------------------------------------------------------
const CONTROL_STATES = ['idle', 'walk', 'crouch', 'block'];

class Fighter {
  constructor(char, alt) {
    this.char = char; this.stats = { ...char.stats }; this.sc = char.sc; this.wins = 0;
    this.boss = !!char.boss; this.possessed = false; this.enraged = false; this.pendingRoar = false;
    this.look = { color: alt ? char.alt[0] : char.color, dark: alt ? char.alt[1] : char.dark, accent: char.accent, acc: char.acc, line: char.line, sc: char.sc,
                  eye: char.boss ? '#ff3355' : null };
    this.reset(300, 1);
  }

  possess() { this.possessed = true; this.look.eye = '#e2a6ff'; }

  // Boss-only moves: orbs, spikes, dive, roar
  startBossMove(kind) {
    Object.assign(this, { state: 'special', spKind: kind, at: 0, hitDone: false, spawned: false, slamDown: false, count: 0, baseF: this.f, vx: 0 });
    this.atkId++;
    if (kind === 'roar') {
      game.superStart(this, 'THE VOID KING IS ENRAGED!', 'PHASE 2');
      sfx.roar();
    } else {
      game.callout(this, { orbs: 'VOID ORBS', spikes: 'RIFT SPIKES', dive: 'SHADOW DIVE' }[kind]);
    }
  }

  reset(x, f) {
    Object.assign(this, {
      x, f, air: 0, vx: 0, vy: 0, hp: 100, trail: 100, state: 'idle', at: 0, action: null,
      walkPh: 0, hitDone: false, stun: 0, timer: 0, inv: 0, hist: [], lastAtk: null, lastAtkEnd: -9,
      atkId: 0, jk: false, jkT: 0, clock: Math.random() * 3, combo: 0, frozen: 0, alpha: 1, hover: false, flinch: 0, armor: 0,
      meter: this.meter || 0, readyShown: false, spKind: null, poison: 0, cut: null, hitWall: false,
      focus: null, focusT: 0, lastAtt: null, lastAttT: -9, hitSide: { '-1': null, '1': null }, breakT: -9, revT: 0, revived: false,
    });
    this.pose = { ...POSES.stance };
    this.skel = skeleton(this.pose, x, 0, f, this.sc);
  }

  get grounded() { return this.air <= 0 && this.vy === 0; }
  get canAct() { return CONTROL_STATES.includes(this.state); }
  get attacking() { return this.state === 'attack' || this.state === 'special' || (this.state === 'jump' && this.jk); }
  get downed() { return ['down', 'lying', 'getup'].includes(this.state); }

  startAttack(name) {
    Object.assign(this, { state: 'attack', action: name, at: 0, hitDone: false, vx: 0 });
    this.atkId++;
    sfx.whoosh();
  }

  startSpecial() {
    this.meter = 0;
    Object.assign(this, { state: 'special', spKind: this.char.special, at: 0, hitDone: false, spawned: false,
      slamDown: false, lastSeg: -1, baseF: this.f, vx: 0, count: 0, hitWall: false });
    this.atkId++;
    game.superStart(this);
  }

  endSpecial(opp) {
    this.state = 'idle'; this.alpha = 1; this.lastAtk = null; this.hover = false;
    this.f = Math.sign(opp.x - this.x) || this.f;
  }

  update(dt, inp, opp) {
    this.clock += dt;
    if (this.inv > 0) this.inv -= dt;
    if (this.frozen > 0) this.frozen -= dt;
    if (this.flinch > 0) this.flinch -= dt;
    if (this.poison > 0) {
      this.poison -= dt;
      if (this.hp > 1 && game.phase === 'fight') this.hp = Math.max(1, this.hp - 2.2 * dt);
      if (Math.random() < dt * 9) game.part({ x: this.skel.head[0] + (Math.random() - 0.5) * 30, y: this.skel.head[1], vx: 0, vy: -50, life: 0.6, color: Math.random() < 0.5 ? '#7dff6a' : '#b45cff', shape: 'dot', r: 3 + Math.random() * 3, g: -40 });
    }
    if (this.boss) this.meter = 0;
    if (this.meter >= 100 && !this.readyShown) { this.readyShown = true; sfx.ready(); }
    if (this.meter < 100) this.readyShown = false;
    const st = this.stats;

    if (this.canAct) {
      this.f = Math.sign(opp.x - this.x) || this.f;
      const fwd = this.f > 0 ? inp.right : inp.left, back = this.f > 0 ? inp.left : inp.right;
      if (inp.specialP && this.meter >= 100) {
        this.startSpecial();
      } else if (inp.upP) {
        Object.assign(this, { state: 'jump', vy: -800 * st.jmp, air: 0.01, jk: false, vx: (fwd ? 1 : back ? -1 : 0) * this.f * 280 * st.spd });
        sfx.jump();
      } else if (inp.punchP) {
        if (inp.down) this.startAttack('uppercut');
        else if (this.lastAtk === 'jab' && this.clock - this.lastAtkEnd < 0.35) this.startAttack('cross');
        else this.startAttack('jab');
      } else if (inp.kickP) {
        this.startAttack(fwd ? 'highkick' : 'kick');
      } else if (inp.block) {
        this.state = 'block'; this.vx = 0;
      } else if (inp.down) {
        this.state = 'crouch'; this.vx = 0;
      } else if (fwd || back) {
        this.state = 'walk';
        this.vx = (fwd ? 270 : -210) * this.f * st.spd;
        this.walkPh += dt * 11 * st.spd * (fwd ? 1 : -1);
      } else {
        this.state = 'idle'; this.vx = 0;
      }
    } else if (this.state === 'attack') {
      this.at += dt;
      const a = ACTIONS[this.action];
      this.vx = a.lunge && this.at < a.active[1] ? this.f * a.lunge : 0;
      if (this.at >= a.dur) { this.lastAtk = this.action; this.lastAtkEnd = this.clock; this.state = 'idle'; }
    } else if (this.state === 'jump') {
      if (inp.kickP && !this.jk) { this.jk = true; this.jkT = 0; this.hitDone = false; this.atkId++; sfx.whoosh(); }
      if (this.jk) this.jkT += dt;
    } else if (this.state === 'special') {
      this.updateSpecial(dt, opp);
    } else if (this.state === 'hurt') {
      this.stun -= dt; this.vx *= Math.exp(-dt * (this.frozen > 0 ? 14 : 8));
      if (this.stun <= 0) { this.state = 'idle'; this.frozen = 0; }
    } else if (this.state === 'lying') {
      this.vx *= Math.exp(-dt * 10); this.timer -= dt;
      if (this.timer <= 0 && this.hp > 0) { this.state = 'getup'; this.timer = 0.35; this.inv = 0.7; }
    } else if (this.state === 'getup' || this.state === 'recover') {
      this.timer -= dt; this.vx *= Math.exp(-dt * 10);
      if (this.timer <= 0) this.state = 'idle';
    } else if (this.state === 'win') {
      this.vx = 0;
    }

    // physics
    this.x += this.vx * dt;
    if (!this.hover && (this.air > 0 || this.vy < 0)) {
      this.vy += GRAV * ((game.stage && game.stage.grav) || 1) * (game.gravMul || 1) * dt;
      this.air -= this.vy * dt;
      if (this.air <= 0) { this.air = 0; this.vy = 0; this.land(); }
    }
    this.x = clamp(this.x, 60, W - 60);

    // ease the drawn pose toward the target pose (a frozen fighter keeps its pose)
    if (!(this.frozen > 0 && this.state === 'hurt')) {
      const target = this.targetPose();
      const k = 1 - Math.exp(-dt * (this.attacking ? 42 : 18));
      for (const key of KEYS) this.pose[key] += (target[key] - this.pose[key]) * k;
    }
    this.skel = skeleton(this.pose, this.x, this.air, this.f, this.sc);
    this.hist.unshift(this.skel);
    if (this.hist.length > 8) this.hist.pop();
  }

  updateSpecial(dt, opp) {
    this.at += dt;
    const t = this.at;
    switch (this.spKind) {
      case 'fireball': case 'ice':
        this.vx = 0;
        if (!this.spawned && t >= 0.16) { this.spawned = true; const h = this.skel.ff; game.spawnProj(this, this.spKind, [h[0] + this.f * 12, h[1]]); }
        if (t >= 0.55) this.endSpecial(opp);
        break;
      case 'dash': {
        const live = t >= 0.08 && t <= 0.4 && !this.hitDone;
        if (t >= 0.08 && !this.spawned) { this.spawned = true; sfx.zap(); }
        this.vx = live ? this.f * 1150 : 0;
        if (live) game.zap(this);
        if (this.hitDone && t < 0.4) this.at = 0.4;
        if (t >= 0.6) this.endSpecial(opp);
        break;
      }
      case 'teleport':
        if (t < 0.15) { this.alpha = 1 - t / 0.15; this.inv = 0.2; }
        else if (!this.spawned) {
          this.spawned = true; game.poof(this.skel.hip); sfx.poof();
          const side = Math.sign(opp.x - this.x) || this.f;
          this.x = clamp(opp.x + side * 80, 60, W - 60);
          this.f = Math.sign(opp.x - this.x) || -side;
          this.skel = skeleton(this.pose, this.x, this.air, this.f, this.sc);
          game.poof(this.skel.hip); this.inv = 0.15;
        } else this.alpha = clamp((t - 0.15) / 0.11, 0, 1);
        if (t >= 0.66) this.endSpecial(opp);
        break;
      case 'spin': {
        const seg = Math.floor(t / 0.13);
        if (seg !== this.lastSeg) { this.lastSeg = seg; this.hitDone = false; if (seg % 2 === 0) sfx.whoosh(); }
        this.f = this.baseF * (seg % 2 ? -1 : 1);
        this.vx = this.baseF * 230;
        if (t >= 0.9) { this.f = this.baseF; this.endSpecial(opp); }
        break;
      }
      case 'barrage': {
        if (t < 0.1) { this.vx = 0; break; }
        const seg = t < 0.62 ? Math.floor((t - 0.1) / 0.085) : 99;
        if (seg !== this.lastSeg) { this.lastSeg = seg; this.hitDone = false; sfx.whoosh(); }
        this.vx = t < 0.62 ? this.f * 190 : t < 0.76 ? this.f * 320 : 0;
        if (t >= 0.95) this.endSpecial(opp);
        break;
      }
      case 'boom':
        this.vx = 0;
        if (!this.spawned && t >= 0.16) { this.spawned = true; const h = this.skel.ff; game.spawnProj(this, 'boom', [h[0] + this.f * 14, h[1]]); }
        if (t >= 0.5) this.endSpecial(opp);
        break;
      case 'counter':                                  // guard window: takeHit() turns a hit into a counter
        this.vx = 0;
        if (Math.random() < 0.5) game.part({ x: this.x + this.f * 30 + (Math.random() - 0.5) * 20, y: GROUND - 60 - this.air - Math.random() * 120, vx: 0, vy: -30, life: 0.3, color: '#cfe8ff', shape: 'dot', r: 3, g: 0 });
        if (t >= 0.95) { this.endSpecial(opp); this.state = 'recover'; this.timer = 0.25; }
        break;
      case 'counterStrike':
        this.vx = t < 0.15 ? this.f * 300 : 0;
        if (t >= 0.5) this.endSpecial(opp);
        break;
      case 'tornado':
        this.vx = 0;
        if (!this.spawned && t >= 0.22) { this.spawned = true; game.spawnProj(this, 'twister', [this.x + this.f * 70, GROUND]); }
        if (t >= 0.6) this.endSpecial(opp);
        break;
      case 'roll': {                                   // rolls through: one hit per 0.15 s, the last one launches
        if (t < 0.15) { this.vx = 0; break; }
        const seg = t < 0.75 ? Math.floor((t - 0.15) / 0.15) : 9;
        if (seg !== this.lastSeg) { this.lastSeg = seg; this.hitDone = false; if (seg < 9) sfx.whoosh(); }
        this.vx = t < 0.75 ? this.f * 760 : 0;
        if (t < 0.75 && Math.random() < 0.35) game.dust(this.x, 0.5);
        if (t < 0.75 && !this.hitDone) for (const d of game.live()) {
          if (!isFoe(this, d) || d.downed || d.inv > 0 || d.hp <= 0) continue;
          if (Math.abs(d.x - this.x) < 100 * this.sc && Math.abs(d.air - this.air) < 110) {
            this.hitDone = true; d.takeHit(seg >= 3 ? SP.rollEnd : SP.roll, this, [d.x - this.f * 20, GROUND - 70 - d.air]); break;
          }
        }
        if (t >= 0.95) this.endSpecial(opp);
        break;
      }
      case 'quake': {                                  // hop up, slam down: a ground shockwave on both sides
        if (t < 0.12) { this.vx = 0; break; }
        if (t < 0.32) { this.vx = this.f * 120; this.air = Math.max(this.air, Math.sin((t - 0.12) / 0.2 * Math.PI) * 70); break; }
        this.vx = 0;
        if (!this.spawned) {
          this.spawned = true; this.air = 0;
          game.shake(16); sfx.quake(); sfx.rumble(); game.dust(this.x, 1.6);
          game.effects.push({ type: 'quakering', x: this.x, y: GROUND, t: 0, dur: 0.55 });
          for (const k of [-1, 1]) game.sparks([this.x + k * 60, GROUND - 6], 10, '#c8a26a', k);
          for (const d of game.live()) {
            if (!isFoe(this, d) || d.downed || d.inv > 0 || d.hp <= 0 || d.air > 40) continue;
            if (Math.abs(d.x - this.x) < 380) d.takeHit(SP.quake, this, [d.x, GROUND - 40], this.x);
          }
        }
        if (t >= 0.7) this.endSpecial(opp);
        break;
      }
      case 'meteor':
        this.vx = 0;
        if (!this.spawned && t >= 0.25) {
          this.spawned = true;
          const tx = clamp(opp.x + (opp.vx || 0) * 0.25, 60, W - 60);
          game.spawnProj(this, 'warn', [tx, GROUND]); game.spawnProj(this, 'meteor', [tx, -70]);
        }
        if (t >= 0.6) this.endSpecial(opp);
        break;
      case 'magnet': {                                 // pull every foe in close, then a heavy smash
        this.vx = 0;
        if (t >= 0.15 && t < 0.5) {
          if (!this.spawned) { this.spawned = true; sfx.zap(); }
          for (const d of game.live()) {
            if (!isFoe(this, d) || d.downed || d.inv > 0 || d.hp <= 0) continue;
            const dx = this.x - d.x, dist = Math.abs(dx);
            if (dist > 560 || dist < 75) continue;
            d.x += Math.sign(dx) * Math.min(dist - 75, 1350 * dt);
            if (Math.random() < 0.5) game.part({ x: d.x + (Math.random() - 0.5) * 30, y: GROUND - 60 - d.air - Math.random() * 80, vx: Math.sign(dx) * 420, vy: 0, life: 0.25, color: Math.random() < 0.5 ? '#ff5252' : '#cfd8dc', shape: 'dot', r: 3, g: 0 });
          }
        }
        if (t >= 0.5 && !this.hitDone) {
          this.hitDone = true; game.shake(10); sfx.quake();
          for (const d of game.live()) {
            if (isFoe(this, d) && !d.downed && d.inv <= 0 && d.hp > 0 && Math.abs(d.x - this.x) < 140 && Math.abs(d.air - this.air) < 120)
              d.takeHit(SP.magnet, this, [d.x, GROUND - 90 - d.air], this.x);
          }
        }
        if (t >= 0.75) this.endSpecial(opp);
        break;
      }
      case 'petals': {                                 // a whirl of petals: many small hits around her, then a burst
        this.vx = this.baseF * 70;
        const seg = t >= 0.1 && t < 0.85 ? Math.floor((t - 0.1) / 0.15) : -1;
        if (seg >= 0 && seg !== this.lastSeg) {
          this.lastSeg = seg; sfx.whoosh();
          for (const d of game.live()) {
            if (isFoe(this, d) && !d.downed && d.inv <= 0 && d.hp > 0 && Math.abs(d.x - this.x) < 175 && Math.abs(d.air - this.air) < 160)
              d.takeHit(SP.petal, this, [d.x, GROUND - 80 - d.air], this.x);
          }
        }
        if (t < 0.95) for (let k = 0; k < 3; k++) {
          const a = Math.random() * Math.PI * 2, rr = 60 + Math.random() * 100;
          game.part({ x: this.x + Math.cos(a) * rr, y: GROUND - 70 - this.air + Math.sin(a) * rr * 0.5, vx: -Math.sin(a) * 300, vy: Math.cos(a) * 150, life: 0.35, color: Math.random() < 0.6 ? '#f48fb1' : '#fce4ec', shape: 'dot', r: 4, g: 0 });
        }
        this.f = t < 0.9 ? this.baseF * (Math.floor(t / 0.1) % 2 ? -1 : 1) : this.baseF;
        if (t >= 0.9 && !this.hitDone) {
          this.hitDone = true;
          for (const d of game.live()) {
            if (isFoe(this, d) && !d.downed && d.inv <= 0 && d.hp > 0 && Math.abs(d.x - this.x) < 195 && Math.abs(d.air - this.air) < 160)
              d.takeHit(SP.petalEnd, this, [d.x, GROUND - 80 - d.air], this.x);
          }
          for (const k of [-1, 1]) game.sparks([this.x + k * 40, GROUND - 80], 12, '#f48fb1', k);
        }
        if (t >= 1.05) this.endSpecial(opp);
        break;
      }
      case 'glitch': {                                 // three teleports around the foe, a strike after each one
        this.vx = 0;
        const seg = t < 0.1 ? -1 : t < 0.33 ? 0 : t < 0.56 ? 1 : t < 0.8 ? 2 : 3;
        if (seg >= 0 && seg <= 2) {
          if (seg !== this.lastSeg) {
            this.lastSeg = seg; this.hitDone = false;
            game.poof(this.skel.hip); sfx.poof();
            const side = (seg % 2 === 0 ? -1 : 1) * (opp.f || 1);
            this.x = clamp(opp.x + side * 85, 60, W - 60);
            this.f = Math.sign(opp.x - this.x) || -side;
            this.skel = skeleton(this.pose, this.x, this.air, this.f, this.sc);
            this.inv = 0.25;
          }
          if (!this.hitDone && t - [0.1, 0.33, 0.56][seg] >= 0.07) {
            this.hitDone = true;
            if (isFoe(this, opp) && !opp.downed && opp.inv <= 0 && opp.hp > 0 && Math.abs(opp.x - this.x) < 150)
              opp.takeHit(seg === 2 ? SP.glitchEnd : SP.glitch, this, [opp.x, GROUND - 90 - opp.air], this.x);
            game.sparks([this.x + this.f * 40, GROUND - 90], 8, seg % 2 ? '#d500f9' : '#00e5ff', this.f);
          }
        }
        this.alpha = Math.floor(t * 30) % 3 === 0 ? 0.55 : 1;
        if (t >= 0.85) { this.alpha = 1; this.endSpecial(opp); }
        break;
      }
      case 'howl': {                                   // howl freezes nearby foes, then a lunging bite
        if (t < 0.45) {
          this.vx = 0;
          if (t >= 0.1 && !this.spawned) {
            this.spawned = true; sfx.roar ? sfx.roar() : sfx.zap(); game.shake(8);
            for (const d of game.live())
              if (isFoe(this, d) && !d.downed && d.inv <= 0 && d.hp > 0 && Math.abs(d.x - this.x) < 470) d.takeHit(SP.howl, this, [d.x, GROUND - 120 - d.air], this.x);
          }
          if (t >= 0.1) for (let k = 0; k < 2; k++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
            game.part({ x: this.skel.head[0], y: this.skel.head[1], vx: Math.cos(a) * 500, vy: Math.sin(a) * 300, life: 0.4, color: '#ffe082', shape: 'dot', r: 3, g: 0 });
          }
        } else if (t < 0.85 && !this.hitDone) {
          this.vx = this.baseF * 1150;
          for (const d of game.live()) {
            if (!isFoe(this, d) || d.downed || d.inv > 0 || d.hp <= 0) continue;
            if (Math.abs(d.x - this.x) < 95 && Math.abs(d.air - this.air) < 130) {
              this.hitDone = true; this.vx = 0;
              d.takeHit(SP.bite, this, [d.x, GROUND - 100 - d.air], this.x);
              for (const k of [-1, 1]) game.sparks([d.x, GROUND - 100], 10, '#fff', k);
              break;
            }
          }
          if (this.x <= 61 || this.x >= W - 61) this.hitDone = true;
        } else this.vx = 0;
        if (t >= 1) this.endSpecial(opp);
        break;
      }
      case 'bloom': {                                  // heals over time, then a flower burst
        this.vx = 0;
        if (t >= 0.1 && t < 0.7) {
          const heal = 34 * dt;
          this.hp = Math.min(100, this.hp + heal); this.trail = Math.max(this.trail, this.hp);
          for (let k = 0; k < 2; k++) {
            const a = Math.random() * Math.PI * 2, rr = 40 + Math.random() * 70;
            game.part({ x: this.x + Math.cos(a) * rr, y: GROUND - 80 + Math.sin(a) * rr * 0.6, vx: 0, vy: -120, life: 0.5, color: Math.random() < 0.5 ? '#aeea00' : '#fff59d', shape: 'dot', r: 4, g: 0 });
          }
        }
        if (t >= 0.7 && !this.hitDone) {
          this.hitDone = true; sfx.quake(); game.shake(8);
          for (const d of game.live())
            if (isFoe(this, d) && !d.downed && d.inv <= 0 && d.hp > 0 && Math.abs(d.x - this.x) < 210 && Math.abs(d.air - this.air) < 170)
              d.takeHit(SP.bloom, this, [d.x, GROUND - 90 - d.air], this.x);
          for (let k = 0; k < 24; k++) {
            const a = k / 24 * Math.PI * 2;
            game.part({ x: this.x, y: GROUND - 70, vx: Math.cos(a) * 520, vy: Math.sin(a) * 260, life: 0.45, color: k % 2 ? '#f48fb1' : '#aeea00', shape: 'dot', r: 5, g: 0 });
          }
        }
        if (t >= 0.95) this.endSpecial(opp);
        break;
      }
      case 'hook': {                                   // chain flies out; on a catch the foe is yanked in and smashed
        this.vx = 0;
        if (t < 0.12) break;
        if (!this.spawned) { this.spawned = true; this.hookX = this.x + this.baseF * 40; this.hooked = null; sfx.whoosh(); }
        const hy = GROUND - 95 - this.air;
        if (!this.hooked && !this.hitDone) {
          this.hookX += this.baseF * 1500 * dt;
          for (const d of game.live()) {
            if (!isFoe(this, d) || d.downed || d.inv > 0 || d.hp <= 0) continue;
            if (Math.abs(d.x - this.hookX) < 45 && d.air < 150) { this.hooked = d; sfx.zap(); break; }
          }
          if (Math.abs(this.hookX - this.x) > 640 || this.hookX < 30 || this.hookX > W - 30) this.hitDone = true;
        }
        if (this.hooked) {
          const d = this.hooked, goal = this.x + this.baseF * 80;
          d.x += Math.sign(goal - d.x) * Math.min(Math.abs(goal - d.x), 1300 * dt); d.vx = 0; d.state = d.state === 'down' ? d.state : 'hurt'; d.stun = Math.max(d.stun, 0.2);
          this.hookX = d.x;
          if (Math.abs(goal - d.x) < 6 && !this.hitDone) {
            this.hitDone = true; this.hooked = null;
            d.takeHit(SP.hook, this, [d.x, GROUND - 90 - d.air], this.x); game.shake(10);
          }
        } else if (this.hitDone) this.hookX += (this.x - this.hookX) * Math.min(1, 14 * dt);
        if (Math.abs(this.hookX - this.x) > 20)                  // the chain
          for (let x = this.x + this.baseF * 30; (this.hookX - x) * this.baseF > 0; x += this.baseF * 22)
            game.part({ x, y: hy, vx: 0, vy: 0, life: 0.03, color: '#b0bec5', shape: 'dot', r: 3.5, g: 0 });
        if (t >= 1.25 && !this.hooked) { this.hookX = this.x; this.endSpecial(opp); }
        if (t >= 1.6) { this.hooked = null; this.endSpecial(opp); }
        break;
      }
      case 'drop': {                                   // three growing sound rings
        this.vx = 0;
        const rings = [[0.2, 170], [0.45, 270], [0.7, 380]];
        const seg = rings.findIndex(([at], i) => t >= at && i > this.lastSeg);
        if (seg >= 0 && seg === this.lastSeg + 1) {
          this.lastSeg = seg; const R = rings[seg][1]; sfx.quake(); game.shake(5 + seg * 3);
          for (const d of game.live())
            if (isFoe(this, d) && !d.downed && d.inv <= 0 && d.hp > 0 && Math.abs(d.x - this.x) < R && Math.abs(d.air - this.air) < 180)
              d.takeHit(seg === 2 ? SP.dropEnd : SP.drop, this, [d.x, GROUND - 90 - d.air], this.x);
          for (let k = 0; k < 36; k++) {
            const a = k / 36 * Math.PI * 2;
            game.part({ x: this.x + Math.cos(a) * 20, y: GROUND - 90 + Math.sin(a) * 20, vx: Math.cos(a) * R * 2.6, vy: Math.sin(a) * R * 1.6, life: 0.38, color: ['#ff4081', '#ffb300', '#00e5ff'][seg], shape: 'dot', r: 4, g: 0 });
          }
        }
        if (t >= 0.95) this.endSpecial(opp);
        break;
      }
      case 'rocket': {                                 // jetpack dash in a low arc; explodes on whoever it hits
        if (t < 0.12) { this.vx = 0; break; }
        if (!this.spawned) { this.spawned = true; sfx.zap(); sfx.whoosh(); }
        this.vy = 0;
        if (t < 0.6 && !this.hitDone) {
          this.vx = this.f * 980;
          this.air = Math.sin(Math.min(1, (t - 0.12) / 0.48) * Math.PI) * 70;
          for (let k = 0; k < 2; k++) game.part({ x: this.x - this.f * 30, y: GROUND - 70 - this.air + (Math.random() - 0.5) * 16, vx: -this.f * (200 + Math.random() * 200), vy: (Math.random() - 0.5) * 60, life: 0.3, color: Math.random() < 0.5 ? '#ff7043' : '#ffd54f', shape: 'dot', r: 5 + Math.random() * 4, g: 0 });
          for (const d of game.live()) {
            if (!isFoe(this, d) || d.downed || d.inv > 0 || d.hp <= 0) continue;
            if (Math.abs(d.x - this.x) < 115 && Math.abs(d.air - this.air) < 130) {
              this.hitDone = true;
              d.takeHit(SP.rocket, this, [d.x, GROUND - 90 - d.air], this.x);
              game.effect('burst', [d.x, GROUND - 90 - d.air], 22); game.shake(14); sfx.quake();
              for (const k of [-1, 1]) game.sparks([d.x, GROUND - 90], 12, '#ffab40', k);
              break;
            }
          }
          if (this.x <= 61 || this.x >= W - 61) this.hitDone = true;      // hit the wall
        } else { this.vx = 0; this.air = Math.max(0, this.air - 600 * dt); }
        if (t >= 0.85) { this.air = 0; this.endSpecial(opp); }
        break;
      }
      case 'thorns':
        this.vx = 0;
        if (!this.spawned && t >= 0.2) { this.spawned = true; game.spawnProj(this, 'thorn', [clamp(opp.x, 40, W - 40), GROUND]); sfx.rumble(); }
        if (t >= 0.55) this.endSpecial(opp);
        break;
      case 'flame': {
        this.vx = 0;
        if (t >= 0.15 && t < 0.75) {
          const k = Math.floor((t - 0.15) / 0.075);
          if (k !== this.lastSeg) { this.lastSeg = k; const h = this.skel.head; game.spawnProj(this, 'breath', [h[0] + this.f * 22, h[1] + 8]); }
        }
        if (t >= 0.9) this.endSpecial(opp);
        break;
      }
      case 'sonic':
        this.vx = 0;
        if (!this.spawned && t >= 0.2) {
          this.spawned = true;
          const y = GROUND - 95 * this.sc - this.air;
          game.spawnProj(this, 'sonic', [this.x + 40, y], 1); game.spawnProj(this, 'sonic', [this.x - 40, y], -1);
          game.shake(6); game.flash = Math.max(game.flash, 0.15);
        }
        if (t >= 0.6) this.endSpecial(opp);
        break;
      case 'venom':
        this.vx = 0;
        if (!this.spawned && t >= 0.18) { this.spawned = true; const h = this.skel.head; game.spawnProj(this, 'venom', [h[0] + this.f * 18, h[1] + 6]); }
        if (t >= 0.55) this.endSpecial(opp);
        break;
      case 'palm':
        this.vx = t < 0.22 ? this.f * 260 : 0;
        if (!this.spawned && t >= 0.24) { this.spawned = true; const h = this.skel.ff; game.spawnProj(this, 'chi', [h[0] + this.f * 20, h[1]]); }
        if (t >= 0.7) this.endSpecial(opp);
        break;
      case 'meteor':
        this.vx = 0;
        if (t >= 0.3 && this.count < 3 && t >= 0.3 + this.count * 0.16) {
          const k = this.count++, aim = opp.x + opp.vx * 0.25;
          game.spawnProj(this, 'star', [clamp(aim + (k - 1) * 95, 40, W - 40) - 140 * this.f, -60 + k * 10]);
        }
        if (t >= 0.95) this.endSpecial(opp);
        break;
      case 'slash': {
        if (t < 0.2) { this.vx = 0; break; }
        if (!this.spawned) { this.spawned = true; this.cut = []; this.cutSide = new Map(); sfx.whoosh(); sfx.zap(); }
        const dashing = t < 0.44 && !this.hitWall;
        this.vx = dashing ? this.f * 1500 : 0;
        this.alpha = dashing ? 0.55 : 1; this.inv = dashing ? 0.1 : this.inv;
        if ((this.x <= 61 || this.x >= W - 61) && t > 0.25) this.hitWall = true;
        for (const d of game.fighters) {               // remember who we passed through
          if (d === this || d.out || !isFoe(this, d) || d.downed || d.inv > 0 || this.cut.includes(d) || Math.abs(d.air - this.air) > 120) continue;
          const side = Math.sign(d.x - this.x), was = this.cutSide.get(d);
          if (was !== undefined && side !== was && side !== 0) this.cut.push(d);
          this.cutSide.set(d, side);
        }
        if (!this.slamDown && t >= 0.58) {             // the delayed cut
          this.slamDown = true;
          for (const d of this.cut) {
            if (d.downed) continue;
            const pt = [d.x, GROUND - 95 * d.sc - d.air];
            game.effect('slash', pt, 20);
            d.takeHit(SP.slash, this, pt, d.x - this.f * 40);
          }
          if (this.cut.length) { game.shake(10); sfx.shatter(); }
        }
        if (t >= 0.85) { this.hitWall = false; this.endSpecial(opp); }
        break;
      }
      case 'slam':
        if (!this.spawned) { this.spawned = true; this.vy = -820; this.air = 1; this.vx = this.f * 200; sfx.jump(); }
        if (this.vy > 0 && !this.slamDown) { this.slamDown = true; this.vy = 1700; this.vx = 0; }
        if (t > 2) this.endSpecial(opp);       // safety
        break;
      // ---- boss moves ----
      case 'orbs': {
        const n = this.enraged ? 5 : 3, idx = Math.floor((t - 0.3) / 0.28);
        this.vx = 0;
        if (t >= 0.3 && idx < n && idx >= this.count) {
          this.count = idx + 1;
          const h = this.skel.ff, high = idx % 2 === 0;
          game.spawnProj(this, 'orb', [h[0] + this.f * 20, high ? GROUND - 178 : GROUND - 38]);
        }
        if (t >= 0.3 + n * 0.28 + 0.25) this.endSpecial(opp);
        break;
      }
      case 'spikes':
        this.vx = 0;
        if (!this.spawned && t >= 0.25) {
          this.spawned = true;
          const xs = this.enraged ? [opp.x, opp.x - 170, opp.x + 170] : [opp.x];
          xs.forEach(x => game.spawnProj(this, 'spike', [clamp(x, 40, W - 40), GROUND]));
          game.shake(4); sfx.rumble();
        }
        if (t >= 0.9) this.endSpecial(opp);
        break;
      case 'dive':
        if (t < 0.35) { this.alpha = 1 - t / 0.35; this.inv = 0.3; }
        else if (!this.spawned) {
          this.spawned = true; sfx.vanish();
          this.x = clamp(opp.x, 80, W - 80); this.air = 440; this.vy = 0; this.vx = 0; this.hover = true; this.alpha = 0; this.inv = 0.6;
          game.spawnProj(this, 'warn', [this.x, GROUND]);
        } else if (this.hover && t < 0.95) { this.inv = 0.2; this.alpha = clamp((t - 0.75) / 0.2, 0, 1); }
        else if (this.hover) { this.hover = false; this.alpha = 1; this.vy = 1900; this.slamDown = true; }
        if (t > 3) { this.hover = false; this.endSpecial(opp); }
        break;
      case 'roar':
        this.vx = 0; this.inv = 0.2;
        if (!this.spawned && t >= 0.2) { this.spawned = true; game.roar(this, opp); }
        if (t >= 1.3) this.endSpecial(opp);
        break;
    }
  }

  // The attack that can hit right now (or null)
  activeHit() {
    if (this.state === 'attack') { const a = ACTIONS[this.action]; return this.at >= a.active[0] && this.at <= a.active[1] ? a : null; }
    if (this.state === 'jump' && this.jk) return this.jkT >= 0.05 ? ACTIONS.jumpkick : null;
    if (this.state === 'special') {
      const t = this.at;
      if (this.spKind === 'dash') return t >= 0.08 && t <= 0.4 ? SP.dash : null;
      if (this.spKind === 'teleport') return t >= 0.3 && t <= 0.44 ? SP.teleport : null;
      if (this.spKind === 'spin') return t >= 0.05 && t <= 0.88 ? (t > 0.72 ? SP.spinEnd : SP.spin) : null;
      if (this.spKind === 'barrage') return t >= 0.1 && t < 0.62 ? (this.lastSeg % 2 ? SP.barrage2 : SP.barrage) : t >= 0.67 && t <= 0.8 ? SP.barrageEnd : null;
    }
    return null;
  }

  land() {
    if (this.state === 'jump') {
      this.state = 'idle'; this.jk = false; this.vx = 0;
      game.dust(this.x, 0.6 * this.sc); sfx.land();
    } else if (this.state === 'down') {
      this.state = 'lying'; this.timer = this.hp > 0 ? 0.85 : Infinity;
      game.dust(this.x, 1); game.shake(7); sfx.thud();
    } else if (this.state === 'special' && (this.spKind === 'slam' || this.spKind === 'dive')) {
      game.spawnProj(this, 'wave', [this.x, GROUND], 1);
      game.spawnProj(this, 'wave', [this.x, GROUND], -1);
      game.dust(this.x, this.boss ? 2.4 : 1.8); game.shake(this.boss ? 22 : 16); game.flash = Math.max(game.flash, 0.2); sfx.quake();
      this.state = 'recover'; this.timer = this.spKind === 'dive' ? 0.75 : 0.35; this.vx = 0; this.alpha = 1;
    }
  }

  targetPose() {
    switch (this.state) {
      case 'idle': return idlePose('stance', this.clock);
      case 'walk': return lerpPose(POSES.walk1, POSES.walk2, (Math.sin(this.walkPh) + 1) / 2);
      case 'crouch': return POSES.duck;
      case 'block': return idlePose('block', this.clock);
      case 'attack': return sampleKeys(ACTIONS[this.action].keys, this.at);
      case 'jump': return this.jk ? POSES.jumpkick : POSES.jump;
      case 'hurt': return POSES.hurt;
      case 'down': return POSES.hurtair;
      case 'lying': return POSES.lying;
      case 'getup': case 'recover': return POSES.crouch;
      case 'win': return idlePose('victory', this.clock);
      case 'special': {
        const t = this.at;
        switch (this.spKind) {
          case 'fireball': case 'ice': return sampleKeys([[0, 'crouch'], [0.12, 'push'], [0.4, 'push'], [0.55, 'stance']], t);
          case 'dash': return t < 0.08 ? POSES.crouch : POSES.dash;
          case 'teleport': return t < 0.15 ? POSES.crouch : sampleKeys([[0.15, 'stance'], [0.3, 'highkick'], [0.45, 'highkick'], [0.66, 'stance']], t);
          case 'spin': return POSES.spinkick;
          case 'slam': return this.slamDown ? POSES.slam : POSES.jump;
          case 'barrage': return t < 0.1 ? POSES.crouch : t < 0.62 ? (Math.floor((t - 0.1) / 0.085) % 2 ? POSES.cross : POSES.jab) : t < 0.66 ? POSES.crouch : t < 0.88 ? POSES.cross : POSES.stance;
          case 'boom': return sampleKeys([[0, 'block'], [0.14, 'cross'], [0.35, 'cross'], [0.5, 'stance']], t);
          case 'counter': return POSES.block;
          case 'counterStrike': return sampleKeys([[0, 'crouch'], [0.08, 'highkick'], [0.35, 'highkick'], [0.5, 'stance']], t);
          case 'tornado': return sampleKeys([[0, 'crouch'], [0.2, 'spinkick'], [0.45, 'push'], [0.6, 'stance']], t);
          case 'roll': return t < 0.15 || t >= 0.75 ? POSES.crouch : POSES.duck;
          case 'thorns': return sampleKeys([[0, 'crouch'], [0.18, 'slam'], [0.45, 'slam'], [0.55, 'stance']], t);
          case 'magnet': return sampleKeys([[0, 'crouch'], [0.15, 'push'], [0.48, 'push'], [0.52, 'cross'], [0.75, 'stance']], t);
          case 'petals': return t < 0.1 ? POSES.crouch : t < 0.9 ? POSES.spinkick : sampleKeys([[0.9, 'highkick'], [1.05, 'stance']], t);
          case 'glitch': return t < 0.1 ? POSES.crouch : t >= 0.8 ? POSES.stance : [POSES.jab, POSES.cross, POSES.spinkick][Math.min(2, Math.floor((t - 0.1) / 0.23))];
          case 'howl': return t < 0.45 ? sampleKeys([[0, 'crouch'], [0.1, 'jump'], [0.45, 'jump']], t) : t < 0.85 ? POSES.dash : POSES.stance;
          case 'bloom': return t < 0.7 ? sampleKeys([[0, 'stance'], [0.1, 'crouch'], [0.7, 'crouch']], t) : sampleKeys([[0.7, 'push'], [0.95, 'stance']], t);
          case 'hook': return t < 0.12 ? POSES.crouch : t < 1 ? POSES.cross : POSES.stance;
          case 'drop': return [POSES.crouch, POSES.push, POSES.cross, POSES.push, POSES.stance][Math.min(4, Math.floor(t / 0.2))];
          case 'rocket': return t < 0.12 ? POSES.crouch : t < 0.6 ? POSES.dash : sampleKeys([[0.6, 'jump'], [0.85, 'stance']], t);
          case 'quake': return sampleKeys([[0, 'crouch'], [0.12, 'jump'], [0.3, 'slam'], [0.36, 'duck'], [0.6, 'duck'], [0.7, 'stance']], t);
          case 'meteor': return sampleKeys([[0, 'stance'], [0.12, 'victory'], [0.45, 'victory'], [0.6, 'stance']], t);
          case 'flame': return sampleKeys([[0, 'crouch'], [0.15, 'push'], [0.75, 'push'], [0.9, 'stance']], t);
          case 'sonic': return sampleKeys([[0, 'crouch'], [0.18, 'victory'], [0.4, 'victory'], [0.6, 'stance']], t);
          case 'venom': return sampleKeys([[0, 'crouch'], [0.16, 'cross'], [0.4, 'cross'], [0.55, 'stance']], t);
          case 'palm': return sampleKeys([[0, 'crouch'], [0.2, 'crouch'], [0.26, 'push'], [0.55, 'push'], [0.7, 'stance']], t);
          case 'meteor': return sampleKeys([[0, 'crouch'], [0.25, 'victory'], [0.8, 'victory'], [0.95, 'stance']], t);
          case 'slash': return t < 0.2 ? POSES.crouch : t < 0.58 ? POSES.dash : sampleKeys([[0.58, 'cross'], [0.85, 'stance']], t);
          case 'orbs': return sampleKeys([[0, 'crouch'], [0.25, 'push']], t);
          case 'spikes': return sampleKeys([[0, 'crouch'], [0.22, 'slam'], [0.7, 'slam'], [0.9, 'stance']], t);
          case 'dive': return this.slamDown ? POSES.slam : POSES.jump;
          case 'roar': return idlePose('slam', this.clock * 4);
        }
      }
    }
    return POSES.stance;
  }

  // srcX: where the hit came from (attacker or projectile), for blocking and knockback direction
  takeHit(act, att, pt, srcX = att.x) {
    if (this.state === 'special' && this.spKind === 'counter' && this.at < 0.95 && att !== this) {
      Object.assign(this, { spKind: 'counterStrike', at: 0, inv: 0.5, hitDone: true });
      this.f = Math.sign(att.x - this.x) || this.f;
      game.effect('spark', pt); game.flash = Math.max(game.flash, 0.25); game.hitstop(0.12); sfx.shatter(); sfx.block();
      game.callout(this, 'COUNTER!');
      if (Math.abs(att.x - this.x) < 320 && !att.downed && att.inv <= 0) {
        const hp = [att.x, GROUND - 100 * att.sc - att.air];
        game.effect('slash', hp, 20);
        att.takeHit(SP.counter, this, hp, this.x);
      } else game.spawnProj(this, 'wave', [this.x, GROUND], this.f);
      return;
    }
    const dir = Math.sign(this.x - srcX) || att.f;
    const facingSrc = Math.sign(srcX - this.x) === this.f;
    if (att !== this) {
      this.lastAtt = att; this.lastAttT = game.t;
      if (this.hitSide) this.hitSide[-dir] = { att, t: game.t };
    }
    const dmg = act.dmg * att.stats.pow * this.stats.def * (this.raidArmor || 1);
    if (this.state === 'block' && facingSrc && this.grounded) {
      this.hp -= dmg * 0.12;
      this.vx = dir * act.kb * 0.6;
      game.effect('spark', pt); game.hitstop(0.04); sfx.block();
      game.sparks(pt, 6, '#c8e6ff', -dir);
      this.meter += 3; if (!act.special) att.meter += 2;
      if (this.hp <= 0) Object.assign(this, { state: 'down', vy: -500, air: 1, vx: dir * 300 });
    } else {
      if (this.frozen > 0) { this.frozen = 0; game.shatter(pt); sfx.shatter(); }
      if (act.poison) this.poison = act.poison;
      const stunned = this.state === 'hurt' || this.state === 'down';
      this.combo = stunned ? (this.combo || 1) + 1 : 1;
      if (this.combo >= 2) { game.comboPop(att, this.combo); sfx.combo(this.combo); }
      this.hp -= dmg;
      if (game.crazy === 'vampire' && att && att !== this) { att.hp = Math.min(100, att.hp + dmg * 0.6); att.trail = Math.max(att.trail, att.hp); }
      game.effect('burst', pt, dmg); game.shake(dmg * 0.7); game.hitstop(0.05 + dmg * 0.004);
      game.sparks(pt, dmg > 12 ? 16 : 9, '#fff078', -dir);
      game.flash = Math.max(game.flash, dmg > 12 ? 0.35 : 0.15);
      sfx.hit(dmg);
      this.meter += dmg * 0.8; if (!act.special) att.meter += dmg * 1.3;
      if (this.boss && this.hp > 0) {
        // the boss shrugs off most hits: it only staggers every 3rd hit, and only knockdown specials floor it
        if (this.state === 'special') this.flinch = 0.12;
        else if (act.special && act.knockdown) Object.assign(this, { state: 'down', vy: -380, air: Math.max(this.air, 1), vx: dir * 300, hover: false, alpha: 1 });
        else if (act.freeze) Object.assign(this, { state: 'hurt', stun: 0.6, frozen: 0.6, vx: dir * 60 });
        else if (++this.armor >= 3) { this.armor = 0; Object.assign(this, { state: 'hurt', stun: act.stun * 0.7, vx: dir * act.kb * 0.4 }); }
        else { this.flinch = 0.12; this.vx = dir * act.kb * 0.15; }
        if (!this.enraged && !this.pendingRoar && this.hp <= 50) this.pendingRoar = true;
      } else if (this.hp <= 0 || act.knockdown || !this.grounded) {
        Object.assign(this, { state: 'down', vy: this.boss ? -380 : act.launch || -540, air: Math.max(this.air, 1), vx: dir * (act.kb + 80), jk: false, frozen: 0, alpha: 1, hover: false });
      } else if (act.freeze) {
        Object.assign(this, { state: 'hurt', stun: act.freeze, frozen: act.freeze, vx: dir * act.kb });
        sfx.frozen();
      } else {
        Object.assign(this, { state: 'hurt', stun: act.stun, vx: dir * act.kb });
      }
    }
    if (game.crazy === 'mega' && att !== this && this.state !== 'block') { this.vx *= 2.3; if (this.state === 'down') this.vy *= 1.25; }
    if (att !== this) game.checkBreakout(this);
    this.meter = Math.min(100, this.meter); att.meter = Math.min(100, att.meter);
    if (this.hp <= 0) { this.hp = 0; game.onKO(this, att); }
  }
}

const JOINT_OF = { ff: 'fe', bf: 'be', fs: 'fk', bs: 'bk' };

// teams: fighters on the same team never hurt each other
const isFoe = (a, d) => !!a && !!d && a !== d && !(a.team !== undefined && a.team === d.team);
const TEAM_NAMES = ['BLUE', 'RED'], TEAM_COL = ['#2d78f0', '#e63737'], TEAM_COL2 = ['#7fb8ff', '#ff9a8a'];
const teamOf = (i, together) => together ? (i < 2 ? 0 : 1) : i % 2;
const TEAM_MODES = { ffa: 'FREE-FOR-ALL', tag: 'TAG TEAM 2 VS 2', team: 'TEAM BATTLE 2 VS 2', wrestle: 'WRESTLING TAG 2 VS 2',
  lives: 'LIVES BATTLE (3 LIVES)', koth: 'KING OF THE HILL', raid: 'BOSS RAID VS VOID KING' };
const isTeamMode = m => ['tag', 'team', 'wrestle'].includes(m);        // the 2 vs 2 modes
const ONLINE_MODES = ['ffa', 'tag', 'team', 'wrestle'];               // the new rumble rules are local only
const HILL_GOAL = 15, RUMBLE_TITLE = { ffa: 'ROYAL RUMBLE', tag: 'TAG TEAM', team: 'TEAM BATTLE', wrestle: 'WRESTLING TAG', lives: 'LIVES BATTLE', koth: 'KING OF THE HILL', raid: 'BOSS RAID' };
// wrestling tag: each team's corner (team 0 left, team 1 right) and where the waiting partner stands
const CORNER_X = [36, W - 36], CORNER_POST = [92, W - 92], TAG_ZONE = 175;
const inCorner = f => f.team === 0 ? f.x < TAG_ZONE : f.x > W - TAG_ZONE;
const MODE_KEYS = Object.keys(TEAM_MODES);

function tryHit(a, d) {
  const act = a.activeHit();
  if (!act || a.hitDone) return;
  if (d.inv > 0 || d.downed || d.out || !isFoe(a, d)) return;
  const tip = a.skel[act.limb], joint = a.skel[JOINT_OF[act.limb]], s = d.skel;
  for (const u of [1, 0.75, 0.5, 0.3]) {
    const p = [lerp(joint[0], tip[0], u), lerp(joint[1], tip[1], u)];
    const hit = Math.hypot(p[0] - s.head[0], p[1] - s.head[1]) < L.head * d.sc + 7
      || segDist(p, s.hip, s.neck) < 13 * d.sc || segDist(p, s.hip, s.fk) < 10 || segDist(p, s.hip, s.bk) < 10;
    if (hit) { a.hitDone = true; d.takeHit(act, a, p); return; }
  }
}

// ---------------------------------------------------------------------------
// CPU opponent
// ---------------------------------------------------------------------------
const DIFFS = {
  EASY:   { think: 0.38, react: 0.40, block: 0.15, aggro: 0.35 },
  NORMAL: { think: 0.24, react: 0.24, block: 0.38, aggro: 0.55 },
  HARD:   { think: 0.13, react: 0.13, block: 0.62, aggro: 0.75 },
};

class CPU {
  constructor(diff) { this.d = DIFFS[diff]; this.cool = 0.5; this.move = null; this.seen = -1; this.react = 0; this.willBlock = false; this.blockT = 0; this.hold = null; this.seenProj = null; }

  get(me, opp, dt) {
    const inp = { ...NO_INPUT };
    const dx = opp.x - me.x, dist = Math.abs(dx);
    const fwd = dx > 0 ? 'right' : 'left', back = dx > 0 ? 'left' : 'right';
    const r = Math.random();
    this.cool -= dt; this.blockT -= dt;

    // react to incoming attacks
    if (opp.attacking && opp.atkId !== this.seen) {
      this.seen = opp.atkId; this.react = this.d.react * (0.7 + Math.random() * 0.6);
      this.willBlock = dist < 200 && Math.random() < this.d.block;
    }
    if (this.willBlock && opp.attacking) {
      this.react -= dt;
      if (this.react <= 0) { this.blockT = 0.32; this.willBlock = false; }
    }
    // dodge projectiles: jump shockwaves, block the rest
    const threat = game.projs.find(p => p.owner !== me && Math.sign(p.vx) === Math.sign(me.x - p.x) && Math.abs(p.x - me.x) < 240);
    if (threat && threat !== this.seenProj && me.canAct) {
      this.seenProj = threat;
      if (Math.random() < this.d.block + 0.15) {
        if (threat.kind === 'wave') { inp.upP = true; return inp; }
        this.blockT = 0.5;
      }
    }
    if (this.blockT > 0 && me.canAct) { inp.block = true; return inp; }

    if (me.state === 'jump' && !me.jk && dist < 190 && me.vy > -300) inp.kickP = true;
    if (!me.canAct) return inp;

    // special move when the meter is full and the range suits it
    if (me.meter >= 100 && this.cool <= 0 && !opp.downed) {
      const k = me.char.special;
      const inRange = (k === 'fireball' || k === 'ice') ? dist > 200 : k === 'dash' ? dist > 140 && dist < 520
        : k === 'spin' ? dist < 170 : k === 'slam' ? dist < 280 : k === 'venom' ? dist > 180
        : k === 'palm' ? dist < 240 : k === 'slash' ? dist > 120 && dist < 620 : k === 'barrage' ? dist < 170
        : k === 'boom' ? dist > 150 && dist < 600 : k === 'counter' ? dist < 230 && opp.attacking : k === 'tornado' ? dist > 120 && dist < 700
        : k === 'roll' ? dist < 420 : k === 'thorns' ? dist > 100 : k === 'flame' ? dist < 280 : k === 'sonic' ? dist < 520 : k === 'quake' ? dist < 340 : k === 'meteor' ? dist > 160
        : k === 'howl' ? dist < 440 : k === 'bloom' ? (this.hp < 55 || dist < 190) : k === 'hook' ? dist > 120 && dist < 620 : k === 'drop' ? dist < 360
        : k === 'magnet' ? dist > 90 && dist < 480 : k === 'petals' ? dist < 190 : k === 'glitch' ? dist < 650 : k === 'rocket' ? dist > 140 && dist < 700 : dist > 110;
      if (inRange && Math.random() < 0.25 + this.d.aggro * 0.5) { inp.specialP = true; this.cool = this.d.think; return inp; }
    }

    if (this.cool > 0) {
      if (this.move) inp[this.move] = true;
      if (this.hold) inp[this.hold] = true;
      return inp;
    }
    this.move = null; this.hold = null;
    const a = this.d.aggro;
    if (opp.downed) {
      this.move = dist < 220 ? back : null;
    } else if (dist > 160) {
      if (r < 0.10 * a) { inp.upP = true; inp[fwd] = true; }
      else this.move = fwd;
    } else if (dist > 100) {
      if (r < a * 0.45) { inp.kickP = true; if (Math.random() < 0.4) inp[fwd] = true; }
      else if (r < a) this.move = fwd;
      else if (r < 0.88) this.move = back;
      else { inp.upP = true; inp[fwd] = true; }
    } else {
      if (r < 0.34) inp.punchP = true;
      else if (r < 0.48) { inp.punchP = true; inp.down = true; }
      else if (r < 0.64) inp.kickP = true;
      else if (r < 0.80) this.move = back;
      else { this.hold = 'block'; }
    }
    if (this.move) inp[this.move] = true;
    this.cool = this.d.think + Math.random() * 0.15;
    return inp;
  }
}

// The Void King: melee from a hard CPU brain, plus three telegraphed boss moves on cooldowns.
class BossAI {
  constructor() { this.calm = new CPU('NORMAL'); this.angry = new CPU('HARD'); this.cd = { orbs: 2.5, spikes: 5, dive: 7 }; this.think = 1; }

  get(me, opp, dt) {
    this.cpu = me.enraged ? this.angry : this.calm;
    const rate = me.enraged ? 1.4 : 1;
    for (const k in this.cd) this.cd[k] -= dt * rate;
    this.think -= dt;
    if (me.canAct && me.pendingRoar) { me.pendingRoar = false; me.startBossMove('roar'); return { ...NO_INPUT }; }
    if (me.canAct && this.think <= 0 && !opp.downed) {
      this.think = me.enraged ? 0.35 : 0.6;
      const dist = Math.abs(opp.x - me.x), opts = [];
      if (this.cd.orbs <= 0 && dist > 200) opts.push('orbs');
      if (this.cd.spikes <= 0) opts.push('spikes');
      if (this.cd.dive <= 0 && dist > 160) opts.push('dive');
      if (opts.length && Math.random() < 0.65) {
        const k = opts[Math.floor(Math.random() * opts.length)];
        this.cd[k] = { orbs: 3.8, spikes: 5.5, dive: 8 }[k];
        me.startBossMove(k);
        return { ...NO_INPUT };
      }
    }
    const inp = this.cpu.get(me, opp, dt);
    inp.specialP = false;
    return inp;
  }
}

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------
function drawFighter(s, look, f, opts = {}) {
  const c = opts.color || look.color, dk = opts.dark || look.dark;
  const w = 7 * look.line * look.sc;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const seg = (a, b, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(s[a][0], s[a][1]); ctx.lineTo(s[b][0], s[b][1]); ctx.stroke(); };
  seg('sh', 'be', dk, w); seg('be', 'bf', dk, w); seg('hip', 'bk', dk, w); seg('bk', 'bs', dk, w);
  seg('hip', 'neck', c, w * 1.15); seg('hip', 'fk', c, w); seg('fk', 'fs', c, w);
  seg('sh', 'fe', c, w); seg('fe', 'ff', c, w);
  ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s.head[0], s.head[1], L.head * look.sc, 0, Math.PI * 2); ctx.fill();
  if (!opts.noAcc) drawAccessory(s, look, f, opts.t || 0);
}

function drawAccessory(s, look, f, t) {
  const h = s.head, n = s.neck, r = L.head * look.sc;
  ctx.save();
  ctx.translate(h[0], h[1]); ctx.rotate(Math.atan2(h[0] - n[0], -(h[1] - n[1]))); ctx.scale(f, 1);
  const tails = (col, y) => {
    ctx.strokeStyle = col; ctx.lineWidth = 4;
    for (const [len, off, ph] of [[26, -2, 0], [20, 6, 1.3]]) {
      ctx.beginPath(); ctx.moveTo(-r + 2, y);
      ctx.quadraticCurveTo(-r - len * 0.5, y + off + Math.sin(t * 13 + ph) * 6, -r - len, y + off + 4 + Math.sin(t * 13 + ph + 1) * 7);
      ctx.stroke();
    }
  };
  switch (look.acc) {
    case 'headband':
      ctx.strokeStyle = look.accent; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-r, -r * 0.3); ctx.lineTo(r, -r * 0.3); ctx.stroke();
      tails(look.accent, -r * 0.3);
      break;
    case 'cap':
      ctx.fillStyle = look.accent;
      ctx.beginPath(); ctx.arc(0, -1, r + 1.5, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillRect(r * 0.2, -4, r + 10, 5);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.55, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'spiky':
      ctx.fillStyle = look.accent; ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (0.95 + i * 0.11), rr = i % 2 ? r + 14 : r - 1;
        ctx.lineTo(Math.cos(a) * rr - (i % 2 ? 4 : 0), Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
      break;
    case 'mask':
      ctx.fillStyle = look.accent; ctx.fillRect(-r, -r * 0.45, r * 2, r * 0.42);
      ctx.fillStyle = '#fff'; ctx.fillRect(r * 0.15, -r * 0.34, r * 0.6, 3.5);
      tails(look.accent, -r * 0.25);
      break;
    case 'beard':
      ctx.fillStyle = look.accent; ctx.beginPath();
      ctx.moveTo(-r * 0.3, r * 0.45); ctx.lineTo(r * 0.95, r * 0.25); ctx.lineTo(r * 0.55, r + 12); ctx.lineTo(-r * 0.1, r + 4); ctx.closePath(); ctx.fill();
      ctx.fillRect(-r * 0.1, -r * 0.45, r * 1.05, 4);
      break;
    case 'ice':
      ctx.fillStyle = look.accent; ctx.strokeStyle = '#7fd8ef'; ctx.lineWidth = 2;
      for (const [a, len] of [[-0.55, 12], [0, 17], [0.55, 12]]) {
        ctx.save(); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(-5, -r + 3); ctx.lineTo(0, -r - len); ctx.lineTo(5, -r + 3); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      break;
    case 'headgear':
      ctx.strokeStyle = look.accent; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, r + 2, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
      ctx.fillStyle = look.accent; ctx.fillRect(-r - 4, -r * 0.2, 7, r * 0.9);            // ear pad
      ctx.fillRect(-r * 0.2, r * 0.75, r * 0.9, 5);                                         // chin strap
      ctx.fillStyle = '#fff'; ctx.fillRect(-r * 0.5, -r - 4, r * 0.5, 3);
      break;
    case 'shades':
      ctx.fillStyle = look.accent; ctx.fillRect(-r * 0.1, -r * 0.38, r * 1.12, r * 0.38);
      ctx.fillStyle = 'rgba(120,220,255,.75)'; ctx.fillRect(r * 0.25, -r * 0.33, r * 0.32, 3);
      ctx.fillStyle = look.color === '#a3e635' ? '#3b5d10' : '#222';                        // messy hair tuft
      ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.6); ctx.lineTo(-r * 0.4, -r - 10); ctx.lineTo(-r * 0.1, -r * 0.8); ctx.lineTo(r * 0.2, -r - 8); ctx.lineTo(r * 0.5, -r * 0.7); ctx.closePath(); ctx.fill();
      break;
    case 'helmet':
      ctx.fillStyle = look.accent; ctx.strokeStyle = '#7d8a91'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r + 3, Math.PI, 0); ctx.lineTo(r + 3, r * 0.5); ctx.lineTo(-r - 3, r * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#263238'; ctx.fillRect(r * 0.05, -r * 0.3, r * 1.0, 4); ctx.fillRect(r * 0.4, -r * 0.3, 3, r * 0.7);   // visor
      ctx.fillStyle = '#e53935'; ctx.beginPath();                                                                          // plume
      ctx.moveTo(-r * 0.2, -r - 2); ctx.quadraticCurveTo(-r * 1.2, -r - 20 + Math.sin(t * 6) * 3, -r * 1.9, -r * 0.2); ctx.quadraticCurveTo(-r * 0.9, -r - 6, -r * 0.2, -r - 2); ctx.fill();
      break;
    case 'mohawk':
      ctx.fillStyle = look.accent; ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.5);
      for (let i = 0; i <= 6; i++) { const a = Math.PI * (1.15 + i * 0.12), rr = i % 2 ? r + 16 : r + 2; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.lineTo(r * 0.55, -r * 0.75); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e0e0e0'; ctx.beginPath(); ctx.arc(-r * 0.85, r * 0.15, 3, 0, Math.PI * 2); ctx.fill();          // earring
      ctx.fillStyle = '#263238'; ctx.fillRect(r * 0.05, r * 0.55, r * 0.9, 3);                                             // stubble
      break;
    case 'flower':
      ctx.strokeStyle = '#3e7b27'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, r + 1, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      for (const a of [1.2, 1.5, 1.8]) {
        const fx = Math.cos(a * Math.PI) * (r + 2), fy = Math.sin(a * Math.PI) * (r + 2);
        ctx.fillStyle = look.accent;
        for (let k = 0; k < 5; k++) { const b = k * 1.2566 + t * 0.5; ctx.beginPath(); ctx.arc(fx + Math.cos(b) * 4.5, fy + Math.sin(b) * 4.5, 3.6, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'horns':
      ctx.fillStyle = look.accent;
      for (const k of [0, 1]) {
        const bx = k ? r * 0.35 : -r * 0.25;
        ctx.beginPath(); ctx.moveTo(bx - 5, -r * 0.8);
        ctx.quadraticCurveTo(bx - 10, -r - 14, bx - 24, -r - 20);
        ctx.quadraticCurveTo(bx - 4, -r - 8, bx + 5, -r * 0.85); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffeb3b'; ctx.fillRect(r * 0.25, -r * 0.3, r * 0.5, 3);                                           // ember eyes
      break;
    case 'cowboy':
      ctx.fillStyle = look.accent; ctx.strokeStyle = shade(look.accent, -0.4); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(r * 0.05, -r * 0.62, r * 1.75, r * 0.32, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();   // brim
      ctx.beginPath(); ctx.moveTo(-r * 0.75, -r * 0.65); ctx.quadraticCurveTo(-r * 0.85, -r * 1.75, -r * 0.1, -r * 1.55);
      ctx.quadraticCurveTo(r * 0.75, -r * 1.8, r * 0.8, -r * 0.65); ctx.closePath(); ctx.fill(); ctx.stroke();              // crown
      ctx.fillStyle = '#6d3c14'; ctx.fillRect(-r * 0.78, -r * 0.92, r * 1.58, 5);                                       // band
      break;
    case 'crescent':
      ctx.save(); ctx.fillStyle = look.accent; ctx.shadowColor = look.accent; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(r * 0.2, -r * 1.25, 9, 0, Math.PI * 2); ctx.arc(r * 0.2 + 5, -r * 1.25 - 3, 7.5, 0, Math.PI * 2, true); ctx.fill('evenodd');
      ctx.restore();
      ctx.strokeStyle = '#e8eaf6'; ctx.lineWidth = 5; ctx.lineCap = 'round';                                            // long silver hair
      ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.9); ctx.quadraticCurveTo(-r * 1.6, -r * 0.2 + Math.sin(t * 3) * 3, -r * 1.3, r * 1.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.1, -r); ctx.quadraticCurveTo(-r * 1.2, 0, -r * 0.9, r * 1.4); ctx.stroke();
      break;
    case 'magnet':
      ctx.lineCap = 'butt'; ctx.lineWidth = 7; ctx.strokeStyle = '#e53935';
      ctx.beginPath(); ctx.arc(0, -r * 1.45, 11, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = look.accent; ctx.fillRect(-14.5, -r * 1.45, 7, 7); ctx.fillRect(7.5, -r * 1.45, 7, 7);
      ctx.strokeStyle = 'rgba(207,216,220,.8)'; ctx.lineWidth = 2;
      for (const k of [-1, 1]) { const ph = (t * 3) % 1; ctx.beginPath(); ctx.arc(k * 11, -r * 1.45 + 12, 4 + ph * 8, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
      break;
    case 'rose':
      ctx.strokeStyle = look.dark; ctx.lineWidth = 4; ctx.lineCap = 'round';                                          // ponytail
      ctx.beginPath(); ctx.moveTo(-r * 0.8, -r * 0.4); ctx.quadraticCurveTo(-r * 1.8, -r * 0.1 + Math.sin(t * 4) * 3, -r * 1.7, r * 0.9); ctx.stroke();
      ctx.fillStyle = '#43a047'; ctx.beginPath(); ctx.ellipse(-r * 0.95, -r * 0.45, 8, 4, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.accent; ctx.beginPath(); ctx.arc(-r * 0.7, -r * 0.8, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = shade(look.accent, -0.4); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(-r * 0.7, -r * 0.8, 4.5, 0.5, 5.5); ctx.stroke();
      break;
    case 'glitch': {
      ctx.fillStyle = look.accent; ctx.fillRect(-r * 0.1, -r * 0.42, r * 1.05, 6);                                       // visor
      const fr = Math.floor(t * 10);
      ctx.save(); ctx.globalAlpha *= 0.85;
      for (let k = 0; k < 4; k++) {
        const a = ((fr * 7 + k * 13) % 17) / 17 * Math.PI * 2, rr = r + 6 + ((fr + k * 5) % 7);
        ctx.fillStyle = k % 2 ? '#d500f9' : '#00e5ff'; ctx.fillRect(Math.cos(a) * rr - 3, Math.sin(a) * rr - 3, 6, 6);
      }
      ctx.restore();
      break;
    }
    case 'astro':
      ctx.fillStyle = 'rgba(180,220,255,.18)'; ctx.beginPath(); ctx.arc(0, 0, r + 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(225,245,255,.9)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r + 3, -2.4, -1.6); ctx.stroke();
      ctx.strokeStyle = '#90a4ae'; ctx.beginPath(); ctx.moveTo(0, -r - 8); ctx.lineTo(3, -r - 20); ctx.stroke();
      ctx.fillStyle = look.accent; ctx.beginPath(); ctx.arc(3, -r - 22, 4, 0, Math.PI * 2); ctx.fill();
      break;
    case 'wolf':
      ctx.fillStyle = look.dark;
      for (const [x0, x1] of [[-r * 0.75, -r * 0.05], [r * 0.05, r * 0.75]]) { ctx.beginPath(); ctx.moveTo(x0, -r * 0.7); ctx.lineTo((x0 + x1) / 2, -r * 1.75); ctx.lineTo(x1, -r * 0.8); ctx.fill(); }
      ctx.fillStyle = '#ffccbc';
      for (const xm of [-r * 0.4, r * 0.4]) { ctx.beginPath(); ctx.moveTo(xm - 5, -r * 0.85); ctx.lineTo(xm, -r * 1.4); ctx.lineTo(xm + 5, -r * 0.85); ctx.fill(); }
      ctx.fillStyle = look.accent; ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.15, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = look.dark; ctx.lineWidth = 4; ctx.lineCap = 'round';                                           // shaggy tail of hair
      ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.quadraticCurveTo(-r * 1.6, r * 0.2 + Math.sin(t * 6) * 3, -r * 1.4, r * 0.9); ctx.stroke();
      break;
    case 'leafcrown':
      for (let k = 0; k < 7; k++) {
        const a = Math.PI + 0.2 + k * (Math.PI - 0.4) / 6;
        ctx.fillStyle = k % 2 ? '#558b2f' : '#8bc34a';
        ctx.beginPath(); ctx.ellipse(Math.cos(a) * (r + 1), Math.sin(a) * (r + 1), 8, 4, a + Math.PI / 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = look.accent; ctx.beginPath(); ctx.arc(0, -r - 3, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff8a80'; ctx.beginPath(); ctx.arc(0, -r - 3, 2.2, 0, Math.PI * 2); ctx.fill();
      break;
    case 'chainwrap':
      ctx.fillStyle = look.dark; ctx.fillRect(-r, -r * 0.05, r * 2, r * 0.75);                                     // face wrap
      ctx.fillStyle = look.accent; ctx.fillRect(-r, -r * 0.62, r * 2, 5);
      ctx.strokeStyle = look.accent; ctx.lineWidth = 2;
      for (let k = 0; k < 4; k++) {                                                                                   // trailing chain links
        const cx = -r - 6 - k * 9, cy = -r * 0.5 + k * 4 + Math.sin(t * 10 + k) * 3;
        ctx.beginPath(); ctx.ellipse(cx, cy, 5, 3, k % 2 ? 0.6 : -0.6, 0, Math.PI * 2); ctx.stroke();
      }
      break;
    case 'dj':
      ctx.fillStyle = look.accent; ctx.beginPath(); ctx.arc(0, -r * 0.1, r + 2, Math.PI, 0); ctx.fill();              // cap
      ctx.fillRect(-r - 14, -r * 0.2, 16, 5);                                                                         // brim backwards
      ctx.strokeStyle = '#212121'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r + 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.fillStyle = '#212121'; ctx.beginPath(); ctx.ellipse(0, r * 0.05, 6, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#00e5ff'; ctx.beginPath(); ctx.arc(0, r * 0.05, 3, 0, Math.PI * 2); ctx.fill();
      { const ph = (t * 1.4) % 1; ctx.globalAlpha *= 1 - ph; ctx.fillStyle = look.accent;                             // a floating music note
        ctx.beginPath(); ctx.arc(r * 0.9 + ph * 10, -r * 1.2 - ph * 26, 3.5, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(r * 0.9 + ph * 10 + 2, -r * 1.2 - ph * 26 - 12, 2, 12); }
      break;
    case 'headphones':
      ctx.strokeStyle = '#263238'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r + 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.ellipse(-r * 0.15, 0, 7, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.fillStyle = look.accent; ctx.shadowColor = look.accent; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.ellipse(-r * 0.15, 0, 3, 6, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      break;
    case 'scarf':
      tails(look.accent, r * 0.9);
      ctx.strokeStyle = look.accent; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, r * 0.9, r * 0.75, Math.PI * 0.05, Math.PI * 0.95); ctx.stroke();
      ctx.strokeStyle = '#4a5568'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r, -r * 0.35); ctx.lineTo(r, -r * 0.35); ctx.stroke();
      ctx.fillStyle = 'rgba(0,216,255,.8)'; ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.35, 4, 0, Math.PI * 2); ctx.fill();   // goggle
      break;
    case 'hood':
      ctx.fillStyle = look.accent; ctx.beginPath();
      ctx.arc(0, 0, r + 4, Math.PI * 0.92, Math.PI * 2.05); ctx.lineTo(-r * 0.2, r + 6); ctx.lineTo(-r - 6, r * 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d6ff6a'; ctx.fillRect(r * 0.2, -r * 0.3, r * 0.55, 3.5);          // glowing eye slit
      break;
    case 'bun':
      ctx.fillStyle = look.accent; ctx.beginPath(); ctx.arc(-r * 0.35, -r - 5, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d33'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(-r * 0.35, -r - 5, 8, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
      ctx.fillStyle = '#7a3a10';                                                         // prayer beads
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(-r * 0.6 + i * r * 0.32, r + 6 + Math.sin(i) * 2, 3, 0, Math.PI * 2); ctx.fill(); }
      break;
    case 'tiara':
      ctx.save(); ctx.translate(0, -r - 6); ctx.rotate(Math.sin(t * 3) * 0.15);
      ctx.shadowColor = look.accent; ctx.shadowBlur = 10; ctx.fillStyle = look.accent; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 4 : 10; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.restore();
      ctx.strokeStyle = look.accent; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r + 1, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      break;
    case 'kasa':
      ctx.fillStyle = look.accent; ctx.strokeStyle = '#8a6b30'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r - 16, -r * 0.35); ctx.lineTo(0, -r - 16); ctx.lineTo(r + 16, -r * 0.35); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.6); ctx.lineTo(0, -r - 10); ctx.lineTo(r * 0.5, -r * 0.6); ctx.stroke();
      ctx.strokeStyle = '#3a2a1a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-r * 0.2, r * 0.9); ctx.lineTo(-r * 1.6, r * 3.2); ctx.stroke();   // sword hilt over the shoulder
      break;
    case 'crown':
      ctx.fillStyle = look.accent; ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r * 0.85, -r * 0.55);
      [[-0.6, -1.6], [-0.35, -0.95], [0, -1.9], [0.35, -0.95], [0.6, -1.6], [0.85, -0.55]].forEach(([px, py]) => ctx.lineTo(px * r, py * r));
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff3cd2'; ctx.beginPath(); ctx.arc(0, -r * 1.05, 3.5, 0, Math.PI * 2); ctx.fill();
      // horns
      ctx.fillStyle = '#1a0f26';
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * r * 0.7, -r * 0.4); ctx.quadraticCurveTo(s * r * 1.6, -r * 0.9, s * r * 1.3, -r * 1.7); ctx.lineTo(s * r * 0.95, -r * 0.6); ctx.fill(); }
      break;
  }
  if (look.eye) {
    ctx.shadowColor = look.eye; ctx.shadowBlur = 10; ctx.fillStyle = look.eye;
    ctx.beginPath(); ctx.arc(r * 0.45, -r * 0.12, look.sc > 1.2 ? 4 : 3, 0, Math.PI * 2); ctx.fill();
    if (look.sc > 1.2) { ctx.beginPath(); ctx.arc(r * 0.05, -r * 0.12, 3.2, 0, Math.PI * 2); ctx.fill(); }
  }
  ctx.restore();
}

// Draw a character standing in idle at (x, groundY), scaled by k.
// fx: { possessed, silhouette, alpha }
function drawPreview(char, alt, x, gy, k, f, clock, poseName = 'stance', fx = {}) {
  const look = { color: alt ? char.alt[0] : char.color, dark: alt ? char.alt[1] : char.dark, accent: char.accent, acc: char.acc, line: char.line, sc: char.sc,
                 eye: char.boss ? '#ff3355' : fx.possessed ? '#e2a6ff' : null };
  if (fx.silhouette) { look.color = '#0c0814'; look.dark = '#0c0814'; look.accent = '#0c0814'; }
  ctx.save(); ctx.translate(x, gy); ctx.scale(k, k);
  if (fx.alpha !== undefined) ctx.globalAlpha = fx.alpha;
  const s = skeleton(idlePose(poseName, clock), 0, 0, f, char.sc, 0);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(0, 0, 44 * char.sc, 6, 0, 0, Math.PI * 2); ctx.fill();
  if (char.boss || fx.possessed) { ctx.shadowColor = char.boss ? '#ff2a8a' : '#b44cff'; ctx.shadowBlur = 22; }
  drawFighter(s, look, f, { t: clock });
  ctx.restore();
}

// Word-wrap text to a width (in the given font).
function wrapText(text, maxW, font) {
  ctx.save(); ctx.font = font;
  const words = text.split(' '), lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  ctx.restore();
  return lines;
}

function bigText(txt, size, y, fill, stroke, alpha = 1, x = W / 2) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(4, size * 0.13); ctx.strokeStyle = stroke; ctx.strokeText(txt, x, y);
  ctx.fillStyle = fill; ctx.fillText(txt, x, y);
  ctx.restore();
}

function smallText(txt, x, y, size = 24, fill = '#fff', align = 'center', alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.lineWidth = 4; ctx.strokeStyle = '#140f19'; ctx.strokeText(txt, x, y);
  ctx.fillStyle = fill; ctx.fillText(txt, x, y); ctx.restore();
}

// Draw "A  D" / "Esc  or  P" as keyboard keycaps centred on (cx, y).
function keycaps(label, cx, y, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = `22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const parts = label.split(/\s{2,}/).map(t => ({ t, cap: t !== 'or', w: t === 'or' ? ctx.measureText(t).width : Math.max(38, ctx.measureText(t).width + 18) }));
  const gap = 8, total = parts.reduce((s, p) => s + p.w, 0) + gap * (parts.length - 1);
  let x = cx - total / 2;
  for (const p of parts) {
    if (p.cap) {
      ctx.fillStyle = '#2c2238'; ctx.fillRect(x, y - 17, p.w, 36);
      ctx.fillStyle = '#f2ecf7'; ctx.fillRect(x, y - 19, p.w, 32);
      ctx.fillStyle = '#1a1222'; ctx.fillText(p.t, x + p.w / 2, y - 2);
    } else {
      ctx.fillStyle = '#c9b8d6'; ctx.fillText(p.t, x + p.w / 2, y - 2);
    }
    x += p.w + gap;
  }
  ctx.restore();
}

function panel(x, y, w, h, border = 'rgba(255,255,255,.15)') {
  ctx.fillStyle = 'rgba(14,9,22,.82)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = border; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

// ---------------------------------------------------------------------------
// Game
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Online play
//   Uses the page's `room` capability (everyone who has the game open right now).
//   Host-authoritative: the host runs the fight and shares a snapshot through its
//   presence ~30x a second; each guest shares its buttons through its presence.
//   Presence is used for everything because every participant may set it.
// ---------------------------------------------------------------------------

// A room with the same shape as the page's `room` capability, built on a simple message pipe:
//   - BroadcastChannel: tabs of one browser (local testing, ?mockroom)
//   - WebSocket to lan_server.py: devices on the same Wi-Fi (local network play)
function makeMockRoom(bc = new BroadcastChannel('ss-mockroom')) {
  const me = Math.random().toString(36).slice(2, 10), rooms = {};
  const R = name => rooms[name] || (rooms[name] = { peers: new Map(), listeners: new Set(), mine: {}, joined: false });
  const snap = r => [{ peer: me, isMe: true, sameTab: true, kind: 'viewer', by: null, guest: false, presence: r.mine, updatedAt: Date.now() },
    ...[...r.peers].map(([peer, v]) => ({ peer, isMe: false, sameTab: false, kind: 'viewer', by: null, guest: false, presence: v.presence, updatedAt: v.at }))];
  const notify = r => { const peers = snap(r); r.listeners.forEach(fn => fn({ peers, joined: [], left: [], updated: [] })); };
  const send = name => bc.postMessage({ t: 'p', room: name, peer: me, presence: R(name).mine });
  bc.onmessage = e => {
    const m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.t === 'gone') { for (const r of Object.values(rooms)) if (r.peers.delete(m.peer)) notify(r); return; }
    if (typeof m.room !== 'string' || m.peer === me) return;
    const r = R(m.room);
    if (!r.joined) return;
    if (m.t === 'p') { r.peers.set(m.peer, { presence: m.presence, at: Date.now(), seen: Date.now() }); notify(r); }
    else if (m.t === 'bye') { r.peers.delete(m.peer); notify(r); }
    else if (m.t === 'hello') send(m.room);
  };
  const beat = setInterval(() => {
    if (bc.closed) return clearInterval(beat);
    const now = Date.now();
    for (const [name, r] of Object.entries(rooms)) {
      if (!r.joined) continue;
      send(name);
      let ch = false;
      for (const [p, v] of r.peers) if (now - v.seen > 3000) { r.peers.delete(p); ch = true; }
      if (ch) notify(r);
    }
  }, 1000);
  addEventListener('beforeunload', () => { for (const name in rooms) if (rooms[name].joined) bc.postMessage({ t: 'bye', room: name, peer: me }); });
  const api = name => {
    const r = R(name); let pending = false;
    return {
      name,
      presence(patch) {
        const next = { ...r.mine };
        for (const k in patch) { if (patch[k] === null) delete next[k]; else next[k] = patch[k]; }
        r.mine = next;
        if (!pending) { pending = true; setTimeout(() => { pending = false; send(name); notify(r); }, 33); }
        return Promise.resolve();
      },
      peers: () => snap(r),
      onPeers(fn) { r.listeners.add(fn); setTimeout(() => fn({ peers: snap(r), joined: snap(r), left: [], updated: [] }), 0); return () => r.listeners.delete(fn); },
      connected: () => true, emit: () => Promise.resolve(), on: () => () => {},
      leave() { r.joined = false; bc.postMessage({ t: 'bye', room: name, peer: me }); r.peers.clear(); r.mine = {}; return Promise.resolve(); },
    };
  };
  R('').joined = true;
  const lobby = api('');
  lobby.connected = () => bc.connected ? bc.connected() : true;
  lobby.join = async name => { const r = R(name); r.joined = true; r.mine = {}; r.peers.clear(); bc.postMessage({ t: 'hello', room: name, peer: me }); send(name); return api(name); };
  return lobby;
}

// A WebSocket to lan_server.py, wrapped to look like a BroadcastChannel. Reconnects on its own.
function connectLan(timeout = 1500) {
  return new Promise(resolve => {
    const url = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
    const pipe = { onmessage: null, ws: null, queue: [], up: false,
      postMessage(m) { const t = JSON.stringify(m); if (this.up) { try { this.ws.send(t); } catch (e) { /* reconnecting */ } } },
      connected() { return this.up; } };
    let first = true;
    const open = () => {
      let ws;
      try { ws = new WebSocket(url); } catch (e) { if (first) { first = false; resolve(null); } return; }
      pipe.ws = ws;
      const t = first ? setTimeout(() => { if (first) { first = false; try { ws.close(); } catch (e) { /* */ } resolve(null); } }, timeout) : 0;
      ws.onopen = () => { pipe.up = true; if (first) { first = false; clearTimeout(t); resolve(pipe); } };
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (err) { return; } if (pipe.onmessage) pipe.onmessage({ data: m }); };
      ws.onclose = () => {
        const was = pipe.up; pipe.up = false;
        if (first) { first = false; clearTimeout(t); resolve(null); return; }
        if (was || pipe.ws === ws) setTimeout(open, 2000);
      };
    };
    open();
  });
}

// ----- internet play without a server of our own (for GitHub Pages etc.) -----
// PeerJS (WebRTC) links browsers directly; its free public server only introduces them.
// Star layout: the host's browser is the hub and relays every message to the other players,
// so to the netcode it looks exactly like the LAN relay (a BroadcastChannel-like pipe).
const PEER_PREFIX = 'stickman-showdown-v1-';
const PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
let peerLibP = null;
function loadPeerJS() {
  const get = () => window.Peer || (window.peerjs && window.peerjs.Peer);
  if (get()) return Promise.resolve(get());
  return peerLibP || (peerLibP = new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = PEERJS_URL; sc.async = true;
    sc.onload = () => get() ? res(get()) : rej(new Error('PeerJS missing'));
    sc.onerror = () => { peerLibP = null; rej(new Error('Could not load PeerJS')); };
    document.head.appendChild(sc);
  }));
}

// host side: resolves to a pipe, 'taken' (code already used by someone) or null (no internet / server down)
function peerHub(Peer, code, maxGuests = 3) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (!done) { done = true; clearTimeout(to); resolve(v); } };
    const peer = new Peer(PEER_PREFIX + code, { debug: 0 });
    const conns = new Set();
    const pipe = { onmessage: null, closed: false, kind: 'hub', conns,
      postMessage(m) { for (const c of conns) if (c.open) { try { c.send(m); } catch (e) { /* closing */ } } },
      connected() { return !this.closed; },
      close() { this.closed = true; conns.clear(); try { peer.destroy(); } catch (e) { /* */ } } };
    const deliver = m => { if (pipe.onmessage && !pipe.closed) pipe.onmessage({ data: m }); };
    const to = setTimeout(() => { try { peer.destroy(); } catch (e) { /* */ } finish(null); }, 12000);
    peer.on('open', () => finish(pipe));
    peer.on('error', err => {
      if (!done) { try { peer.destroy(); } catch (e) { /* */ } finish(err && err.type === 'unavailable-id' ? 'taken' : null); }
    });
    peer.on('disconnected', () => { if (!pipe.closed) { try { peer.reconnect(); } catch (e) { /* players already linked stay linked */ } } });
    peer.on('connection', c => {
      c.on('open', () => {
        if (pipe.closed) { c.close(); return; }
        if (conns.size >= maxGuests) { try { c.send({ t: 'full' }); } catch (e) { /* */ } setTimeout(() => c.close(), 400); return; }
        conns.add(c);
        try { c.send({ t: 'welcome' }); } catch (e) { /* */ }
      });
      c.on('data', m => {
        if (!conns.has(c) || !m || typeof m !== 'object') return;
        if (typeof m.peer === 'string') c.gamePeer = m.peer.slice(0, 16);
        for (const o of conns) if (o !== c && o.open) { try { o.send(m); } catch (e) { /* */ } }
        deliver(m);
      });
      const gone = () => {
        if (!conns.delete(c) || !c.gamePeer) return;
        const g = { t: 'gone', peer: c.gamePeer };
        pipe.postMessage(g); deliver(g);
      };
      c.on('close', gone); c.on('error', gone);
    });
  });
}

// guest side: resolves to a pipe, 'nogame', 'full' or null
function peerSpoke(Peer, code) {
  return new Promise(resolve => {
    let done = false, conn = null;
    const peer = new Peer({ debug: 0 });
    const pipe = { onmessage: null, closed: false, up: false, kind: 'spoke',
      postMessage(m) { if (conn && conn.open) { try { conn.send(m); } catch (e) { /* */ } } },
      connected() { return this.up; },
      close() { this.closed = true; this.up = false; try { peer.destroy(); } catch (e) { /* */ } } };
    const finish = v => { if (!done) { done = true; clearTimeout(to); if (v !== pipe) { try { peer.destroy(); } catch (e) { /* */ } } resolve(v); } };
    const to = setTimeout(() => finish(null), 15000);
    peer.on('error', err => finish(err && err.type === 'peer-unavailable' ? 'nogame' : null));
    peer.on('open', () => {
      conn = peer.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
      conn.on('data', m => {
        if (!m || typeof m !== 'object') return;
        if (m.t === 'welcome') { pipe.up = true; finish(pipe); return; }
        if (m.t === 'full') { finish('full'); return; }
        if (pipe.onmessage && !pipe.closed) pipe.onmessage({ data: m });
      });
      conn.on('close', () => { pipe.up = false; finish(null); });
      conn.on('error', () => { pipe.up = false; finish(null); });
    });
  });
}

const STATES = ['idle', 'walk', 'crouch', 'block', 'attack', 'jump', 'special', 'hurt', 'down', 'lying', 'getup', 'recover', 'win'];
const PROJ_KINDS = ['fireball', 'ice', 'wave', 'orb', 'spike', 'warn', 'venom', 'chi', 'star', 'boom', 'twister', 'thorn', 'breath', 'sonic', 'meteor'];
const PROJ_R = { fireball: 20, ice: 18, wave: 26, orb: 17, spike: 44, warn: 60, venom: 15, chi: 40, star: 18, boom: 22, twister: 44, thorn: 42, breath: 24, sonic: 36, meteor: 30 };
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;

const net = {
  room: null, mock: false, lan: false, lanUrls: [], checked: false, game: null, role: null, code: null, view: 'menu', sel: 0, msg: '', msgT: 0,
  settings: { max: 4, cpu: true, stage: 0, mode: 'ffa', together: true, crazy: false }, myChar: 0, myReady: false, firstSeen: {}, lastLobby: '', lastLobbyAd: '',
  mySlot: -1, evId: 0, evLog: [], lastEv: -1, ic: { u: 0, p: 0, k: 0, s: 0 }, lastInp: '', seen: {}, missing: {},
  lastSnapObj: null, cfgKey: '', hostGoneT: 0, rowRects: [], lastPhase: null,
  p2p: false, pipe: null, p2pTok: 0, codeBuf: '', autoJoin: null,
  get active() { return !!this.role && game.screen === 'fight'; },

  async init() {
    try {
      if (window.claude && typeof window.claude.use === 'function') this.room = await window.claude.use('room');
      if (!this.room && /[?&]mockroom/.test(location.search)) { this.room = makeMockRoom(); this.mock = true; }
      if (!this.room && /^https?:$/.test(location.protocol)) {
        const pipe = await connectLan();
        if (pipe) {
          this.room = makeMockRoom(pipe); this.lan = true;
          fetch('/lan-info').then(r => r.json()).then(j => {
            if (j && Array.isArray(j.ips)) this.lanUrls = j.ips.slice(0, 2).map(ip => `http://${ip}:${j.port | 0}`);
          }).catch(() => {});
        }
      }
    } catch (e) { this.room = null; }
    if (!this.room) {                       // no claude.ai room and no LAN server: internet play over PeerJS
      this.p2p = true;
      const m = /[?&]join=([a-z]{4})(?:&|$)/i.exec(location.search);
      if (m) this.autoJoin = m[1].toLowerCase();
    }
    this.checked = true;
    if (this.room) { try { this.room.onPeers(() => {}); } catch (e) { /* ignore */ } }
  },

  say(m) { this.msg = m; this.msgT = 4; },
  me(room) { const p = (room || this.game || this.room).peers().find(x => x.sameTab); return p ? p.peer : null; },
  viewers(room) { return (room || this.game).peers().filter(p => p.kind === 'viewer'); },
  hostPeer() { return this.game ? this.viewers().find(p => !p.sameTab && p.presence && p.presence.role === 'host') : null; },
  openGames() {
    if (!this.room) return [];
    return this.room.peers().filter(p => !p.sameTab && p.presence && p.presence.host && typeof p.presence.host.code === 'string')
      .map(p => p.presence.host).filter(h => /^[a-z]{4}$/.test(h.code)).slice(0, 5);
  },

  open() {
    game.screen = 'online'; game.mode = 'online';
    this.view = !this.checked ? 'connecting' : this.role ? 'lobby' : (this.room || this.p2p) ? 'menu' : 'unavailable';
    this.sel = 0;
    game.showVideo(); music.tr = 0; music.play('title');
    if (this.p2p && this.autoJoin && !this.role) { const c = this.autoJoin; this.autoJoin = null; this.joinCode(c); }
  },

  inviteLink() { return `${location.origin}${location.pathname}?join=${this.code}`; },

  // ----- PeerJS (internet play from any static web host) -----
  async hostP2P() {
    const tok = ++this.p2pTok;
    this.view = 'p2pwait'; this.waitText = 'CREATING GAME…';
    let Peer;
    try { Peer = await loadPeerJS(); } catch (e) { if (tok === this.p2pTok) { this.view = 'menu'; this.say('Could not load online play — check your internet connection.'); } return; }
    for (let tries = 0; tries < 5; tries++) {
      const code = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz'[Math.floor(Math.random() * 23)]).join('');
      const res = await peerHub(Peer, code);
      if (tok !== this.p2pTok) { if (res && res.close) res.close(); return; }     // cancelled meanwhile
      if (res === 'taken') continue;
      if (!res) { this.view = 'menu'; return this.say('Could not reach the online server — check your internet and try again.'); }
      this.pipe = res; this.room = makeMockRoom(res);
      return this.host(code);
    }
    this.view = 'menu'; this.say('Could not create a game — try again.');
  },

  async joinCode(code) {
    code = String(code || '').toLowerCase();
    if (!/^[a-z]{4}$/.test(code)) { this.view = 'code'; return this.say('A game code is 4 letters.'); }
    const tok = ++this.p2pTok;
    this.view = 'p2pwait'; this.waitText = `JOINING ${code.toUpperCase()}…`;
    let Peer;
    try { Peer = await loadPeerJS(); } catch (e) { if (tok === this.p2pTok) { this.view = 'menu'; this.say('Could not load online play — check your internet connection.'); } return; }
    const res = await peerSpoke(Peer, code);
    if (tok !== this.p2pTok) { if (res && res.close) res.close(); return; }
    if (res === 'nogame') { this.view = 'code'; this.codeBuf = ''; return this.say(`No game found with code ${code.toUpperCase()}.`); }
    if (res === 'full') { this.view = 'menu'; return this.say('That game is full.'); }
    if (!res) { this.view = 'menu'; return this.say('Could not connect to that game — try again. (Some school/work networks block it.)'); }
    this.pipe = res; this.room = makeMockRoom(res);
    return this.join(code);
  },

  closeP2P() {
    const p = this.pipe;
    this.pipe = null; this.room = null;
    if (p) { p.closed = true; setTimeout(() => p.close(), 300); }   // let the goodbye message go out first
  },

  async host(fixed) {
    this.view = 'connecting';
    const code = fixed || Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz'[Math.floor(Math.random() * 23)]).join('');
    try { this.game = await this.room.join('ss-' + code); } catch (e) { this.view = 'menu'; return this.say('Could not create a room — try again.'); }
    Object.assign(this, { role: 'host', code, view: 'lobby', sel: 0, myReady: true, firstSeen: {}, lastLobby: '', seen: {}, missing: {} });
    this.game.onPeers(() => {});
    this.game.presence({ role: 'host', char: this.myChar, ready: true });
    sfx.select();
  },

  async join(code) {
    this.view = 'connecting';
    try { this.game = await this.room.join('ss-' + code); } catch (e) { this.view = 'menu'; return this.say('Could not join that room.'); }
    Object.assign(this, { role: 'client', code, view: 'lobby', sel: 0, myReady: false, lastEv: -1, cfgKey: '', hostGoneT: 0, lastSnapObj: null, ic: { u: 0, p: 0, k: 0, s: 0 } });
    this.game.onPeers(() => {});
    this.game.presence({ role: 'player', char: this.myChar, ready: false });
    sfx.select();
  },

  leave(msg) {
    if (this.game) { try { this.game.leave(); } catch (e) { /* ignore */ } }
    if (this.room) this.room.presence({ host: null }).catch(() => {});
    Object.assign(this, { game: null, role: null, code: null, mySlot: -1, lastLobbyAd: '' });
    if (this.p2p) this.closeP2P();
    game.paused = false; game.showGuide = false;
    this.open();
    if (msg) this.say(msg);
  },

  // ----- host side -----
  slots() {
    const now = performance.now();
    const ps = this.viewers();
    for (const p of ps) if (!(p.peer in this.firstSeen)) this.firstSeen[p.peer] = p.sameTab ? -1 : now;
    return ps.filter(p => p.sameTab || (p.presence && p.presence.role === 'player'))
      .sort((a, b) => this.firstSeen[a.peer] - this.firstSeen[b.peer])
      .slice(0, this.maxFighters())
      .map(p => ({ peer: p.peer, me: p.sameTab, char: p.sameTab ? this.myChar : clamp(p.presence.char | 0, 0, ROSTER.length), ready: p.sameTab || !!p.presence.ready }));
  },

  maxFighters() { return this.settings.mode !== 'ffa' ? 4 : this.settings.max; },
  cpuFill() { return this.settings.mode !== 'ffa' || this.settings.cpu; },

  pushLobby(started) {
    if (this.role !== 'host') return;
    const sl = this.slots();
    const lobby = { order: sl.map(s => s.peer), max: this.maxFighters(), cpu: this.cpuFill(), stage: this.settings.stage, diff: game.diff, started: !!started,
      mode: this.settings.mode, together: this.settings.together, crazy: !!this.settings.crazy };
    const key = JSON.stringify(lobby) + this.myChar;
    if (key !== this.lastLobby) { this.lastLobby = key; this.game.presence({ role: 'host', char: this.myChar, ready: true, lobby }); }
    const ad = { code: this.code, n: sl.length, max: this.maxFighters(), open: !started && sl.length < this.maxFighters() };
    const adKey = JSON.stringify(ad);
    if (adKey !== this.lastLobbyAd) { this.lastLobbyAd = adKey; this.room.presence({ host: ad }).catch(() => {}); }
    this.started = !!started;
  },

  startGame() {
    const sl = this.slots();
    if (!sl.every(s => s.ready)) return this.say('Waiting for everyone to press READY.');
    const specs = sl.map((s, i) => ({ char: ROSTER[s.char] || ROSTER[randChar()], tag: i === 0 ? 'HOST' : `P${i + 1}`,
      ctrl: s.me ? { type: 'kb', scheme: SCHEMES.solo } : { type: 'net', peer: s.peer } }));
    if (this.cpuFill()) while (specs.length < this.maxFighters()) {
      const free = ROSTER.map((c, i) => i).filter(i => !specs.some(s => s.char === ROSTER[i]));
      const pick = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * ROSTER.length);
      specs.push({ char: ROSTER[pick], tag: 'CPU', ctrl: { type: 'cpu', ai: new CPU(DIFF_NAMES[game.diff]) } });
    }
    if (specs.length < 2) return this.say('You need at least 2 fighters — wait for a friend or turn CPU FILL on.');
    this.seen = {}; this.missing = {}; this.evLog = []; this.mySlot = 0;
    const tm = this.settings.mode !== 'ffa' ? this.settings.mode : null;
    if (tm) specs.forEach((sp, i) => { sp.team = teamOf(i, this.settings.together); });
    game.mode = specs.length > 2 ? 'rumble' : 'vs'; game.twoP = false; game.roundsToWin = 2;
    game.stage = pickStage(this.settings.stage);
    game.setFighters(specs, tm);
    game.crazyOn = !!this.settings.crazy;
    game.beginFight();
    this.pushLobby(true);
  },

  backToLobby() {
    this.pushLobby(false);
    game.paused = false;
    this.game.presence({ snap: null });
    this.open();
  },

  inputFor(c, f) {
    const p = this.viewers().find(x => x.peer === c.peer);
    if (!p) {
      this.missing[c.peer] = (this.missing[c.peer] || 0) + 1 / 60;
      if (this.missing[c.peer] > 2.5) {                 // they left: a CPU takes over
        game.ctrl[f.slot] = { type: 'cpu', ai: new CPU('NORMAL') }; f.tag = 'CPU';
        game.callout(f, 'PLAYER LEFT');
      }
      return NO_INPUT;
    }
    this.missing[c.peer] = 0;
    const i = (p.presence && p.presence.inp) || {}, s = this.seen[c.peer] || (this.seen[c.peer] = { u: i.u, p: i.p, k: i.k, s: i.s });
    const out = { left: !!i.l, right: !!i.r, down: !!i.d, block: !!i.b, upP: i.u !== s.u, punchP: i.p !== s.p, kickP: i.k !== s.k, specialP: i.s !== s.s };
    Object.assign(s, { u: i.u, p: i.p, k: i.k, s: i.s });
    return out;
  },

  log(ev) { this.evId++; this.evLog.push([this.evId, ...ev]); if (this.evLog.length > 16) this.evLog.shift(); },

  sendSnapshot() {
    const g = game;
    const snap = {
      ph: g.phase, pt: r2(g.phaseT), tm: Math.ceil(g.timer), rd: g.round, kt: g.koText, md: g.mode, rw: g.roundsToWin,
      st: STAGES.indexOf(g.stage), kw: g.koWinner ? g.koWinner.slot : -1, ch: g.champ && g.phase === 'over' ? g.champ.slot : -1, pf: g.perfect ? 1 : 0,
      su: g.superT > 0 ? [g.superF.slot, g.superText || '', g.superSub || '', r2(g.superT)] : 0, fl: r2(g.flash), sh: r1(g.shakeAmt),
      f: g.fighters.map(f => [f.charIdx, f.tag, r1(f.x), r1(f.air), f.f, r1(f.hp), r1(f.trail), Math.round(f.meter), f.wins, r2(f.alpha),
        f.frozen > 0 ? 1 : 0, f.flinch > 0 ? 1 : 0, STATES.indexOf(f.state), f.jk ? 1 : 0, f.inv > 0 ? 1 : 0, ...KEYS.map(k => Math.round(f.pose[k]))]),
      p: g.projs.slice(0, 12).map(p => [PROJ_KINDS.indexOf(p.kind), Math.round(p.x), Math.round(p.y), Math.round(p.vx), r2(p.t), r2(p.life), r2(p.delay || 0)]),
      e: this.evLog,
      tmd: g.teamMode || 0, tms: g.fighters.map(f => f.team === undefined ? -1 : f.team), out: g.fighters.map(f => f.elim ? 2 : f.out ? 1 : 0),
      ct: g.champTeam, tw: g.teamWins, rv: g.fighters.map(f => r2(f.revT || 0)), tq: g.tagQ || 0,
      cz: g.crazy || 0, sc: g.fighters.map(f => r2(f.sc)),
    };
    this.game.presence({ snap });
  },

  // ----- guest side -----
  sendInput() {
    const s = SCHEMES.solo;
    if (anyPressed(s.up)) this.ic.u++;
    if (anyPressed(s.punch)) this.ic.p++;
    if (anyPressed(s.kick)) this.ic.k++;
    if (anyPressed(s.special)) this.ic.s++;
    const inp = { l: anyHeld(s.left) ? 1 : 0, r: anyHeld(s.right) ? 1 : 0, d: anyHeld(s.down) ? 1 : 0, b: anyHeld(s.block) ? 1 : 0, ...this.ic };
    const key = JSON.stringify(inp);
    if (key !== this.lastInp) { this.lastInp = key; this.game.presence({ inp }); }
  },

  hostLobby() { const h = this.hostPeer(); return h && h.presence.lobby; },

  // called every frame while a guest is in the lobby or in a fight
  guestTick(dt) {
    const h = this.hostPeer();
    if (!h) { this.hostGoneT += dt; if (this.hostGoneT > 4) this.leave('The host left the game.'); return null; }
    this.hostGoneT = 0;
    const lobby = h.presence.lobby, me = this.me();
    if (lobby && lobby.started && h.presence.snap && game.screen !== 'fight') {
      this.mySlot = lobby.order.indexOf(me);
      this.cfgKey = ''; this.lastEv = -1; this.lastPhase = null;
    }
    if (lobby && !lobby.started && game.screen === 'fight') { this.open(); return null; }
    return h;
  },

  applySnapshot(dt) {
    const h = this.guestTick(dt);
    if (!h || !h.presence.snap) return;
    const s = h.presence.snap, g = game;
    const tms = s.tms || [];
    const cfg = s.f.map(f => f[0] + ':' + f[1]).join(',') + '|' + s.st + '|' + (s.tmd || '') + tms.join('');
    if (cfg !== this.cfgKey) {
      this.cfgKey = cfg;
      g.mode = s.md; g.twoP = false; g.roundsToWin = s.rw;
      g.stage = STAGES[s.st] || STAGES[0];
      g.setFighters(s.f.map((f, i) => ({ char: ROSTER[f[0]] || ROSTER[0], tag: f[1], ctrl: { type: 'remote' }, team: tms[i] >= 0 ? tms[i] : undefined })), s.tmd || null);
      g.fighters.forEach((f, i) => { const d = s.f[i]; f.x = d[2]; f.air = d[3]; });
      g.enterFightScreen();
      g.effects = []; g.parts = []; g.pops = [];
    }
    if (s !== this.lastSnapObj) {
      this.lastSnapObj = s;
      Object.assign(g, { phase: s.ph, phaseT: s.pt, timer: s.tm, round: s.rd, koText: s.kt, perfect: !!s.pf, flash: Math.max(g.flash, s.fl), shakeAmt: Math.max(g.shakeAmt, s.sh) });
      g.koWinner = g.fighters[s.kw] || null;
      g.champTeam = s.ct === undefined ? -1 : s.ct; g.teamWins = s.tw || [0, 0]; g.tagQ = s.tq || null;
      (s.out || []).forEach((o, i) => { const f = g.fighters[i]; if (f) { f.out = o > 0; f.elim = o === 2; } });
      (s.rv || []).forEach((v, i) => { if (g.fighters[i]) g.fighters[i].revT = v; });
      g.champ = g.fighters[s.ch] || null;
      g.crazy = s.cz || null;
      (s.sc || []).forEach((v, i) => { const f = g.fighters[i]; if (f && v) f.sc = f.look.sc = v; });
      if (s.su) { g.superT = s.su[3]; g.superF = g.fighters[s.su[0]]; g.superText = s.su[1] || null; g.superSub = s.su[2] || null; } else g.superT = 0;
      s.f.forEach((d, i) => {
        const f = g.fighters[i]; if (!f) return;
        f.net = { x: d[2], air: d[3], pose: Object.fromEntries(KEYS.map((k, j) => [k, d[15 + j]])) };
        Object.assign(f, { f: d[4], hp: d[5], trail: d[6], meter: d[7], wins: d[8], alpha: d[9], frozen: d[10] ? 0.2 : 0, flinch: d[11] ? 0.1 : 0,
                           state: STATES[d[12]] || 'idle', jk: !!d[13], inv: d[14] ? 0.2 : 0, tag: d[1] });
      });
      g.projs = s.p.map(p => ({ kind: PROJ_KINDS[p[0]], x: p[1], y: p[2], vx: p[3], t: p[4], life: p[5], delay: p[6], r: PROJ_R[PROJ_KINDS[p[0]]], owner: {} }));
      // replay new cosmetic events
      const evs = s.e || [];
      if (this.lastEv < 0) this.lastEv = evs.length ? evs[evs.length - 1][0] : 0;
      for (const ev of evs) if (ev[0] > this.lastEv) { this.lastEv = ev[0]; this.replay(ev); }
      // music follows the phase
      if (s.ph !== this.lastPhase) {
        if (s.ph === 'over') { const me = g.fighters[this.mySlot]; music.play(null); music.jingle(g.teamMode && me ? me.team === g.champTeam : s.ch === this.mySlot); }
        else if (this.lastPhase === 'over' && s.ph === 'intro') { music.track = null; music.play(g.stage.track || 'fight'); }
        this.lastPhase = s.ph;
      }
    } else {
      for (const p of g.projs) { p.x += p.vx * dt; p.t += dt; p.life -= dt; }
      g.phaseT += dt;
      if (g.superT > 0) g.superT -= dt;
    }
    // smooth everyone toward the host's latest positions and poses
    const k = 1 - Math.exp(-dt * 22);
    for (const f of g.fighters) {
      if (!f.net) continue;
      const far = Math.abs(f.net.x - f.x) > 160;
      f.x = far ? f.net.x : f.x + (f.net.x - f.x) * k;
      f.air = Math.abs(f.net.air - f.air) > 200 ? f.net.air : f.air + (f.net.air - f.air) * k;
      for (const key of KEYS) f.pose[key] += (f.net.pose[key] - f.pose[key]) * k;
      f.clock += dt;
      f.skel = skeleton(f.pose, f.x, f.air, f.f, f.sc);
      f.hist.unshift(f.skel); if (f.hist.length > 8) f.hist.pop();
    }
    for (const p of g.projs) {
      if (p.kind === 'fireball') g.part({ x: p.x, y: p.y + (Math.random() - 0.5) * 14, vx: -p.vx * 0.15, vy: -40, life: 0.35, color: Math.random() < 0.5 ? '#ffb02e' : '#ff5a1f', shape: 'dot', r: 6 + Math.random() * 6, g: -300 });
      if (p.kind === 'ice' && Math.random() < 0.6) g.part({ x: p.x, y: p.y, vx: -p.vx * 0.1, vy: (Math.random() - 0.5) * 60, life: 0.4, color: '#e8fbff', shape: 'dot', r: 2.5, g: 120 });
    }
  },

  replay(ev) {
    const [, t, a, b, c, d, e] = ev, g = game;
    if (t === 's' && sfx[a]) sfx[a](b);
    else if (t === 'e') g.effect(a, [b, c], d);
    else if (t === 'k') g.sparks([a, b], c, d, e);
    else if (t === 'd') g.dust(a, b);
    else if (t === 'p') g.poof([a, b]);
    else if (t === 'x') g.shatter([a, b]);
    else if (t === 'c' && g.fighters[a]) g.comboPop(g.fighters[a], b);
    else if (t === 'o' && g.fighters[a]) g.callout(g.fighters[a], String(b).slice(0, 24));
    else if (t === 'z' && g.fighters[a]) g.zap(g.fighters[a]);
  },

  // ----- online screen (menu + lobby) -----
  menuItems() {
    if (this.p2p) return [{ label: 'HOST A GAME', act: () => this.hostP2P() },
      { label: 'JOIN WITH CODE', act: () => { this.view = 'code'; this.codeBuf = ''; } },
      { label: 'BACK', act: () => game.toTitle() }];
    return [{ label: 'HOST A GAME', act: () => this.host() },
      ...this.openGames().map(gm => ({ label: `JOIN  ${gm.code.toUpperCase()}   ·   ${gm.n}/${gm.max} PLAYERS${gm.open ? '' : '  (IN A FIGHT)'}`, act: () => gm.open ? this.join(gm.code) : this.say('That game is mid-fight. Try again in a moment.') })),
      { label: 'BACK', act: () => game.toTitle() }];
  },
  lobbyRows() {
    const team = this.settings.mode !== 'ffa';
    return this.role === 'host'
      ? ['FIGHTER', 'MODE', 'CRAZY RULES', ...(team ? ['TEAMS'] : ['MAX FIGHTERS', 'CPU FILL']), 'STAGE', 'CPU LEVEL', ...(this.p2p ? ['COPY INVITE LINK'] : []), 'START FIGHT', 'LEAVE']
      : ['FIGHTER', 'READY', 'LEAVE'];
  },

  updateScreen(dt) {
    if (this.msgT > 0) this.msgT -= dt;
    const up = ['ArrowUp', 'KeyW'].some(k => pressed.has(k)) || anyPadPressed('up');
    const dn = ['ArrowDown', 'KeyS'].some(k => pressed.has(k)) || anyPadPressed('down');
    const lf = ['ArrowLeft', 'KeyA'].some(k => pressed.has(k)) || anyPadPressed('left');
    const rt = ['ArrowRight', 'KeyD'].some(k => pressed.has(k)) || anyPadPressed('right');
    const ok = CONFIRM_KEYS.some(k => pressed.has(k)) || anyPadPressed('punch');
    const back = pressed.has('Escape') || pressed.has('KeyX') || anyPadPressed('special');
    if (this.view === 'connecting') { if (this.checked && !this.role && !this.game) this.view = (this.room || this.p2p) ? 'menu' : 'unavailable'; return; }
    if (this.view === 'unavailable') { if (ok || back) game.toTitle(); return; }
    if (this.view === 'p2pwait') { if (pressed.has('Escape') || anyPadPressed('special')) { this.p2pTok++; this.view = 'menu'; sfx.blip(); } return; }
    if (this.view === 'code') {
      for (const k of pressed) if (/^Key[A-Z]$/.test(k) && this.codeBuf.length < 4) { this.codeBuf += k[3].toLowerCase(); sfx.blip(); }
      if (pressed.has('Backspace') && this.codeBuf) { this.codeBuf = this.codeBuf.slice(0, -1); sfx.blip(); }
      if (pressed.has('Escape') || anyPadPressed('special')) { this.view = 'menu'; this.codeBuf = ''; }
      else if ((pressed.has('Enter') || pressed.has('NumpadEnter')) && this.codeBuf.length === 4) { sfx.select(); this.joinCode(this.codeBuf); }
      return;
    }
    if (this.view === 'menu') {
      const items = this.menuItems();
      this.sel = clamp(this.sel, 0, items.length - 1);
      if (up) { this.sel = (this.sel + items.length - 1) % items.length; sfx.blip(); }
      if (dn) { this.sel = (this.sel + 1) % items.length; sfx.blip(); }
      if (ok) { sfx.select(); items[this.sel].act(); }
      else if (back) game.toTitle();
      return;
    }
    // lobby
    if (this.role === 'client') {
      const h = this.guestTick(dt);
      if (!this.role) return;
      if (h && h.presence.lobby && h.presence.lobby.started && h.presence.snap) { this.applySnapshot(0); return; }   // the host started: join the fight
    }
    const rows = this.lobbyRows();
    this.sel = clamp(this.sel, 0, rows.length - 1);
    if (up) { this.sel = (this.sel + rows.length - 1) % rows.length; sfx.blip(); }
    if (dn) { this.sel = (this.sel + 1) % rows.length; sfx.blip(); }
    if (lf || rt || ok) this.changeRow(rows[this.sel], rt ? 1 : lf ? -1 : 0, ok);
    if (back) { this.leave(); return; }
    if (this.role === 'host') this.pushLobby(false);
  },

  changeRow(row, d, ok) {
    const n = ROSTER.length, st = this.settings;
    if (row === 'FIGHTER') {
      this.myChar = (this.myChar + (d || 1) + n + 1) % (n + 1); sfx.blip();      // n = RANDOM
      if (this.role === 'client') this.game.presence({ char: this.myChar });
    } else if (row === 'MODE') { st.mode = ONLINE_MODES[(Math.max(0, ONLINE_MODES.indexOf(st.mode)) + (d || 1) + ONLINE_MODES.length) % ONLINE_MODES.length]; this.sel = Math.min(this.sel, this.lobbyRows().length - 1); sfx.blip(); }
    else if (row === 'TEAMS') { st.together = !st.together; sfx.blip(); }
    else if (row === 'CRAZY RULES') { st.crazy = !st.crazy; sfx.blip(); }
    else if (row === 'MAX FIGHTERS') { st.max = 2 + ((st.max - 2 + (d || 1) + 3) % 3); sfx.blip(); }
    else if (row === 'CPU FILL') { st.cpu = !st.cpu; sfx.blip(); }
    else if (row === 'STAGE') { const m = visibleStages().length + 1; st.stage = (st.stage + (d || 1) + m) % m; sfx.blip(); }
    else if (row === 'CPU LEVEL') { game.diff = (game.diff + (d || 1) + 3) % 3; sfx.blip(); }
    else if (row === 'READY' && (ok || d)) { this.myReady = !this.myReady; this.game.presence({ ready: this.myReady }); sfx.lock(); }
    else if (row === 'COPY INVITE LINK' && ok) {
      const link = this.inviteLink();
      sfx.select();
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(() => this.say('Invite link copied — paste it to your friends!'), () => this.say('Send friends this link:  ' + link));
      else this.say('Send friends this link:  ' + link);
    }
    else if (row === 'START FIGHT' && ok) this.startGame();
    else if (row === 'LEAVE' && ok) this.leave();
  },

  drawScreen() {
    ctx.fillStyle = 'rgba(10,6,16,.62)'; ctx.fillRect(0, 0, W, H);
    bigText('ONLINE', 64, 62, '#7fe9ff', '#140f19');
    this.rowRects = [];
    if (this.view === 'connecting') bigText('CONNECTING…', 44, 330, '#fff', '#140f19');
    else if (this.view === 'p2pwait') {
      bigText(this.waitText || 'CONNECTING…', 44, 320, '#fff', '#140f19');
      smallText('ESC to cancel', W / 2, 390, 20, '#c9b8d6');
    } else if (this.view === 'code') {
      bigText('ENTER GAME CODE', 40, 200, '#fff', '#140f19');
      for (let i = 0; i < 4; i++) {
        const x = W / 2 - 190 + i * 100, ch = this.codeBuf[i];
        panel(x, 260, 80, 100, i === this.codeBuf.length ? '#7fe9ff' : 'rgba(255,255,255,.25)');
        if (ch) bigText(ch.toUpperCase(), 56, 312, '#ffd23c', '#140f19', 1, x + 40);
      }
      smallText('Type the 4 letters shown in your friend\'s lobby', W / 2, 410, 22, '#fff');
      smallText('ENTER join  ·  BACKSPACE delete  ·  ESC back', W / 2, 450, 20, '#c9b8d6');
      smallText('On a phone or tablet? Tap here to type the code.', W / 2, 520, 19, '#7fe9ff');
      this.rowRects.push([W / 2 - 360, 240, 720, 300]);
    } else if (this.view === 'unavailable') {
      panel(190, 150, W - 380, 400, '#7fe9ff');
      const lines = [
        'Online play is not available in this view.',
        '',
        'Over the internet:  open the game on claude.ai (signed in), share it',
        '      from the Share menu, and friends open it signed in.',
        '',
        'On the same Wi-Fi:  run  python lan_server.py  in the game folder,',
        '      then everyone opens the address it prints.',
      ];
      lines.forEach((l, i) => smallText(l, 230, 200 + i * 40, i === 0 ? 26 : 22, i === 0 ? '#ffd23c' : '#fff', 'left'));
      smallText('PRESS ENTER OR ESC TO GO BACK', W / 2, 600, 22, '#ffd23c');
    } else if (this.view === 'menu') {
      const items = this.menuItems();
      items.forEach((it, i) => {
        const y = 190 + i * 62, sel = i === this.sel;
        if (sel) { ctx.fillStyle = 'rgba(127,233,255,.16)'; ctx.fillRect(W / 2 - 360, y - 26, 720, 52); }
        bigText(it.label, sel ? 34 : 28, y, sel ? '#7fe9ff' : '#fff', '#140f19');
        this.rowRects.push([W / 2 - 360, y - 26, 720, 52]);
      });
      if (this.p2p) {
        smallText('INTERNET PLAY  ·  host a game, then send friends the 4-letter code or the invite link', W / 2, 600, 19, '#7fe9ff');
        smallText('Everyone needs internet. Up to 4 fighters, CPUs can fill empty spots.', W / 2, 630, 17, '#9d8fae');
        if (this.msgT > 0) smallText(this.msg, W / 2, 680, 22, '#ffd23c', 'center', Math.min(1, this.msgT));
        return;
      }
      if (items.length === 2) smallText('No open games right now — host one, or wait for a friend to host.', W / 2, 190 + 2 * 62, 20, '#c9b8d6');
      const here = this.viewers(this.room).length;
      smallText(`${here} ${here === 1 ? 'person has' : 'people have'} this game open right now${this.mock ? '  (local test room)' : this.lan ? '  on your network' : ''}`, W / 2, 600, 19, '#c9b8d6');
      if (this.lan) {
        if (this.room.connected && !this.room.connected()) smallText('Lost the local server — reconnecting…', W / 2, 630, 18, '#ff8a6a');
        else smallText(this.lanUrls.length ? `LOCAL NETWORK  ·  friends on your Wi-Fi open  ${this.lanUrls.join('   or   ')}` : 'LOCAL NETWORK', W / 2, 630, 18, '#7fe9ff');
      } else smallText('Friends need the game shared with them on claude.ai, opened while signed in.', W / 2, 630, 17, '#9d8fae');
    } else this.drawLobby();
    if (this.msgT > 0) smallText(this.msg, W / 2, 680, 22, '#ffd23c', 'center', Math.min(1, this.msgT));
  },

  drawLobby() {
    const host = this.role === 'host', hp = host ? null : this.hostPeer(), lobby = host ? null : hp && hp.presence.lobby;
    const max = host ? this.maxFighters() : lobby ? lobby.max : 4;
    const lmode = host ? this.settings.mode : lobby ? lobby.mode || 'ffa' : 'ffa', ltog = host ? this.settings.together : lobby ? lobby.together !== false : true;
    smallText(`ROOM  ${String(this.code).toUpperCase()}`, W / 2, 118, 30, '#ffd23c');
    // player slots
    let slots;
    if (host) slots = this.slots();
    else {
      const ps = this.viewers(), me = this.me();
      const order = lobby ? lobby.order : [];
      slots = order.map(peer => {
        const p = ps.find(x => x.peer === peer); if (!p) return null;
        const pr = p.presence || {};
        return { peer, me: peer === me, char: clamp(pr.char | 0, 0, ROSTER.length - 1), ready: pr.role === 'host' || !!pr.ready, host: pr.role === 'host' };
      }).filter(Boolean);
    }
    const cpuFill = host ? this.cpuFill() : lobby ? lobby.cpu : false;
    for (let i = 0; i < max; i++) {
      const x = 70, y = 160 + i * 116, s = slots[i], tcol = lmode !== 'ffa' ? TEAM_COL[teamOf(i, ltog)] : null;
      panel(x, y, 560, 104, s && s.me ? '#ffd23c' : tcol || 'rgba(255,255,255,.18)');
      if (tcol) smallText(`TEAM ${TEAM_NAMES[teamOf(i, ltog)]}`, x + 540, y + 22, 15, TEAM_COL2[teamOf(i, ltog)], 'right');
      if (s) {
        if (ROSTER[s.char]) drawPreview(ROSTER[s.char], false, x + 60, y + 96, 0.42, 1, game.t + i); else bigText('?', 70, y + 60, '#ff9ce6', '#140f19', 1, x + 60);
        smallText(`${i === 0 ? 'HOST' : 'PLAYER ' + (i + 1)}${s.me ? '  (YOU)' : ''}`, x + 130, y + 30, 22, s.me ? '#ffd23c' : '#fff', 'left');
        smallText(ROSTER[s.char] ? ROSTER[s.char].name : 'RANDOM', x + 130, y + 66, 28, ROSTER[s.char] ? ROSTER[s.char].color : '#ff9ce6', 'left');
        smallText(s.ready ? 'READY ✓' : 'NOT READY', x + 540, y + 52, 22, s.ready ? '#7dff8a' : '#ff9a94', 'right');
      } else smallText(cpuFill ? 'CPU will fill this spot' : 'Waiting for a player…', x + 280, y + 52, 20, '#9d8fae');
    }
    // rows
    const rows = this.lobbyRows();
    const st = host ? this.settings : lobby || this.settings;
    const stages = visibleStages();
    const val = row => row === 'FIGHTER' ? (ROSTER[this.myChar] ? ROSTER[this.myChar].name : 'RANDOM')
      : row === 'MODE' ? TEAM_MODES[st.mode || 'ffa'] : row === 'TEAMS' ? (st.together ? 'HOST + P2 TOGETHER' : 'HOST VS P2')
      : row === 'CRAZY RULES' ? (st.crazy ? 'ON' : 'OFF') : row === 'MAX FIGHTERS' ? String(st.max) : row === 'CPU FILL' ? (st.cpu ? 'ON' : 'OFF')
      : row === 'STAGE' ? (stages[st.stage] ? stages[st.stage].name : 'RANDOM') : row === 'CPU LEVEL' ? DIFF_NAMES[game.diff]
      : row === 'READY' ? (this.myReady ? 'YES ✓' : 'NO') : '';
    const step = rows.length > 8 ? 46 : rows.length > 7 ? 50 : 58;
    rows.forEach((row, i) => {
      const y = 175 + i * step, sel = i === this.sel, x = 680;
      if (sel) { ctx.fillStyle = 'rgba(127,233,255,.16)'; ctx.fillRect(x, y - 24, 530, 48); }
      smallText(row, x + 16, y, 24, sel ? '#7fe9ff' : '#fff', 'left');
      const v = val(row);
      if (v) smallText(row === 'READY' || row === 'START FIGHT' || row === 'LEAVE' ? v : `◀ ${v} ▶`, x + 515, y, 24, '#ffd23c', 'right');
      this.rowRects.push([x, y - 24, 530, 48]);
    });
    if (!host) {
      smallText(lobby ? `Host settings: ${lobby.mode && lobby.mode !== 'ffa' ? TEAM_MODES[lobby.mode] : `${lobby.max} fighters · CPU fill ${lobby.cpu ? 'on' : 'off'}`}${lobby.crazy ? ' · CRAZY RULES' : ''} · ${stages[lobby.stage] ? stages[lobby.stage].name : 'RANDOM STAGE'}` : 'Connecting to the host…', 945, 175 + rows.length * step + 10, 17, '#c9b8d6');
      smallText(this.myReady ? 'Waiting for the host to start the fight…' : 'Pick your fighter, then set READY.', 945, 175 + rows.length * step + 40, 19, '#ffd23c');
    } else if (this.p2p) {
      smallText(`Friends: ONLINE → JOIN WITH CODE → ${String(this.code).toUpperCase()}`, 945, 175 + rows.length * step + 10, 18, '#c9b8d6');
      smallText('or send them the invite link', 945, 175 + rows.length * step + 38, 17, '#9d8fae');
    } else {
      smallText(`Friends: open the game → ONLINE → JOIN ${String(this.code).toUpperCase()}`, 945, 175 + rows.length * step + 10, 18, '#c9b8d6');
    }
    smallText('↑ ↓ choose · ← → change · ENTER select · ESC leave', W / 2, 690, 18, '#ddd');
  },
};

// Host: record cosmetic moments (sounds, sparks, dust…) so guests can replay them.
function netHook(obj, name, enc) {
  const orig = obj[name];
  obj[name] = function (...a) {
    const r = orig.apply(this, a);
    if (net.role === 'host' && game.screen === 'fight') { try { net.log(enc(...a)); } catch (e) { /* ignore */ } }
    return r;
  };
}
for (const k of Object.keys(sfx)) netHook(sfx, k, a => ['s', k, typeof a === 'number' ? Math.round(a) : 0]);

const MENU = ['STORY MODE', 'ARCADE', 'TOURNAMENT', 'TIME ATTACK', '1 PLAYER VS CPU', '2 PLAYERS', 'CRAZY BATTLE', 'CRAZY 2 PLAYERS', 'ROYAL RUMBLE', 'SURVIVAL', 'HORDE', 'TRAINING', 'ONLINE', 'VS DIFFICULTY', 'CONTROLS'];
// Crazy Battle: a random rule every round
const CRAZY = [['giants', 'GIANTS', 'Everyone is HUGE!'], ['tiny', 'TINY TROUBLE', 'Everyone is tiny!'], ['moon', 'MOON JUMP', 'Super low gravity — jump sky high!'],
  ['heavy', 'HEAVY HITTERS', 'Every hit does triple damage!'], ['frenzy', 'SPECIAL FRENZY', 'Your special is always ready!'],
  ['turbo', 'TURBO', 'Everything is faster!'], ['vampire', 'VAMPIRE', 'Hitting your foe heals you!'],
  ['slowmo', 'SLOW MOTION', 'Everything moves in slow motion...'], ['ghost', 'GHOSTS', 'Fighters turn invisible until they attack!'],
  ['regen', 'REGENERATION', 'Everyone slowly heals — keep the pressure on!'], ['lowhp', 'ONE SHOT', 'Everyone starts with almost no health!'],
  ['mega', 'MEGA KNOCKBACK', 'Every hit sends fighters flying!'], ['swap', 'SWITCHEROO', 'Fighters swap places every few seconds!'],
  ['mismatch', 'GIANT VS TINY', 'One fighter is huge, the other is tiny!']];
const TA_DIFF = ['EASY', 'NORMAL', 'NORMAL', 'HARD', 'HARD'];
const fmtTime = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const SOLO_PICK = ['story', 'survival', 'arcade', 'tourney', 'timeatk', 'horde'];
const ARC_DIFF = ['EASY', 'EASY', 'NORMAL', 'NORMAL', 'HARD', 'HARD'], ARC_N = ARC_DIFF.length + 1;   // 6 fighters, then the boss
const TOUR_SIZES = [4, 8, 10, 12, 16], TOUR_NAMES = [null, 'FINAL', 'SEMIFINAL', 'QUARTERFINAL', 'ROUND OF 16'];
const MENU_I = Object.fromEntries(MENU.map((m, i) => [m, i]));
const DIFF_NAMES = Object.keys(DIFFS);
const CARD = { x0: 65, y: 100, h: 232, gap: 9 };
const selectCols = () => ROSTER.length > 10 ? Math.ceil(ROSTER.length / 2) : ROSTER.length;
// move a select cursor one row up (-1) or down (+1); stays put at the edge
const RAND_BTN = [1050, 22, 200, 48];
const randChar = (not = -1) => { let c; do { c = Math.floor(Math.random() * ROSTER.length); } while (c === not && ROSTER.length > 1); return c; };
// moves a cursor that may be on the RANDOM button; returns true when it moved
function moveCursor(s, i, l, r, u, d) {
  const n = ROSTER.length;
  if (s.rnd[i]) { if (l || r || d) { s.rnd[i] = false; s.c[i] = s.home[i]; return true; } return false; }
  if (u && s.c[i] < selectCols()) { s.rnd[i] = true; s.home[i] = s.c[i]; return true; }
  if (l) { s.c[i] = (s.c[i] + n - 1) % n; return true; }
  if (r) { s.c[i] = (s.c[i] + 1) % n; return true; }
  if (u || d) { const v = selectRow(s.c[i], u ? -1 : 1); if (v !== s.c[i]) { s.c[i] = v; return true; } }
  return false;
}
// a cursor on RANDOM shows fighters flicking by; locking it in picks one for real
function rollRandom(s, dt) { s.rndT = (s.rndT || 0) - dt; if (s.rndT <= 0) { s.rndT = 0.09; s.c.forEach((_, i) => { if (s.rnd[i] && !s.lock[i]) s.c[i] = randChar(); }); } }
function lockRandom(s, i) { if (s.rnd[i]) { s.c[i] = randChar(s.c.find((c, j) => j !== i && s.lock[j])); s.rnd[i] = false; } }
function drawRandBtn(s, t, cols) {
  const [x, y, w, h] = RAND_BTN, on = s.rnd.some((r, i) => r && !s.lock[i]);
  ctx.fillStyle = on ? 'rgba(255,156,230,.28)' : 'rgba(14,9,22,.85)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = on ? '#ff9ce6' : 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  smallText('?  RANDOM', x + w / 2, y + h / 2, 24, on ? '#ffd23c' : '#ff9ce6');
  s.rnd.forEach((r, i) => {
    if (!r || s.lock[i]) return;
    const off = s.rnd.slice(0, i).filter(Boolean).length * 6, p = 2 * Math.sin(t * 8);
    ctx.strokeStyle = cols[i]; ctx.lineWidth = 4; ctx.strokeRect(x - 4 - off - p, y - 4 - off - p, w + 8 + 2 * (off + p), h + 8 + 2 * (off + p));
  });
}
function selectRow(c, dir) { const v = c + dir * selectCols(); return v >= 0 && v < ROSTER.length ? v : c; }

const game = {
  screen: 'loading', menuSel: 0, diff: 1, twoP: false, t: 0, mode: 'vs', story: null, scene: null, roundsToWin: 2,
  callouts: [], superText: null, superSub: null,
  fighters: [], ctrl: [], stage: STAGES[0], stageSel: 0,
  get p1() { return this.fighters[0]; },
  get p2() { return this.fighters[1]; },
  rumble: { count: 3, p2: false, sel: null, row: 0, mode: 'ffa', together: true, crazy: false },
  teamMode: null, teamWins: [0, 0], champTeam: -1, tagQ: null,
  live() { return this.fighters.filter(f => !f.out); },
  sel: { c: [0, 1], lock: [false, false], roll: 0, rollT: 0, doneT: 0, rnd: [false, false], home: [0, 1] },
  cpu: null, round: 1, phase: 'intro', phaseT: 0, timer: 60, koWinner: null, koText: 'K.O.!',
  effects: [], parts: [], pops: [], projs: [], flakes: [], shakeAmt: 0, freeze: 0, flash: 0, slow: 0,
  paused: false, menuRects: [], showGuide: false, ctl: { row: 0, col: 0, wait: false, msg: '', msgT: 0 }, perfect: false, toast: null, superT: 0, superF: null, buffer: new Set(),

  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); },
  hitstop(t) { this.freeze = Math.max(this.freeze, t); },
  effect(type, pt, dmg = 0) { this.effects.push({ type, x: pt[0], y: pt[1], t: 0, big: dmg > 12, dur: type === 'burst' ? 0.3 : type === 'slash' ? 0.4 : type === 'breakout' ? 0.55 : 0.18 }); },
  dust(x, size) { this.effects.push({ type: 'dust', x, y: GROUND, t: 0, dur: 0.5, size }); },
  part(o) { this.parts.push({ t: 0, g: 1400, shape: 'line', r: 3, ...o }); },
  sparks(pt, n, color, dir) {
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * Math.PI * 1.3 + (dir > 0 ? 0 : Math.PI), sp = 250 + Math.random() * 450;
      this.part({ x: pt[0], y: pt[1], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150, life: 0.3 + Math.random() * 0.3, color });
    }
  },
  poof(pt) {
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, sp = 60 + Math.random() * 160;
      this.part({ x: pt[0] + (Math.random() - 0.5) * 30, y: pt[1] - 30 + (Math.random() - 0.5) * 80, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.5 + Math.random() * 0.3, color: i % 2 ? '#3b3348' : '#6c6380', shape: 'dot', r: 10 + Math.random() * 12, g: -80 });
    }
  },
  zap(f) {
    const s = f.skel;
    for (let i = 0; i < 2; i++) this.part({ x: s.hip[0] - f.f * 20, y: s.hip[1] - 60 + Math.random() * 90, vx: -f.f * (200 + Math.random() * 200), vy: (Math.random() - 0.5) * 200, life: 0.25, color: i ? '#7fe9ff' : '#fff59a', g: 0 });
  },
  shatter(pt) {
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, sp = 200 + Math.random() * 400;
      this.part({ x: pt[0], y: pt[1], vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200, life: 0.5, color: i % 2 ? '#e8fbff' : '#7fd8ef' });
    }
  },
  comboPop(f, n) { this.pops = this.pops.filter(p => p.f !== f); this.pops.push({ f, n, t: 0 }); },
  say(text) { this.toast = { text, t: 0 }; },
  superStart(f, text = null, sub = null) {
    this.superT = text ? 0.9 : 0.6; this.superF = f; this.superText = text; this.superSub = sub;
    this.flash = Math.max(this.flash, 0.25);
    if (!text) sfx.super();
  },
  callout(f, text) { this.callouts = this.callouts.filter(c => c.f !== f); this.callouts.push({ f, text, t: 0 }); },
  roar(boss, opp) {
    boss.enraged = true;
    boss.stats.spd *= 1.25; boss.stats.pow *= 1.1;
    this.shake(24); this.flash = Math.max(this.flash, 0.4);
    this.effects.push({ type: 'ring', x: boss.skel.hip[0], y: boss.skel.hip[1] - 40, t: 0, dur: 0.6 });
    for (let i = 0; i < 30; i++) {
      const a = Math.random() * Math.PI * 2, sp = 200 + Math.random() * 500;
      this.part({ x: boss.skel.hip[0], y: boss.skel.hip[1] - 60, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.7, color: i % 2 ? '#ff2a8a' : '#b44cff', shape: 'dot', r: 5, g: 0 });
    }
    if (!opp.downed && Math.abs(opp.x - boss.x) < 450) {
      Object.assign(opp, { state: 'hurt', stun: 0.5, vx: (Math.sign(opp.x - boss.x) || 1) * 750, frozen: 0 });
    }
    music.bpm = 176;
  },

  spawnProj(owner, kind, pt, dir = owner.f) {
    if (kind === 'fireball') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 640, r: 20, life: 2.2, t: 0, act: SP.fireball }); sfx.fireball(); }
    else if (kind === 'ice') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 500, r: 18, life: 2.6, t: 0, act: SP.ice }); sfx.ice(); }
    else if (kind === 'wave') this.projs.push({ kind, owner, x: pt[0], y: GROUND - 16, vx: dir * 560, r: owner.boss ? 32 : 26, life: owner.boss ? 1.1 : 0.85, t: 0, act: SP.wave });
    else if (kind === 'orb') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 470, r: 17, life: 3, t: 0, act: SP.orb }); sfx.orb(); }
    else if (kind === 'spike') this.projs.push({ kind, owner, x: pt[0], y: GROUND, vx: 0, r: 44, life: 1.05, delay: 0.65, t: 0, act: SP.spike });
    else if (kind === 'warn') this.projs.push({ kind, owner, x: pt[0], y: GROUND, vx: 0, r: 60, life: 0.6, t: 0 });
    else if (kind === 'venom') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 560, vy: -160, gy: 420, r: 15, life: 2, t: 0, act: SP.venom }); sfx.orb(); }
    else if (kind === 'chi') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 420, r: 40, life: 0.42, t: 0, act: SP.chi }); sfx.fireball(); this.shake(5); }
    else if (kind === 'boom') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 940, ax: -dir * 1300, r: 22, life: 2.4, t: 0, act: SP.boom }); sfx.whoosh(); }
    else if (kind === 'twister') { this.projs.push({ kind, owner, x: pt[0], y: GROUND, vx: dir * 290, r: 44, life: 1.9, t: 0, act: SP.twister }); sfx.whoosh(); sfx.rumble(); }
    else if (kind === 'thorn') this.projs.push({ kind, owner, x: pt[0], y: GROUND, vx: 0, r: 42, life: 0.95, delay: 0.45, t: 0, act: SP.thorn });
    else if (kind === 'breath') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 720, r: 24, life: 0.42, t: 0, act: SP.breath }); if (owner.lastSeg % 2 === 0) sfx.fireball(); }
    else if (kind === 'sonic') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 600, r: 36, life: 1.3, t: 0, act: SP.sonic }); if (dir > 0) { sfx.zap(); sfx.quake(); } }
    else if (kind === 'meteor') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: 0, vy: 1150, r: 30, life: 1.4, t: 0, act: SP.meteor }); sfx.whoosh(); }
    else if (kind === 'star') { this.projs.push({ kind, owner, x: pt[0], y: pt[1], vx: dir * 230, vy: 980, r: 18, life: 1.4, t: 0, act: SP.star }); sfx.ice(); }
  },

  updateProjs(dt) {
    for (const p of this.projs) {
      p.t += dt; p.life -= dt; p.x += p.vx * dt;
      if (p.vy) { p.y += p.vy * dt; p.vy += (p.gy || 0) * dt; }
      if (p.ax) {                                                   // boomerang: slows, turns, flies home
        const before = Math.sign(p.vx); p.vx += p.ax * dt;
        if (!p.back && Math.sign(p.vx) !== before) { p.back = true; p.hits = []; }
        if (p.back && Math.abs(p.x - p.owner.x) < 40) { p.dead = true; continue; }
        if (Math.random() < 0.5) this.part({ x: p.x, y: p.y, vx: 0, vy: 0, life: 0.2, color: '#c8ff8a', shape: 'dot', r: 3, g: 0 });
      }
      if (p.kind === 'twister' && p.cnt) for (const [d, n] of p.cnt) {          // carry caught fighters along
        if (n < 4 && !d.downed && Math.abs(d.x - p.x) < 130) d.x = clamp(d.x + (p.x - d.x) * Math.min(1, dt * 12), 60, W - 60);
      }
      if (p.kind === 'twister' && Math.random() < 0.7) this.part({ x: p.x + (Math.random() - 0.5) * 70, y: GROUND - Math.random() * 20, vx: (Math.random() - 0.5) * 80, vy: -80 - Math.random() * 120, life: 0.5, color: `rgba(${this.stage.dust},.7)`, shape: 'dot', r: 3 + Math.random() * 3, g: 0 });
      if (p.kind === 'meteor') {
        this.part({ x: p.x + (Math.random() - 0.5) * 20, y: p.y - 20, vx: (Math.random() - 0.5) * 60, vy: -120, life: 0.4, color: Math.random() < 0.5 ? '#fff59d' : '#ffab40', shape: 'dot', r: 5 + Math.random() * 6, g: 0 });
        if (p.y >= GROUND - 24) {                                  // impact: hits everyone close on the ground
          p.dead = true; this.shake(12); sfx.quake(); sfx.spike();
          this.effect('burst', [p.x, GROUND - 24], 20); this.dust(p.x, 1.4);
          for (const k of [-1, 1]) this.sparks([p.x, GROUND - 10], 12, '#ffd54f', k);
          for (const d of this.fighters) {
            if (d.out || !isFoe(p.owner, d) || d.downed || d.inv > 0 || d.hp <= 0) continue;
            if (Math.abs(d.x - p.x) < 115 && d.air < 100) d.takeHit(p.act, p.owner, [d.x, GROUND - 60], p.x);
          }
          continue;
        }
      }
      if ((p.kind === 'star' || p.kind === 'venom') && p.y >= GROUND - 8) {        // hits the floor
        p.dead = true; this.sparks([p.x, GROUND - 6], 8, p.kind === 'star' ? '#fff07a' : '#7dff6a', 1); this.sparks([p.x, GROUND - 6], 8, p.kind === 'star' ? '#fff07a' : '#7dff6a', -1);
        continue;
      }
      if (p.kind === 'venom' && Math.random() < 0.6) this.part({ x: p.x, y: p.y, vx: -p.vx * 0.1, vy: 30, life: 0.4, color: Math.random() < 0.5 ? '#7dff6a' : '#3fbf4a', shape: 'dot', r: 3, g: 300 });
      if (p.kind === 'star' && Math.random() < 0.8) this.part({ x: p.x, y: p.y, vx: -p.vx * 0.2, vy: -p.vy * 0.15, life: 0.35, color: Math.random() < 0.5 ? '#fff07a' : '#ff9be0', shape: 'dot', r: 3.5, g: 0 });
      if (p.kind === 'chi' && Math.random() < 0.8) this.part({ x: p.x + (Math.random() - 0.5) * 40, y: p.y + (Math.random() - 0.5) * 50, vx: p.vx * 0.3, vy: 0, life: 0.3, color: Math.random() < 0.5 ? '#ffe08a' : '#fff', shape: 'dot', r: 4, g: 0 });
      if (p.kind === 'fireball') this.part({ x: p.x, y: p.y + (Math.random() - 0.5) * 14, vx: -p.vx * 0.15, vy: -40, life: 0.35, color: Math.random() < 0.5 ? '#ffb02e' : '#ff5a1f', shape: 'dot', r: 6 + Math.random() * 6, g: -300 });
      if (p.kind === 'ice' && Math.random() < 0.6) this.part({ x: p.x, y: p.y + (Math.random() - 0.5) * 20, vx: -p.vx * 0.1, vy: (Math.random() - 0.5) * 60, life: 0.4, color: '#e8fbff', shape: 'dot', r: 2.5, g: 120 });
      if (p.kind === 'orb' && Math.random() < 0.7) this.part({ x: p.x, y: p.y + (Math.random() - 0.5) * 16, vx: -p.vx * 0.12, vy: (Math.random() - 0.5) * 40, life: 0.4, color: Math.random() < 0.5 ? '#b44cff' : '#ff3cd2', shape: 'dot', r: 4, g: 0 });
      if (p.kind === 'warn') continue;
      if (p.kind === 'spike' || p.kind === 'thorn') {
        if (p.t < p.delay) continue;
        const col = p.kind === 'thorn' ? '#8bc34a' : '#d68cff';
        if (!p.erupted) { p.erupted = true; sfx.spike(); this.shake(6); this.sparks([p.x, GROUND - 10], 10, col, 1); this.sparks([p.x, GROUND - 10], 10, col, -1); }
        if (p.t > p.delay + 0.35) continue;
      }
      if (p.kind === 'breath' && Math.random() < 0.7) this.part({ x: p.x, y: p.y + (Math.random() - 0.5) * 20, vx: p.vx * 0.2, vy: -60 - Math.random() * 60, life: 0.3, color: Math.random() < 0.5 ? '#ffb02e' : '#ff5a1f', shape: 'dot', r: 4 + Math.random() * 4, g: -200 });
      for (const d of this.fighters) {
        if (d === p.owner || d.out || !isFoe(p.owner, d) || p.dead || p.spent || d.downed || d.inv > 0) continue;
        if ((p.kind === 'wave' || p.kind === 'chi' || p.kind === 'boom' || p.kind === 'twister' || p.kind === 'sonic') && (p.hits || []).includes(d)) continue;
        if (p.kind === 'twister' && p.cd && p.cd.get(d) > p.t) continue;
        const s = d.skel, pt = [p.x, p.y];
        const hit = p.kind === 'spike' || p.kind === 'thorn' ? Math.abs(p.x - d.x) < p.r && d.air < 70
          : p.kind === 'twister' ? Math.abs(p.x - d.x) < p.r && d.air < 220
          : p.kind === 'wave'
          ? Math.abs(p.x - d.x) < p.r + 18 && d.air < 35
          : Math.hypot(pt[0] - s.head[0], pt[1] - s.head[1]) < p.r + L.head * d.sc || segDist(pt, s.hip, s.neck) < p.r + 8
            || segDist(pt, s.hip, s.fk) < p.r + 6 || segDist(pt, s.hip, s.bk) < p.r + 6;
        if (hit) {
          if (p.kind === 'twister') {                              // several small hits, then a launch
            const n = ((p.cnt = p.cnt || new Map()).get(d) || 0) + 1; p.cnt.set(d, n);
            (p.cd = p.cd || new Map()).set(d, p.t + 0.18);
            if (n >= 4) (p.hits = p.hits || []).push(d);
            d.takeHit(n >= 4 ? SP.twisterEnd : SP.twister, p.owner, [d.x, GROUND - 90 - d.air], p.x - Math.sign(p.vx) * 40);
            if (n < 4) d.vx = p.vx;
            continue;
          }
          if (p.kind === 'boom' || p.kind === 'sonic') { (p.hits = p.hits || []).push(d); d.takeHit(p.act, p.owner, pt, p.x - Math.sign(p.vx) * 40); continue; }
          if (p.kind === 'thorn') { p.spent = true; d.takeHit(p.act, p.owner, [d.x, GROUND - 50], p.x); d.vx = 0; continue; }
          if (p.kind === 'spike') p.spent = true;
          else if ((p.kind === 'wave' || p.kind === 'chi') && this.live().length > 2) (p.hits = p.hits || []).push(d);   // a shockwave rolls through crowds
          else p.dead = true;
          d.takeHit(p.act, p.owner, p.kind === 'spike' ? [d.x, GROUND - 60] : pt, p.x - Math.sign(p.vx) * 40);
        }
      }
    }
    // projectiles cancel each other out
    const flying = k => k === 'fireball' || k === 'ice' || k === 'orb' || k === 'venom' || k === 'star';
    for (const a of this.projs) for (const b of this.projs) {
      if (a === b || a.dead || b.dead || a.owner === b.owner || !flying(a.kind) || !flying(b.kind)) continue;
      if (Math.abs(a.x - b.x) < a.r + b.r && Math.abs(a.y - b.y) < 50) {
        a.dead = b.dead = true;
        const m = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        this.effect('burst', m, 20); this.sparks(m, 14, '#fff', 1); this.sparks(m, 14, '#fff', -1); sfx.block(); this.shake(6);
      }
    }
    this.projs = this.projs.filter(p => !p.dead && p.life > 0 && p.x > -60 && p.x < W + 60);
  },

  handleGlobalKeys() {
    if (this.screen === 'online' && net.view === 'code') return;   // M / N are letters while typing a game code
    if (pressed.has('KeyM')) { setMuted(!muted); this.say(muted ? 'SOUND OFF' : 'SOUND ON'); }
    if (pressed.has('KeyN')) { setMusic(!musicOn); this.say(musicOn ? 'MUSIC ON' : 'MUSIC OFF'); }
  },

  // ----- screens -----
  showVideo() {
    video.classList.remove('hidden'); video.classList.add('dim');
    video.loop = true;
    if (video.paused) video.play().catch(() => {});
    touchUI.classList.remove('on');
  },

  toTitle() {
    this.screen = 'title';
    this.paused = false; this.showGuide = false; music.duck(false);
    this.showVideo();
    music.tr = 0; music.play('title');
  },

  openSelect(twoP, mode = 'vs') {
    this.twoP = twoP; this.mode = mode; this.screen = 'select';
    Object.assign(this.sel, { lock: [false, false], roll: 0, doneT: 0, rnd: [false, false], home: [0, 1] });
    this.showVideo(); music.tr = 0; music.play('title');
  },

  openStage() { this.screen = 'stage'; this.stageSel = Math.min(this.stageSel, visibleStages().length); sfx.select(); },

  startMatch() {
    if (this.mode === 'story') return this.startStoryFight(this.story.chapter);
    this.stage = pickStage(this.stageSel);
    this.roundsToWin = 2;
    if (this.mode === 'rumble') return this.startRumble();
    const [c1, c2] = this.sel.c;
    if (this.mode === 'training') {
      this.setFighters([
        { char: ROSTER[c1], tag: 'YOU', ctrl: { type: 'kb', scheme: SCHEMES.solo } },
        { char: ROSTER[c2], tag: 'DUMMY', ctrl: { type: 'dummy', ai: new CPU('NORMAL') } },
      ]);
      this.train = { hp: 100, dmg: 0, hits: 0, t: 9, last: null, best: 0 };
      return this.beginFight();
    }
    this.setFighters([
      { char: ROSTER[c1], tag: this.twoP ? 'P1' : 'YOU', ctrl: { type: 'kb', scheme: this.twoP ? SCHEMES.p1 : SCHEMES.solo } },
      { char: ROSTER[c2], tag: this.twoP ? 'P2' : `CPU · ${DIFF_NAMES[this.diff]}`, ctrl: this.twoP ? { type: 'kb', scheme: SCHEMES.p2 } : { type: 'cpu', ai: new CPU(DIFF_NAMES[this.diff]) } },
    ]);
    this.beginFight();
  },

  // specs: [{ char, tag, ctrl, possessed? }] — builds the fighter list and their controllers
  setFighters(specs, teamMode = null) {
    const seen = {};
    this.teamMode = teamMode; this.rule = null; this.hill = null; this.crazy = null; this.gravMul = 1; this.crazyOn = false;
    this.fighters = specs.map((sp, i) => {
      const n = seen[sp.char.name] = (seen[sp.char.name] || 0) + 1;
      const f = new Fighter(sp.char, n === 2);
      f.slot = i; f.tag = sp.tag; f.charIdx = ROSTER.indexOf(sp.char);
      f.team = sp.team; f.out = false; f.elim = false; f.keepHp = null;
      if (n >= 3) { f.look.color = shade(sp.char.color, n === 3 ? 0.45 : -0.35); f.look.dark = shade(sp.char.dark, n === 3 ? 0.35 : -0.35); }
      if (sp.possessed) f.possess();
      return f;
    });
    this.ctrl = specs.map(sp => sp.ctrl);
    this.padPrev = {};
  },

  startRumble() {
    const R = this.rumble, r = R.sel, m = R.mode, tm = isTeamMode(m) ? m : null;
    const specs = r.c.map((c, i) => ({
      team: tm ? teamOf(i, R.together) : m === 'raid' ? 0 : undefined,
      char: ROSTER[c], tag: r.ctrl[i] === 'cpu' ? 'CPU' : r.ctrl[i] === 'kb1' ? 'P1' : r.ctrl[i] === 'kb2' ? 'P2' : `PAD ${+r.ctrl[i].slice(3) + 1}`,
      ctrl: r.ctrl[i] === 'cpu' ? { type: 'cpu', ai: new CPU(DIFF_NAMES[this.diff]) }
        : r.ctrl[i] === 'kb1' ? { type: 'kb', scheme: R.p2 ? SCHEMES.p1 : SCHEMES.solo }
        : r.ctrl[i] === 'kb2' ? { type: 'kb', scheme: SCHEMES.p2 } : { type: 'pad', index: +r.ctrl[i].slice(3) },
    }));
    if (m === 'raid') specs.push({ char: BOSS, tag: 'BOSS', team: 1, ctrl: { type: 'cpu', ai: new BossAI() } });
    this.setFighters(specs, tm || (m === 'raid' ? 'team' : null));
    this.rule = ['lives', 'koth', 'raid'].includes(m) ? m : null;
    this.crazyOn = !!R.crazy && m !== 'raid';
    // the boss takes less damage the more heroes there are
    if (m === 'raid') this.fighters[this.fighters.length - 1].raidArmor = [1, 1, 0.4, 0.26][specs.length - 1] || 0.26;
    this.roundsToWin = m === 'lives' || m === 'raid' ? 1 : 2;
    this.beginFight();
    if (m === 'raid') { music.track = null; music.play('boss'); }
  },

  beginFight() {
    this.round = 1;
    this.teamWins = [0, 0]; this.champTeam = -1; this.tagQ = null;
    if (this.teamMode === 'tag' || this.teamMode === 'wrestle') {
      // each team fights one at a time, in a random order; the first pair is random too
      this.tagQ = [0, 1].map(t => this.fighters.filter(f => f.team === t).map(f => f.slot).sort(() => Math.random() - 0.5));
      this.fighters.forEach(f => { f.out = true; f.elim = false; f.wins = 0; });
      this.tagQ.forEach(q => { if (q.length) this.fighters[q[0]].out = false; });
    }
    this.enterFightScreen();
    this.startRound();
  },

  enterFightScreen() {
    this.screen = 'fight';
    video.pause(); video.classList.add('hidden');
    touchUI.classList.toggle('on', isTouch && !this.twoP);
    this.showGuide = false; this.paused = false;
    const fx = this.stage.fx, FX_N = { snow: 80, petals: 34, embers: 50, bubbles: 40, sand: 70, rain: 120, leaves: 26, fireflies: 28, stars: 40, feathers: 22 };
    this.flakes = fx ? Array.from({ length: FX_N[fx] || 40 }, () => ({ x: Math.random() * W, y: Math.random() * H, ph: Math.random() * 6,
      r: fx === 'petals' || fx === 'leaves' || fx === 'feathers' ? 4 + Math.random() * 3 : fx === 'bubbles' ? 2 + Math.random() * 5 : fx === 'fireflies' ? 2 + Math.random() * 2 : 1 + Math.random() * 2.5,
      vx: fx === 'sand' ? 260 + Math.random() * 240 : fx === 'rain' ? -120 : 0,
      v: fx === 'rain' ? 900 + Math.random() * 300 : fx === 'sand' ? (Math.random() - 0.5) * 40
        : fx === 'fireflies' ? (Math.random() - 0.5) * 30 : fx === 'stars' ? -(4 + Math.random() * 10) : fx === 'feathers' ? 25 + Math.random() * 30
        : (fx === 'embers' || fx === 'bubbles' ? -1 : 1) * (fx === 'petals' || fx === 'leaves' ? 40 + Math.random() * 40 : 30 + Math.random() * 60) })) : [];
    music.tr = this.stage.tr; music.bpm = this.stage.bpm;
    music.track = null; music.play(this.stage.track || 'fight');
  },

  // online guest: no simulation here, just the host's snapshots plus local effects
  updateNetClient(dt) {
    this.tickEffects(dt);
    net.sendInput();
    net.applySnapshot(dt);
  },

  // ----- royal rumble (local) -----
  openRumble() {
    this.screen = 'rsetup'; this.mode = 'rumble'; this.twoP = false; this.rumble.row = 0;
    this.showVideo(); music.tr = 0; music.play('title');
  },

  rumbleHumans() {
    const r = this.rumble, list = ['kb1'];
    if (r.p2) list.push('kb2');
    for (let i = 0; i < padCount && list.length < 4; i++) list.push('pad' + i);
    return list;
  },

  openRumbleSelect() {
    const m = this.rumble.mode, humans = this.rumbleHumans();
    const n = m === 'raid' ? 3 : isTeamMode(m) ? 4 : Math.max(this.rumble.count, humans.length);
    const ctrl = humans.slice(0, n); while (ctrl.length < n) ctrl.push('cpu');
    const prev = this.rumble.sel;
    this.rumble.sel = { c: ctrl.map((_, i) => prev && prev.c[i] !== undefined ? prev.c[i] : i % ROSTER.length), lock: ctrl.map(() => false), ctrl, doneT: 0, roll: 0, rollT: 0,
      rnd: ctrl.map(() => false), home: ctrl.map(() => 0) };
    this.screen = 'rselect'; this.mode = 'rumble';
  },

  updateRumbleSetup() {
    const r = this.rumble, rows = 8, has = k => pressed.has(k);
    const up = has('ArrowUp') || has('KeyW') || anyPadPressed('up'), dn = has('ArrowDown') || has('KeyS') || anyPadPressed('down');
    const lf = has('ArrowLeft') || has('KeyA') || anyPadPressed('left'), rt = has('ArrowRight') || has('KeyD') || anyPadPressed('right');
    const ok = CONFIRM_KEYS.some(has) || anyPadPressed('punch');
    if (up) { r.row = (r.row + rows - 1) % rows; sfx.blip(); }
    if (dn) { r.row = (r.row + 1) % rows; sfx.blip(); }
    if (lf || rt || ok) this.rumbleRow(r.row, rt ? 1 : lf ? -1 : 0, ok);
    if (has('Escape') || has('KeyX') || anyPadPressed('special')) this.toTitle();
  },

  rumbleRow(row, d, ok) {
    const r = this.rumble, team = isTeamMode(r.mode);
    if (row === 0) { r.mode = MODE_KEYS[(MODE_KEYS.indexOf(r.mode) + (d || 1) + MODE_KEYS.length) % MODE_KEYS.length]; sfx.blip(); }
    else if (row === 1 && !team && r.mode !== 'raid') { r.count = r.count === 3 ? 4 : 3; sfx.blip(); }
    else if (row === 2 && team) { r.together = !r.together; sfx.blip(); }
    else if (row === 3) { r.p2 = !r.p2; sfx.blip(); }
    else if (row === 5) { this.diff = (this.diff + (d || 1) + 3) % 3; sfx.blip(); }
    else if (row === 6 && r.mode !== 'raid') { r.crazy = !r.crazy; sfx.blip(); }
    else if (row === 7 && ok) { sfx.select(); this.openRumbleSelect(); }
  },

  updateRumbleSelect(dt) {
    const s = this.rumble.sel, n = ROSTER.length, has = k => pressed.has(k), solo = !this.rumble.p2;
    const ctl = {
      kb1: { u: has('KeyW') || (solo && has('ArrowUp')), d: has('KeyS') || (solo && has('ArrowDown')), l: has('KeyA') || (solo && has('ArrowLeft')), r: has('KeyD') || (solo && has('ArrowRight')), ok: has('KeyZ') || has('Space') || (solo && (has('Enter') || has('KeyJ'))), back: has('KeyX') || has('Escape') },
      kb2: { u: has('ArrowUp'), d: has('ArrowDown'), l: has('ArrowLeft'), r: has('ArrowRight'), ok: has('KeyJ') || has('Enter'), back: has('KeyK') },
    };
    for (let i = 0; i < 4; i++) ctl['pad' + i] = { l: has(`G${i}_left`), r: has(`G${i}_right`), u: has(`G${i}_up`), d: has(`G${i}_down`), ok: has(`G${i}_punch`), back: has(`G${i}_special`) };
    let anyBackUnlocked = false;
    rollRandom(s, dt);
    s.ctrl.forEach((c, i) => {
      if (c === 'cpu') return;
      const k = ctl[c];
      if (!s.lock[i]) {
        if (moveCursor(s, i, k.l, k.r, k.u, k.d)) sfx.blip();
        if (k.ok) { lockRandom(s, i); s.lock[i] = true; sfx.lock(); }
        else if (k.back && c === 'kb1') anyBackUnlocked = true;
      } else if (k.back) { s.lock[i] = false; s.doneT = 0; s.ctrl.forEach((cc, j) => { if (cc === 'cpu') s.lock[j] = false; }); sfx.blip(); }
    });
    if (anyBackUnlocked) return this.openRumble();
    const humansDone = s.ctrl.every((c, i) => c === 'cpu' || s.lock[i]);
    const cpus = s.ctrl.map((c, i) => c === 'cpu' ? i : -1).filter(i => i >= 0);
    if (humansDone && cpus.some(i => !s.lock[i])) {
      if (s.roll <= 0 && s.rollT <= 0) s.roll = 0.8;
      s.roll -= dt; s.rollT -= dt;
      if (s.rollT <= 0) { s.rollT = 0.07; cpus.forEach(i => { if (!s.lock[i]) s.c[i] = Math.floor(Math.random() * n); }); sfx.blip(); }
      if (s.roll <= 0) {
        cpus.forEach(i => {
          const free = ROSTER.map((_, j) => j).filter(j => !s.c.some((c, k) => k !== i && (s.lock[k]) && c === j));
          s.c[i] = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * n);
          s.lock[i] = true;
        });
        sfx.lock(); s.rollT = 0;
      }
    }
    if (s.lock.every(Boolean)) { s.doneT += dt; if (s.doneT > 0.8) this.openStage(); }
  },

  drawRumbleSetup() {
    ctx.fillStyle = 'rgba(10,6,16,.6)'; ctx.fillRect(0, 0, W, H);
    const r = this.rumble, humans = this.rumbleHumans(), team = isTeamMode(r.mode), raid = r.mode === 'raid';
    bigText(RUMBLE_TITLE[r.mode], 70, 76, '#ff3c32', '#ffe65a');
    smallText(r.mode === 'tag' ? 'Two teams of 2. One fighter per team at a time — lose and your partner tags in. The winner stays on!'
      : r.mode === 'wrestle' ? 'Like wrestling! Your partner waits in your corner and heals. Hurt? Run to your corner and hold DOWN to tag them in!'
      : r.mode === 'lives' ? 'Everyone has 3 lives. Get knocked out and you come back — lose all 3 and you are out. Last one standing wins!'
      : r.mode === 'koth' ? 'Stand ALONE in the glowing zone to score. Knock-outs only send you back for a moment. First to 15 points wins the round!'
      : raid ? 'Up to 3 heroes team up against the VOID KING! Crouch beside a fallen hero to revive them. Beat him before time runs out!'
      : r.mode === 'team' ? 'Two teams of 2, all on stage. No friendly fire — crouch beside a fallen partner to revive them. First team to 2 rounds!'
      : 'Everyone for themselves — the last fighter standing wins the round. First to 2 rounds wins!', W / 2, 132, 19, '#fff');
    const n = raid ? 3 : team ? 4 : Math.max(r.count, humans.length);
    const rows = [
      ['MODE', `◀ ${TEAM_MODES[r.mode]} ▶`],
      ['FIGHTERS', raid ? '3 HEROES  VS  THE VOID KING' : team ? '4  (2 per team)' : `◀ ${n} ▶`],
      ['TEAMS', team ? `◀ ${r.together ? 'P1 + P2 TOGETHER' : 'P1 VS P2'} ▶` : '—'],
      ['PLAYER 2 ON KEYBOARD', `◀ ${r.p2 ? 'ON' : 'OFF'} ▶`],
      ['GAMEPADS', padCount ? `${padCount} connected — each one joins as a player` : 'none found (press a button on one to wake it)'],
      ['CPU LEVEL', `◀ ${DIFF_NAMES[this.diff]} ▶`],
      ['CRAZY RULES', raid ? '—' : `◀ ${r.crazy ? 'ON — a random crazy rule every round!' : 'OFF'} ▶`],
      ['START', ''],
    ];
    this.rowRects = [];
    rows.forEach(([k, v], i) => {
      const y = 184 + i * 48, sel = i === r.row, dim = (i === 2 && !team) || (i === 1 && (team || raid)) || (i === 6 && raid);
      if (sel) { ctx.fillStyle = 'rgba(255,210,60,.16)'; ctx.fillRect(220, y - 22, 840, 44); }
      if (i === 7) bigText('START  ▶', sel ? 40 : 34, y, sel ? '#ffd23c' : '#fff', '#140f19');
      else { smallText(k, 250, y, 24, dim ? '#777' : sel ? '#ffd23c' : '#fff', 'left'); smallText(v, 1030, y, i === 4 ? 18 : 24, i === 4 || dim ? '#c9b8d6' : '#ffd23c', 'right'); }
      this.rowRects.push([220, y - 22, 840, 44]);
    });
    const who = Array.from({ length: n }, (_, i) => humans[i] ? { kb1: r.p2 ? 'P1 (A D W S · Z X C V)' : 'P1 (keyboard)', kb2: 'P2 (← → ↑ ↓ · J K L ;)' }[humans[i]] || `GAMEPAD ${+humans[i].slice(3) + 1}` : 'CPU');
    if (team) {
      for (const t of [0, 1]) {
        const mem = who.map((w, i) => [w, i]).filter(([, i]) => teamOf(i, r.together) === t).map(([w]) => w.replace(/ \(.*\)/, ''));
        smallText(`TEAM ${TEAM_NAMES[t]}:  ${mem.join('  +  ')}`, t === 0 ? W / 2 - 30 : W / 2 + 30, 586, 20, TEAM_COL2[t], t === 0 ? 'right' : 'left');
      }
      smallText('VS', W / 2, 586, 18, '#fff');
    } else if (raid) smallText(`HEROES:  ${who.map(w => w.replace(/ \(.*\)/, '')).join('  +  ')}     VS     THE VOID KING`, W / 2, 586, 20, '#ff9ce6');
    else smallText(who.map((w, i) => `${i + 1}: ${w}`).join('     '), W / 2, 586, 18, '#c9b8d6');
    smallText('↑ ↓ choose · ← → change · ENTER select · ESC back', W / 2, 680, 18, '#ddd');
  },

  drawRumbleSelect() {
    const s = this.rumble.sel, n = s.c.length, tm = isTeamMode(this.rumble.mode);
    const COLS = tm ? s.c.map((_, i) => { const t = teamOf(i, this.rumble.together), k = s.c.slice(0, i).filter((__, j) => teamOf(j, this.rumble.together) === t).length; return k ? TEAM_COL2[t] : TEAM_COL[t]; })
      : ['#2d78f0', '#e63737', '#3ccf5a', '#f5c518'];
    ctx.fillStyle = 'rgba(10,6,16,.55)'; ctx.fillRect(0, 0, W, H);
    bigText(`${RUMBLE_TITLE[this.rumble.mode]} — CHOOSE ${this.rumble.mode === 'raid' ? 'HEROES' : 'FIGHTERS'}`, 38, 48, '#ffd23c', '#140f19');
    ROSTER.forEach((c, i) => {
      const [x, y, w, h] = this.cardRect(i);
      ctx.fillStyle = 'rgba(14,9,22,.85)'; ctx.fillRect(x, y, w, h);
      const nb = h < 150 ? 24 : 34;
      drawPreview(c, false, x + w / 2, y + h - nb - 8, Math.min(0.78, w / 150, (h - nb) / 250), 1, this.t + i * 0.5);
      ctx.fillStyle = 'rgba(14,9,22,.8)'; ctx.fillRect(x, y + h - nb, w, nb);
      smallText(c.name, x + w / 2, y + h - nb / 2, h < 150 ? 15 : w < 130 ? 18 : 22, '#fff');
    });
    const label = c => c === 'cpu' ? 'CPU' : c === 'kb1' ? 'P1' : c === 'kb2' ? 'P2' : 'PAD' + (+c.slice(3) + 1);
    drawRandBtn(s, this.t, COLS);
    s.c.forEach((ci, i) => {
      if (s.rnd[i] && !s.lock[i]) return;
      const [x, y, w, h] = this.cardRect(ci), off = s.c.slice(0, i).filter(c => c === ci).length * 7;
      ctx.strokeStyle = COLS[i]; ctx.lineWidth = s.lock[i] ? 6 : 3;
      ctx.strokeRect(x - 4 - off, y - 4 - off, w + 8 + off * 2, h + 8 + off * 2);
      const tw = Math.min(60, w / 2 - 6), tx = x + 4 + (i % 2) * (w - tw - 8), ty = y + 4 + (i > 1 ? 28 : 0);
      ctx.fillStyle = COLS[i]; ctx.fillRect(tx, ty, tw, 24);
      smallText(label(s.ctrl[i]) + (s.lock[i] ? '✓' : ''), tx + tw / 2, ty + 12, 14, '#fff');
    });
    const gap = 14, pw = (W - 130 - gap * (n - 1)) / n;
    s.c.forEach((ci, i) => {
      const x = 65 + i * (pw + gap), y = 352, c = ROSTER[ci], dupe = s.c.slice(0, i).includes(ci);
      panel(x, y, pw, 300, COLS[i]);
      const rolling = s.ctrl[i] === 'cpu' && !s.lock[i];
      drawPreview(c, dupe, x + pw / 2, y + 200, 0.75, 1, this.t + i, s.lock[i] ? 'victory' : 'stance', { alpha: rolling ? 0.5 : 1 });
      smallText(label(s.ctrl[i]) + (tm ? `  ·  TEAM ${TEAM_NAMES[teamOf(i, this.rumble.together)]}` : ''), x + 14, y + 22, 18, COLS[i], 'left');
      smallText(c.name, x + pw / 2, y + 232, 28, dupe ? c.alt[0] : c.color);
      smallText(c.spName, x + pw / 2, y + 262, 15, '#ffd23c');
      if (s.lock[i]) smallText('READY!', x + pw - 12, y + 22, 18, '#7dff8a', 'right');
    });
    smallText(this.rumble.p2 ? 'P1: A D W S · Z pick · X back     P2: arrows · J pick · K back     Pads: d-pad · X/A pick · B back'
      : 'A D W S choose · Z / ENTER pick · X / ESC back · UP from the top row = RANDOM     Gamepads: d-pad · X/A pick · B back', W / 2, 690, 17, '#ddd');
  },

  // ----- story mode -----
  startStory(charIdx) {
    const opps = pickStoryOpponents(charIdx);
    this.story = { char: charIdx, chapter: 0, opps, continues: 0 };
    this.mode = 'story'; this.twoP = false;
    const me = ROSTER[charIdx];
    this.playScene({
      bg: STAGES[0], left: me, right: null, progress: true,
      lines: [
        { sp: 'n', text: 'The warriors of the Showdown trained together beneath the canyon sunset, testing their strength in friendly fights.' },
        { sp: 'n', text: 'Then the sky split open. From the Rift stepped the VOID KING — a tyrant who feeds on fighting spirit.', bg: VOID_STAGE },
        { sp: 'b', text: 'Your spirits burn so brightly... They will make a fine feast. KNEEL!', bg: VOID_STAGE, right: BOSS },
        { sp: 'n', text: 'One by one your friends fell under his spell, their eyes glowing violet. Only you broke free.' },
        { sp: 'p', text: `I'll free every one of you... and then I'm coming for you, Void King!` },
      ],
      onDone: () => this.chapterScene(0),
    });
  },

  chapterScene(i) {
    const st = this.story, me = ROSTER[st.char];
    st.chapter = i;
    if (i >= STORY.chapters.length) {
      return this.playScene({
        bg: VOID_STAGE, left: me, right: BOSS, progress: true,
        lines: [
          { sp: 'n', text: 'FINAL CHAPTER — THE VOID RIFT', card: true },
          { sp: 'b', text: 'So... the last free spirit climbs my Rift. I will savor this.' },
          { sp: 'p', text: 'My friends are free. Now it\'s just you and me!' },
          { sp: 'b', text: 'Then come, little stickman. Witness the VOID!' },
        ],
        onDone: () => this.startStoryFight(i),
      });
    }
    const ch = STORY.chapters[i], opp = ROSTER[st.opps[i]];
    this.playScene({
      bg: stageByName(ch.stage), left: me, right: opp, rightPossessed: true, progress: true,
      lines: [
        { sp: 'n', text: `CHAPTER ${i + 1} — ${ch.title}`, card: true },
        { sp: 'o', text: STORY.possessed[opp.name] },
        { sp: 'p', text: STORY.replies[i] },
      ],
      onDone: () => this.startStoryFight(i),
    });
  },

  startStoryFight(i) {
    const st = this.story;
    this.mode = 'story'; this.twoP = false; this.roundsToWin = 1;
    const me = { char: ROSTER[st.char], tag: 'YOU', ctrl: { type: 'kb', scheme: SCHEMES.solo } };
    if (i >= STORY.chapters.length) {
      this.setFighters([me, { char: BOSS, tag: 'BOSS', ctrl: { type: 'cpu', ai: new BossAI() } }]);
      this.stage = VOID_STAGE;
    } else {
      const ch = STORY.chapters[i];
      this.setFighters([me, { char: ROSTER[st.opps[i]], tag: 'POSSESSED', possessed: true, ctrl: { type: 'cpu', ai: new CPU(ch.diff) } }]);
      this.stage = stageByName(ch.stage);
    }
    this.beginFight();
  },

  storyWon() {
    const st = this.story, me = ROSTER[st.char], i = st.chapter;
    if (i >= STORY.chapters.length) {
      if (!save.cleared.includes(me.name)) save.cleared.push(me.name);
      writeSave(save);
      return this.playScene({
        bg: VOID_STAGE, left: me, right: BOSS,
        lines: [
          { sp: 'b', text: 'Impossible... a single spirit... so... bright...' },
          { sp: 'n', text: 'The Void King shattered into a thousand stars, and the Rift sealed shut forever.', bg: STAGES[0], right: null, lineup: true },
          { sp: 'n', text: 'Under a clear sunset sky, all the friends stood together once more.', bg: STAGES[0], right: null, lineup: true },
          { sp: 'p', text: 'Same time tomorrow? Friendly showdowns only this time!', bg: STAGES[0], right: null, lineup: true },
          { sp: 'n', text: `THE END — ${me.name} is the hero of the Showdown!   Unlocked: the VOID RIFT stage in versus mode.`, bg: STAGES[0], right: null, lineup: true, card: true },
        ],
        onDone: () => this.toTitle(),
      });
    }
    const opp = ROSTER[st.opps[i]];
    this.playScene({
      bg: stageByName(STORY.chapters[i].stage), left: me, right: opp, progress: true, justCleared: true,
      lines: [{ sp: 'o', text: STORY.freed[i] }],
      onDone: () => this.chapterScene(i + 1),
    });
  },

  playScene(scene) {
    this.scene = { ...scene, i: 0, t: 0 };
    this.screen = 'story';
    video.pause(); video.classList.add('hidden');
    touchUI.classList.remove('on');
    music.tr = 0; music.bpm = null; music.play(scene.bg === VOID_STAGE ? 'boss' : 'title');
  },

  sceneLine() { return this.scene.lines[this.scene.i]; },

  advanceScene() {
    const sc = this.scene, line = this.sceneLine();
    if (sc.t * 45 < line.text.length) { sc.t = 999; return; }       // finish the typewriter first
    sc.i++; sc.t = 0; sfx.blip();
    if (sc.i >= sc.lines.length) sc.onDone();
  },

  updateScene(dt) {
    const sc = this.scene, line = this.sceneLine();
    const before = Math.floor(sc.t * 45);
    sc.t += dt;
    if (Math.floor(sc.t * 45) > before && before < line.text.length && before % 3 === 0) sfx.type();
    if (CONFIRM_KEYS.some(k => pressed.has(k)) || pressed.has('T_punch')) this.advanceScene();
    else if (pressed.has('Escape')) { sfx.blip(); sc.onDone(); }
  },

  startRound() {
    if (this.teamMode) return this.startTeamRound();
    const n = this.fighters.length, xs = { 2: [380, 900], 3: [260, 640, 1020], 4: [190, 480, 800, 1090] }[n];
    // rumble: random spots in round 1, then everyone shifts one spot so nobody is stuck in the middle
    if (n > 2) {
      if (this.round <= 1 || !this.spawnOrder || this.spawnOrder.length !== n) this.spawnOrder = [...Array(n).keys()].map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(p => p[1]);
      else this.spawnOrder.unshift(this.spawnOrder.pop());
    }
    const spot = i => xs[n > 2 ? this.spawnOrder[i] : i];
    this.fighters.forEach((f, i) => f.reset(spot(i), spot(i) < W / 2 ? 1 : -1));
    this.roundCommon();
  },

  // team modes: each team on its own side (swapping sides every round in Team Battle)
  startTeamRound() {
    if (this.teamMode === 'wrestle') {
      // every round starts fresh: the team members take turns starting, the partner waits in the corner
      for (const t of [0, 1]) {
        const q = this.tagQ[t] || [];
        q.forEach((slot, k) => {
          const f = this.fighters[slot], starts = k === (this.round - 1) % q.length;
          Object.assign(f, { out: !starts, elim: false, leaving: false, tagT: 0, wantTag: false, callT: -9 });
          f.reset(starts ? (t === 0 ? 380 : 900) : CORNER_X[t], t === 0 ? 1 : -1);
        });
      }
      this.roundCommon();
      this.timer = 99;
      return;
    }
    const L = this.live();
    if (this.teamMode === 'tag') {
      for (const f of L) {
        const keep = f.keepHp, meter = f.meter;
        f.reset(f.team === 0 ? 380 : 900, f.team === 0 ? 1 : -1);
        if (keep != null) { f.hp = f.trail = Math.min(100, keep + 20); f.meter = meter; f.keepHp = null; }   // the winner stays on, catching a breath
      }
    } else {
      const leftTeam = (this.round - 1) % 2;
      for (const t of [0, 1]) {
        const mine = L.filter(f => f.team === t).sort(() => Math.random() - 0.5), left = t === leftTeam;
        const three = mine.length > 2;
        mine.forEach((f, k) => { const x = left ? (three ? [150, 340, 530] : [190, 470])[k] : (three ? [1130, 940, 750] : [1090, 810])[k]; f.reset(x, left ? 1 : -1); });
      }
    }
    this.roundCommon();
  },

  roundCommon() {
    this.phase = 'intro'; this.phaseT = 0; this.timer = this.live().length > 2 ? 90 : 60;
    this.effects = []; this.parts = []; this.pops = []; this.projs = [];
    this.slow = 0; this.paused = false; this.perfect = false; this.superT = 0; this.freeze = 0; this.buffer.clear();
    this.callouts = [];
    if (this.p2.boss) { this.timer = 99; this.p2.x = 960; music.bpm = this.stage.bpm; }
    if (this.rule) {
      this.timer = this.rule === 'lives' ? 120 : 99;
      for (const f of this.fighters) { f.lives = 3; f.pts = 0; f.respawnT = 0; }
      if (this.rule === 'koth') this.hill = { x: W / 2, w: 230, moveT: 12, owner: null, contested: false };
    }
    if (this.mode === 'crazy' || this.crazyOn) {   // Crazy Battle: a new random rule every round
      const pool = CRAZY.filter(c => c[0] !== this.lastCrazy);
      this.crazy = this.lastCrazy = pool[Math.floor(Math.random() * pool.length)][0];
      const big = Math.floor(Math.random() * this.fighters.length);
      this.swapT = 5;
      for (const [i, f] of this.fighters.entries()) {
        const k = this.crazy === 'giants' ? 1.4 : this.crazy === 'tiny' ? 0.68 : this.crazy === 'mismatch' ? (i === big ? 1.5 : 0.66) : 1;
        f.sc = f.look.sc = f.char.sc * k; f.raidArmor = this.crazy === 'heavy' ? 3 : 1;
        if (this.crazy === 'lowhp') f.hp = f.trail = 25;
        f.skel = skeleton(f.pose, f.x, f.air, f.f, f.sc);
      }
      this.gravMul = this.crazy === 'moon' ? 0.42 : 1;
    }
    music.duck(false);
    sfx.bell();
  },

  onKO(loser, winner) {
    if (this.phase !== 'fight') return;
    if (this.mode === 'training') { loser.hp = loser.trail = 100; return; }   // nobody gets knocked out in training
    if (this.mode === 'horde') {
      if (loser !== this.p1) {                    // a shadow goes down: count it, heal a little, maybe a new wave
        if (loser.dieT > 0) return;
        const h = this.horde; h.kills++; loser.dieT = 1.2;
        this.callout(loser, `+1`); sfx.ko(); this.shake(6);
        const me = this.p1; me.hp = Math.min(100, me.hp + 8); me.trail = Math.max(me.trail, me.hp);
        const w = 1 + Math.floor(h.kills / 6);
        if (w > h.wave) { h.wave = w; this.toast = { text: `WAVE ${w}!`, t: 0 }; sfx.bell(); }
        return;
      }
      this.phase = 'ko'; this.phaseT = 0; this.koWinner = winner; this.koText = 'K.O.!'; this.slow = 1.1; this.perfect = false;
      music.duck(true); sfx.ko();
      return;
    }
    if (this.rule === 'koth') {                  // nobody is out for good: back on your feet in 2 seconds
      loser.respawnT = 2; this.callout(loser, 'K.O.'); sfx.ko(); this.slow = 0.4; this.shake(8);
      return;
    }
    if (this.rule === 'lives') {
      loser.lives = Math.max(0, (loser.lives || 1) - 1);
      if (loser.lives > 0) {
        loser.respawnT = 1.8; this.callout(loser, `${loser.lives} ${loser.lives === 1 ? 'LIFE' : 'LIVES'} LEFT`);
        sfx.ko(); this.slow = 0.4; this.shake(8);
        return;
      }
      const left = this.live().filter(f => f.hp > 0 || f.respawnT > 0);
      if (left.length > 1) { this.callout(loser, 'ELIMINATED'); sfx.ko(); this.slow = 0.5; this.shake(10); return; }
      winner = left[0] || winner;
    }
    const alive = this.live().filter(f => f.hp > 0 || f.respawnT > 0);
    if (this.teamMode === 'wrestle') {
      const mate = this.cornerMate(loser);
      if (mate) {                                 // knocked out: the partner in the corner rushes in
        loser.leaving = true;
        this.callout(loser, 'OUT');
        sfx.ko(); this.slow = 0.5; this.shake(10);
        this.tagIn(loser, mate, true);
        return;
      }
      winner = alive.find(f => isFoe(loser, f)) || winner;
    } else if (this.teamMode === 'team') {
      const teams = new Set(alive.map(f => f.team));
      if (teams.size > 1) {                       // a partner is still up: crouch beside them to revive
        this.callout(loser, loser.revived ? 'OUT' : 'DOWN');
        sfx.ko(); this.slow = 0.5; this.shake(10);
        return;
      }
      winner = alive[0] || winner;
    } else if (alive.length > 1) {                // rumble: knocked out, but the round goes on
      this.callout(loser, 'ELIMINATED');
      sfx.ko(); this.slow = 0.5; this.shake(10);
      return;
    }
    winner = alive[0] || winner;
    this.phase = 'ko'; this.phaseT = 0; this.koWinner = winner; this.koText = 'K.O.!'; this.slow = loser.boss ? 2 : 1.1;
    this.perfect = winner.hp >= 100;
    music.duck(true);
    sfx.ko();
    if (this.perfect) setTimeout(sfx.perfect, 900);
  },

  endRound() {
    if (this.mode === 'survival') return this.endSurvival();
    if (this.mode === 'timeatk') return this.endTimeAttack();
    if (this.mode === 'horde') return this.endHorde();
    if (this.teamMode === 'tag') return this.endBout();
    if (this.teamMode === 'team' || this.teamMode === 'wrestle') {
      if (this.koWinner) { this.teamWins[this.koWinner.team]++; this.fighters.forEach(f => { f.wins = this.teamWins[f.team]; }); }
      const t = this.teamWins.findIndex(w => w >= this.roundsToWin);
      if (t >= 0) return this.finishTeams(t);
      this.round++; return this.startRound();
    }
    if (this.koWinner) this.koWinner.wins++;
    const champ = this.fighters.find(f => f.wins >= this.roundsToWin);
    if (champ) {
      this.phase = 'over'; this.phaseT = 0; this.champ = champ;
      if (this.mode === 'arcade') this.arcadeResult(champ);
      if (this.mode === 'tourney') this.tourneyResult(champ);
      if (champ.canAct || champ.state === 'win') champ.state = 'win';
      music.play(null); music.duck(false);
      music.jingle(this.twoP || this.isHumanHere(champ) || !this.fighters.some(f => this.isHumanHere(f)));
    } else if (this.mode === 'story' && !this.koWinner) {
      this.startRound();                       // story draw: replay the round
    } else {
      this.round++; this.startRound();
    }
  },

  // ----- arcade: 6 fighters in a row, then the VOID KING; score points -----
  startArcade(c) {
    this.mode = 'arcade'; this.twoP = false;
    const others = ROSTER.map((_, i) => i).filter(i => i !== c).sort(() => Math.random() - 0.5);
    this.arc = { char: c, fight: 0, opps: others.slice(0, ARC_DIFF.length), score: 0, cont: 0, gain: 0, done: false };
    this.arcadeFight();
  },
  arcadeFight() {
    const a = this.arc, i = a.fight, me = { char: ROSTER[a.char], tag: 'YOU', ctrl: { type: 'kb', scheme: SCHEMES.solo } };
    a.gain = 0;
    if (i >= ARC_DIFF.length) {
      this.roundsToWin = 1;
      this.setFighters([me, { char: BOSS, tag: 'BOSS', ctrl: { type: 'cpu', ai: new BossAI() } }]);
      this.stage = VOID_STAGE;
    } else {
      this.roundsToWin = 2;
      const stages = STAGES.filter(st => !st.secret);
      this.stage = stages[Math.floor(Math.random() * stages.length)];
      this.setFighters([me, { char: ROSTER[a.opps[i]], tag: `${ARC_DIFF[i]}`, ctrl: { type: 'cpu', ai: new CPU(ARC_DIFF[i]) } }]);
    }
    this.beginFight();
  },
  arcadeResult(champ) {
    const a = this.arc, me = this.p1;
    if (champ !== me) return;
    a.gain = 1000 * (a.fight + 1) + Math.round(me.hp) * 10 + Math.ceil(this.timer) * 10 + (this.perfect ? 3000 : 0) + (this.p2.boss ? 10000 : 0);
    a.score += a.gain; a.fight++;
    if (a.fight >= ARC_N) {
      a.done = true;
      a.newBest = a.score > (save.arcBest || 0);
      if (a.newBest) { save.arcBest = a.score; writeSave(save); }
    }
  },
  arcadeGiveUp() {
    const a = this.arc;
    if (a && a.score > (save.arcBest || 0)) { save.arcBest = a.score; writeSave(save); }
    this.toTitle();
  },

  // ----- tournament: a bracket of 4-16 fighters; your matches are fought, the others decided off-screen -----
  //   sizes that are not 4/8/16 get BYEs (null): a fighter paired with a BYE goes straight to the next round
  startTourney(c, size) {
    this.mode = 'tourney'; this.twoP = false;
    size = TOUR_SIZES.includes(size) ? size : TOUR_SIZES.includes(save.tourSize) ? save.tourSize : 8;
    const slots = 1 << Math.ceil(Math.log2(size)), R = Math.log2(slots), byes = slots - size;
    const field = [c, ...ROSTER.map((_, i) => i).filter(i => i !== c).sort(() => Math.random() - 0.5).slice(0, size - 1)].sort(() => Math.random() - 0.5);
    const pairs = [];
    for (let k = 0; k < slots / 2; k++) pairs.push(k < byes ? [field.pop(), null] : [field.pop(), field.pop()]);
    pairs.sort(() => Math.random() - 0.5).forEach(p => { if (Math.random() < 0.5) p.reverse(); });
    const rounds = [pairs.flat()];
    for (let r = 1; r <= R; r++) rounds.push([]);
    rounds[0].forEach((f, i) => { if (f === null) rounds[1][i >> 1] = rounds[0][i ^ 1]; });      // BYEs go through at once
    this.tour = { char: c, size, R, r: 0, rounds, out: false, champ: -1, lastWon: null, fought: false, bye: false };
    this.tourneySkipBye();
    this.openBracket();
  },
  tourneySkipBye() {                               // you drew a BYE: straight into round 2
    const T = this.tour, l = T.rounds[T.r], i = l.indexOf(T.char);
    T.bye = i >= 0 && l[i ^ 1] === null;
    if (T.bye) { this.tourneySimRound(T.r); T.r++; }
  },
  tourRound(r) { const T = this.tour; return TOUR_NAMES[T.R - r] || `ROUND ${r + 1}`; },
  openBracket() { this.screen = 'bracket'; this.paused = false; this.showVideo(); music.tr = 0; music.play('title'); },
  // the CPU-only matches of a round: a coin flip each
  tourneySimRound(r) {
    const T = this.tour, list = T.rounds[r];
    for (let k = 0; k < list.length / 2; k++) {
      if (T.rounds[r + 1][k] !== undefined) continue;
      const a = list[2 * k], b = list[2 * k + 1];
      if (a === T.char || b === T.char) continue;
      T.rounds[r + 1][k] = Math.random() < 0.5 ? a : b;
    }
  },
  tourneyFight() {
    const T = this.tour, list = T.rounds[T.r], i = list.indexOf(T.char), opp = list[i ^ 1];
    T.fought = true; T.bye = false;
    save.tourSize = T.size; writeSave(save);
    this.tourneySimRound(T.r);
    const depth = T.R - 1 - T.r;                   // 0 = the final: it gets harder the closer you get
    const diff = DIFF_NAMES[Math.min(2, Math.max(0, this.diff + 1 - depth))];
    const stages = STAGES.filter(st => !st.secret);
    this.stage = stages[Math.floor(Math.random() * stages.length)];
    this.roundsToWin = 2;
    this.setFighters([
      { char: ROSTER[T.char], tag: 'YOU', ctrl: { type: 'kb', scheme: SCHEMES.solo } },
      { char: ROSTER[opp], tag: `CPU · ${diff}`, ctrl: { type: 'cpu', ai: new CPU(diff) } },
    ]);
    this.beginFight();
  },
  tourneyResult(champ) {
    const T = this.tour, list = T.rounds[T.r], i = list.indexOf(T.char), won = champ === this.p1;
    T.rounds[T.r + 1][i >> 1] = won ? T.char : list[i ^ 1];
    T.lastWon = won;
    if (!won) {
      T.out = true;
      for (let r = T.r; r < T.R; r++) this.tourneySimRound(r);    // the rest of the bracket plays out without you
      T.champ = T.rounds[T.R][0];
    } else if (T.r === T.R - 1) {
      T.champ = T.char; save.tourWins = (save.tourWins || 0) + 1; writeSave(save);
    } else T.r++;
  },
  tourneyResize(d) {                               // before the first fight you can still change the bracket size
    const T = this.tour, k = TOUR_SIZES.indexOf(T.size);
    this.startTourney(T.char, TOUR_SIZES[(k + d + TOUR_SIZES.length) % TOUR_SIZES.length]);
    save.tourSize = this.tour.size; writeSave(save); sfx.blip();
  },
  updateBracket() {
    const T = this.tour, has = k => pressed.has(k);
    const ok = [...CONFIRM_KEYS, 'T_punch'].some(has);
    if (has('Escape') || has('KeyX')) return this.toTitle();
    if (!T.fought && !T.out && T.champ < 0) {
      if (['KeyA', 'ArrowLeft', 'T_left'].some(has) || anyPadPressed('left')) return this.tourneyResize(-1);
      if (['KeyD', 'ArrowRight', 'T_right'].some(has) || anyPadPressed('right')) return this.tourneyResize(1);
    }
    if (ok) this.bracketGo();
  },
  bracketClick(x, y) {
    const T = this.tour, r = this.tourSizeRects || [];
    if (!T.fought && r.length) {
      if (x >= r[0][0] && x <= r[0][0] + r[0][2] && y >= r[0][1] && y <= r[0][1] + r[0][3]) return this.tourneyResize(-1);
      if (x >= r[1][0] && x <= r[1][0] + r[1][2] && y >= r[1][1] && y <= r[1][1] + r[1][3]) return this.tourneyResize(1);
    }
    this.bracketGo();
  },
  bracketGo() {
    const T = this.tour;
    sfx.select();
    if (T.out || T.champ >= 0) return this.toTitle();
    this.tourneyFight();
  },
  drawBracket() {
    const T = this.tour, R = T.R, slots = T.rounds[0].length;
    ctx.fillStyle = 'rgba(10,6,16,.7)'; ctx.fillRect(0, 0, W, H);
    bigText(`TOURNAMENT · ${T.size} FIGHTERS`, 52, 52, '#90caf9', '#140f19');
    const bw = R >= 4 ? 196 : R === 3 ? 210 : 230, step = (W - 80 - bw) / R, cols = [...Array(R + 1).keys()].map(r => 40 + r * step);
    const top = 132, span = R >= 4 ? 470 : 420, gapY = span / (slots - 1 || 1), bh = Math.min(40, gapY - 4), fs = bh < 30 ? 14 : 18;
    const ys = [[...Array(slots).keys()].map(k => top + k * gapY)];
    for (let r = 1; r <= R; r++) ys.push(ys[r - 1].filter((_, k) => k % 2 === 0).map((y, k) => (ys[r - 1][2 * k] + ys[r - 1][2 * k + 1]) / 2));
    for (let r = 0; r <= R; r++) smallText(['CHAMPION', 'FINAL', 'SEMIFINALS', 'QUARTERFINALS', 'ROUND OF 16'][R - r], cols[r] + bw / 2, 100, 15, '#c9b8d6');
    for (let r = 0; r <= R; r++) {
      const n = slots >> r;
      for (let k = 0; k < n; k++) {
        const x = cols[r], y = ys[r][k], c = T.rounds[r][k];
        if (r < R) {                               // bracket lines to the next round
          const nx = cols[r + 1], ny = ys[r + 1][k >> 1], win = T.rounds[r + 1][k >> 1];
          ctx.strokeStyle = c !== undefined && c !== null && win === c ? '#ffd23c' : 'rgba(255,255,255,.22)'; ctx.lineWidth = R >= 4 ? 2 : 3;
          ctx.beginPath(); ctx.moveTo(x + bw, y); ctx.lineTo(x + bw + 16, y); ctx.lineTo(x + bw + 16, ny); ctx.lineTo(nx, ny); ctx.stroke();
        }
        const me = c === T.char, lost = c !== undefined && c !== null && r < R && T.rounds[r + 1][k >> 1] !== undefined && T.rounds[r + 1][k >> 1] !== c;
        ctx.fillStyle = me ? 'rgba(45,120,240,.85)' : c === null ? 'rgba(14,9,22,.45)' : 'rgba(14,9,22,.9)'; ctx.fillRect(x, y - bh / 2, bw, bh);
        ctx.strokeStyle = r === R && c !== undefined ? '#ffd23c' : me ? '#7fb8ff' : 'rgba(255,255,255,.3)'; ctx.lineWidth = 2; ctx.strokeRect(x, y - bh / 2, bw, bh);
        if (c === null) { smallText('BYE', x + bw / 2, y, fs, '#776a80'); continue; }
        if (c === undefined) { smallText('?', x + bw / 2, y, fs + 2, '#776a80'); continue; }
        const ch = ROSTER[c];
        ctx.globalAlpha = lost ? 0.4 : 1;
        ctx.fillStyle = ch.color; ctx.beginPath(); ctx.arc(x + 18, y, bh < 30 ? 8 : 11, 0, Math.PI * 2); ctx.fill();
        smallText(ch.name + (me ? '  (YOU)' : ''), x + 34, y, fs, lost ? '#999' : '#fff', 'left');
        ctx.globalAlpha = 1;
      }
    }
    // trophy above the champion box
    const tx = cols[R] + bw / 2, ty = ys[R][0] - 90;
    ctx.fillStyle = T.champ >= 0 ? '#ffd23c' : 'rgba(255,210,60,.3)';
    ctx.beginPath(); ctx.moveTo(tx - 34, ty - 30); ctx.lineTo(tx + 34, ty - 30); ctx.quadraticCurveTo(tx + 32, ty + 14, tx, ty + 20); ctx.quadraticCurveTo(tx - 32, ty + 14, tx - 34, ty - 30); ctx.fill();
    ctx.fillRect(tx - 6, ty + 18, 12, 22); ctx.fillRect(tx - 24, ty + 38, 48, 10);
    ctx.lineWidth = 6; ctx.strokeStyle = ctx.fillStyle;
    ctx.beginPath(); ctx.arc(tx - 36, ty - 14, 13, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.beginPath(); ctx.arc(tx + 36, ty - 14, 13, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
    // bracket size picker: only before your first fight
    this.tourSizeRects = [];
    if (!T.fought && !T.out && T.champ < 0) {
      const y = 618;
      smallText(`BRACKET SIZE:  ◀  ${T.size} FIGHTERS  ▶`, W / 2, y, 26, '#7fe9ff');
      this.tourSizeRects = [[W / 2 - 170, y - 22, 120, 44], [W / 2 + 60, y - 22, 120, 44]];
    }
    // what happens next
    let msg, col = '#ffd23c';
    if (T.champ === T.char) { msg = 'YOU WON THE TOURNAMENT!  🏆'; col = '#7dff8a'; }
    else if (T.out) msg = `OUT IN THE ${this.tourRound(T.r)}  ·  ${ROSTER[T.champ].name} WINS THE CUP`;
    else { const l = T.rounds[T.r], o = l[l.indexOf(T.char) ^ 1]; msg = `${T.bye ? 'BYE — YOU SKIP ROUND 1!  ' : ''}NEXT: ${this.tourRound(T.r)} VS ${ROSTER[o].name}`; }
    bigText(msg, T.fought || T.out || T.champ >= 0 ? 34 : 28, T.fought || T.out || T.champ >= 0 ? 640 : 656, col, '#140f19');
    smallText(T.out || T.champ >= 0 ? (isTouch ? 'TAP TO RETURN TO THE MENU' : 'ENTER: BACK TO MENU')
      : !T.fought ? (isTouch ? 'TAP ◀ ▶ TO CHANGE SIZE  ·  TAP TO FIGHT' : '← → BRACKET SIZE   ·   ENTER: FIGHT   ·   ESC: QUIT')
      : (isTouch ? 'TAP TO FIGHT  ·  BACK: QUIT' : 'ENTER: FIGHT   ·   ESC: QUIT'), W / 2, 694, 20, '#ddd', 'center', 0.6 + 0.4 * Math.sin(this.t * 4));
  },

  // ----- time attack: 5 fighters, one round each, as fast as you can -----
  startTimeAttack(c) {
    this.mode = 'timeatk'; this.twoP = false;
    const others = ROSTER.map((_, i) => i).filter(i => i !== c).sort(() => Math.random() - 0.5);
    this.ta = { char: c, i: 0, opps: others.slice(0, TA_DIFF.length), time: 0, done: false, newBest: false };
    this.taFight();
  },
  taFight() {
    const ta = this.ta, stages = STAGES.filter(st => !st.secret);
    this.stage = stages[Math.floor(Math.random() * stages.length)];
    this.roundsToWin = 1;
    this.setFighters([
      { char: ROSTER[ta.char], tag: 'YOU', ctrl: { type: 'kb', scheme: SCHEMES.solo } },
      { char: ROSTER[ta.opps[ta.i]], tag: `${ta.i + 1}/${TA_DIFF.length} · ${TA_DIFF[ta.i]}`, ctrl: { type: 'cpu', ai: new CPU(TA_DIFF[ta.i]) } },
    ]);
    this.beginFight();
  },
  endTimeAttack() {
    const ta = this.ta, me = this.p1, won = this.koWinner === me;
    this.phase = 'over'; this.phaseT = 0; this.champ = won ? me : this.p2;
    if (this.champ.canAct || this.champ.state === 'win') this.champ.state = 'win';
    music.play(null); music.duck(false);
    if (won) {
      ta.i++;
      if (ta.i >= TA_DIFF.length) {
        ta.done = true; ta.newBest = !save.taBest || ta.time < save.taBest;
        if (ta.newBest) { save.taBest = Math.round(ta.time * 10) / 10; writeSave(save); }
      }
    }
    music.jingle(won);
  },

  // ----- horde: endless shadow fighters from both sides -----
  startHorde(c) {
    this.mode = 'horde'; this.twoP = false;
    const stages = STAGES.filter(st => !st.secret);
    this.stage = stages[Math.floor(Math.random() * stages.length)];
    this.roundsToWin = 1;
    const pick = () => { let o; do { o = Math.floor(Math.random() * ROSTER.length); } while (o === c); return ROSTER[o]; };
    this.setFighters([{ char: ROSTER[c], tag: 'YOU', team: 0, ctrl: { type: 'kb', scheme: SCHEMES.solo } },
      ...[1, 2, 3].map(() => ({ char: pick(), tag: 'SHADOW', team: 1, possessed: true, ctrl: { type: 'cpu', ai: new CPU('EASY') } }))], 'team');
    this.horde = { char: c, kills: 0, wave: 1, newBest: false };
    this.beginFight();
    this.timer = 9999;
    this.p1.reset(640, 1);
    this.fighters.slice(1).forEach((f, k) => {
      f.reset(k % 2 ? 90 : W - 90, k % 2 ? 1 : -1);
      Object.assign(f, { hp: 36, trail: 36, maxHp: 36, out: k > 0, respawnT: 0, dieT: 0 });
    });
  },
  spawnMinion(slot) {
    const h = this.horde; let o; do { o = Math.floor(Math.random() * ROSTER.length); } while (o === h.char);
    const f = new Fighter(ROSTER[o], false), left = Math.random() < 0.5, x = left ? 80 : W - 80, hp = Math.min(80, 30 + h.wave * 6);
    Object.assign(f, { slot, tag: 'SHADOW', charIdx: o, team: 1, out: false, elim: false, keepHp: null });
    f.possess();
    f.reset(x, left ? 1 : -1);
    Object.assign(f, { hp, trail: hp, maxHp: hp, inv: 0.6, respawnT: 0, dieT: 0 });
    this.fighters[slot] = f;
    this.ctrl[slot] = { type: 'cpu', ai: new CPU(h.wave < 3 ? 'EASY' : h.wave < 6 ? 'NORMAL' : 'HARD') };
    this.effect('breakout', [x, GROUND - 60]); sfx.poof();
  },
  updateHorde(dt) {
    const h = this.horde, want = Math.min(3, h.wave);
    this.timer = 9999;
    for (let sl = 1; sl < this.fighters.length; sl++) {
      const f = this.fighters[sl];
      if (f.dieT > 0) {                            // a beaten shadow fades away
        f.dieT -= dt; f.alpha = Math.max(0, f.dieT / 1.2);
        if (f.dieT <= 0) { f.out = true; f.respawnT = 0.8 + Math.random() * 1.5; }
        continue;
      }
      if (f.out && sl <= want) {
        if (!(f.respawnT > 0)) f.respawnT = 0.6;
        if ((f.respawnT -= dt) <= 0) this.spawnMinion(sl);
      }
    }
  },
  endHorde() {
    const h = this.horde;
    this.phase = 'over'; this.phaseT = 0; this.champ = this.koWinner || this.p2;
    music.play(null); music.duck(false);
    h.newBest = h.kills > (save.hordeBest || 0);
    if (h.newBest) { save.hordeBest = h.kills; writeSave(save); }
    music.jingle(false);
  },
  drawHordeHUD() {
    const h = this.horde, me = this.p1, bw = 480, bh = 24, y = 30, x0 = 40;
    ctx.fillStyle = '#140f19'; ctx.fillRect(x0 - 3, y - 3, bw + 6, bh + 6);
    ctx.fillStyle = '#463c46'; ctx.fillRect(x0, y, bw, bh);
    ctx.fillStyle = '#ffe696'; ctx.fillRect(x0, y, bw * Math.max(0, me.trail) / 100, bh);
    ctx.fillStyle = me.look.color; ctx.fillRect(x0, y, bw * Math.max(0, me.hp) / 100, bh);
    smallText(`YOU · ${me.char.name}`, x0, y + bh + 18, 22, '#fff', 'left');
    const mw = 240, my = y + bh + 38, full = me.meter >= 100;
    ctx.fillStyle = '#140f19'; ctx.fillRect(x0 - 2, my - 2, mw + 4, 14);
    ctx.fillStyle = full ? (Math.floor(this.t * 8) % 2 ? '#fff' : '#ffd23c') : '#c99a1a'; ctx.fillRect(x0, my, mw * me.meter / 100, 10);
    smallText(full ? `SPECIAL READY  [${isTouch ? 'SP' : keyLabel(BIND.p1.special)}]` : 'SPECIAL', x0 + mw + 10, my + 5, 15, full ? '#ffd23c' : '#c9b8d6', 'left');
    smallText(`WAVE ${h.wave}`, W / 2, 46, 32, '#ffd23c');
    bigText(String(h.kills), 54, 52, '#ff9ce6', '#140f19', 1, W - 130);
    smallText('SHADOWS DEFEATED', W - 130, 96, 15, '#fff');
    for (const f of this.live()) {                 // a small health bar over every shadow
      if (f === me || f.hp <= 0 || f.alpha < 0.3) continue;
      const hx = f.skel.head[0], hy = f.skel.head[1] - 34 * f.sc;
      ctx.fillStyle = '#140f19'; ctx.fillRect(hx - 31, hy - 4, 62, 8);
      ctx.fillStyle = '#b44cff'; ctx.fillRect(hx - 30, hy - 3, 60 * Math.max(0, f.hp) / (f.maxHp || 40), 6);
    }
  },

  // ----- survival: one CPU after another, health carries over -----
  startSurvival(c) {
    this.mode = 'survival'; this.twoP = false;
    this.surv = { char: c, wins: 0, hp: 100, meter: 0, last: -1 };
    this.survivalFight();
  },
  survivalFight() {
    const sv = this.surv, n = ROSTER.length;
    let o; do { o = Math.floor(Math.random() * n); } while (o === sv.char || o === sv.last);
    sv.last = o;
    const diff = sv.wins < 3 ? 'EASY' : sv.wins < 7 ? 'NORMAL' : 'HARD';
    const stages = STAGES.filter(st => !st.secret);
    this.stage = stages[Math.floor(Math.random() * stages.length)];
    this.roundsToWin = 1;
    this.setFighters([
      { char: ROSTER[sv.char], tag: 'YOU', ctrl: { type: 'kb', scheme: SCHEMES.solo } },
      { char: ROSTER[o], tag: `FOE ${sv.wins + 1}`, ctrl: { type: 'cpu', ai: new CPU(diff) } },
    ]);
    this.beginFight();
    const me = this.p1; me.hp = me.trail = sv.hp; me.meter = sv.meter;
  },
  endSurvival() {
    const me = this.p1, sv = this.surv, won = this.koWinner === me;
    this.phase = 'over'; this.phaseT = 0; this.champ = won ? me : this.p2;
    if (this.champ.canAct || this.champ.state === 'win') this.champ.state = 'win';
    music.play(null); music.duck(false);
    if (won) {
      sv.wins++; sv.hp = Math.min(100, me.hp + 30); sv.meter = me.meter;
      music.jingle(true);
    } else {
      sv.newBest = sv.wins > (save.survBest || 0);
      if (sv.newBest) { save.survBest = sv.wins; writeSave(save); }
      music.jingle(false);
    }
  },

  // ----- training: endless health, full meter, a dummy you can set up -----
  updateTraining(dt) {
    const tr = this.train, d = this.p2, me = this.p1;
    this.timer = 99; me.meter = 100;
    if (d.hp < tr.hp) { tr.dmg += tr.hp - d.hp; tr.hits++; tr.t = 0; }
    tr.t += dt;
    if (tr.t > 1.2 && tr.hits) { tr.last = { hits: tr.hits, dmg: tr.dmg }; tr.best = Math.max(tr.best, tr.dmg); tr.hits = 0; tr.dmg = 0; }
    if (tr.t > 1.2 && d.hp < 100 && !d.downed && d.state !== 'hurt') d.hp = d.trail = 100;
    if (me.hp < 35) me.hp = me.trail = 100;
    tr.hp = d.hp;
  },
  dummyBtn() { return [W / 2 - 150, 96, 300, 44]; },
  drawTraining() {
    const tr = this.train, names = ['STAND STILL', 'BLOCK', 'FIGHT BACK'];
    const b = this.dummyBtn();
    ctx.fillStyle = 'rgba(14,9,22,.8)'; ctx.fillRect(...b);
    ctx.strokeStyle = '#b9f6ca'; ctx.lineWidth = 2; ctx.strokeRect(...b);
    smallText(`DUMMY: ${names[this.dummyMode || 0]}  ${isTouch ? '(TAP)' : '(R)'}`, W / 2, b[1] + 22, 20, '#b9f6ca');
    if (tr.hits) bigText(`${tr.hits} HIT${tr.hits > 1 ? 'S' : ''} · ${Math.round(tr.dmg)} DMG`, 34, 186, '#ffd23c', '#140f19');
    const info = [tr.last ? `LAST COMBO: ${tr.last.hits} HITS · ${Math.round(tr.last.dmg)} DMG` : 'HIT THE DUMMY TO SEE YOUR COMBO DAMAGE', tr.best ? `BEST: ${Math.round(tr.best)} DMG` : ''];
    smallText(info.filter(Boolean).join('   ·   '), W / 2, 158, 17, '#fff');
  },

  // tag team: the loser is out, their partner steps in, the winner stays on
  endBout() {
    const w = this.koWinner, L = this.live();
    if (!w) { this.round++; return this.startRound(); }          // a drawn bout is fought again
    const loser = L.find(f => f !== w);
    w.wins++;
    if (loser) { loser.out = true; loser.elim = true; }
    const next = loser && this.tagQ[loser.team].map(i => this.fighters[i]).find(f => !f.elim);
    if (!next) return this.finishTeams(w.team);
    next.out = false; w.keepHp = w.hp;
    this.round++; this.startRound();
    this.callout(next, 'TAG IN');
  },

  // lives / king of the hill: bring knocked-out fighters back, score the hill
  updateRules(F, dt) {
    for (const f of F) if (f.respawnT > 0 && (f.respawnT -= dt) <= 0) this.respawn(f);
    if (this.rule !== 'koth' || !this.hill) return;
    const h = this.hill;
    if ((h.moveT -= dt) <= 0) {
      let x; do { x = 220 + Math.random() * (W - 440); } while (Math.abs(x - h.x) < 260);
      h.x = x; h.moveT = 12; this.toast = { text: 'THE HILL MOVED!', t: 0 }; sfx.bell();
    }
    const inside = F.filter(f => f.hp > 0 && Math.abs(f.x - h.x) < h.w / 2);
    h.owner = inside.length === 1 ? inside[0] : null; h.contested = inside.length > 1;
    if (!h.owner) return;
    const o = h.owner, before = Math.floor(o.pts);
    o.pts += dt;
    if (Math.floor(o.pts) > before) sfx.blip();
    if (o.pts >= HILL_GOAL) {
      o.pts = HILL_GOAL;
      this.phase = 'ko'; this.phaseT = 0; this.koWinner = o; this.koText = 'CROWNED!'; this.slow = 0.8; this.perfect = false;
      music.duck(true); sfx.ko();
    }
  },

  respawn(f) {
    const others = this.live().filter(o => o !== f && o.hp > 0);
    const far = x => others.length ? Math.min(...others.map(o => Math.abs(o.x - x))) : 0;
    const x = [200, 420, 640, 860, 1080].sort((a, b) => far(b) - far(a))[0];
    const meter = f.meter;
    f.reset(x, x < W / 2 ? 1 : -1);
    Object.assign(f, { meter, inv: 1.5 });
    this.callout(f, 'BACK IN!'); this.effect('breakout', [x, GROUND - 60]); sfx.select();
  },

  // King of the Hill: a glowing zone on the ground with a floating crown
  drawHill() {
    const h = this.hill, o = h.owner, col = o ? o.look.color : h.contested ? '#ff5a50' : '#ffd23c';
    ctx.save();
    const g = ctx.createLinearGradient(0, GROUND - 170, 0, GROUND);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, col);
    ctx.globalAlpha = 0.32 + 0.1 * Math.sin(this.t * 5);
    ctx.fillStyle = g; ctx.fillRect(h.x - h.w / 2, GROUND - 170, h.w, 170);
    ctx.globalAlpha = 1; ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(h.x, GROUND + 2, h.w / 2, 12, 0, 0, Math.PI * 2); ctx.stroke();
    const cy = GROUND - 200 + 6 * Math.sin(this.t * 3), x = h.x;
    ctx.fillStyle = col; ctx.strokeStyle = '#140f19'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 26, cy + 16); ctx.lineTo(x - 26, cy - 8); ctx.lineTo(x - 13, cy + 4); ctx.lineTo(x, cy - 14);
    ctx.lineTo(x + 13, cy + 4); ctx.lineTo(x + 26, cy - 8); ctx.lineTo(x + 26, cy + 16); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.restore();
    smallText(o ? `${o.char.name} IS KING` : h.contested ? 'CONTESTED!' : 'STAND HERE ALONE TO SCORE', x, GROUND - 232, 16, col);
    if (h.moveT < 3) smallText(`MOVING IN ${Math.ceil(h.moveT)}…`, x, GROUND - 254, 14, '#fff');
  },

  // wrestling tag: the partner waiting in f's corner, if they can still fight
  cornerMate(f) {
    return this.fighters.find(m => m !== f && m.team === f.team && m.out && !m.elim && m.hp > 0) || null;
  },

  // swap a fighter out for their partner; hot = the partner rushes in after a knockout
  tagIn(a, p, hot = false) {
    const t = a.team, dir = t === 0 ? 1 : -1;
    const keep = f => ({ hp: f.hp, trail: f.trail, meter: f.meter });
    const pk = keep(p);
    p.out = false;
    p.reset(clamp(CORNER_POST[t] + dir * 40, 60, W - 60), dir);
    Object.assign(p, pk, { meter: Math.min(100, pk.meter + 20), inv: 1, vx: dir * 380, tagT: 0, wantTag: false });
    if (!hot) {                                   // a normal tag: the tired fighter climbs out to the corner
      const ak = keep(a);
      a.out = true;
      a.reset(CORNER_X[t], dir);
      Object.assign(a, ak, { tagT: 0, wantTag: false, callT: -9, cornerSince: this.t, prevDn: true });
    }
    this.callout(p, hot ? 'TAG IN!' : 'TAG!');
    sfx.select(); sfx.block();
    const hand = [CORNER_POST[t] + dir * 10, GROUND - 95];
    this.effect('breakout', hand); this.shake(6);
    this.sparks(hand, 12, TEAM_COL2[t], dir); this.sparks(hand, 8, '#ffe65a', -dir);
  },

  // wrestling tag, every frame of a fight: tags, the corner partner healing, knocked-out fighters leaving
  updateWrestle(F, dt, inputs) {
    for (const f of this.fighters) {
      if (f.leaving) {                            // the knocked-out fighter rolls out of the ring
        f.alpha = Math.max(0, f.alpha - dt * 1.4);
        if (f.alpha <= 0) { f.leaving = false; f.out = true; f.elim = true; }
        continue;
      }
      if (f.out && !f.elim && f.hp > 0) {         // resting in the corner: slowly get health back
        f.hp = f.trail = Math.min(100, f.hp + dt * 2);
        f.clock += dt;
        const c = this.ctrl[f.slot];             // a human in the corner can call for the tag (hold DOWN)
        if (c && (c.type === 'kb' || c.type === 'pad')) {
          const dn = this.inputFor(f, dt).down;
          if (dn && !f.prevDn && this.t - (f.cornerSince || -9) > 0.8) f.callT = this.t;
          f.prevDn = dn;
        }
      }
    }
    F.forEach((a, i) => {
      const mate = !a.leaving && a.hp > 0 && this.cornerMate(a);
      const ok = mate && a.grounded && inCorner(a) && (a.state === 'crouch' || (a.canAct && inputs && inputs[i] && inputs[i].down));
      a.tagT = ok ? (a.tagT || 0) + dt : 0;
      if (a.tagT >= 0.3) this.tagIn(a, mate);
    });
  },

  // CPU in wrestling tag: when hurt (or the partner is calling), run to the corner and crouch to tag
  cpuTag(f) {
    const mate = this.cornerMate(f);
    if (!mate || f.hp <= 0 || !f.canAct) return null;
    const called = this.t - (mate.callT || -9) < 1.5;
    if (!f.wantTag && this.t > (f.tagCool || 0) && (called || (f.hp < 35 && mate.hp > f.hp + 30))) { f.wantTag = true; f.wantT = this.t; }
    if (!f.wantTag) return null;
    if (this.t - f.wantT > 7) { f.wantTag = false; f.tagCool = this.t + 5; return null; }   // couldn't get there: fight on for a while
    const toCorner = f.team === 0 ? -1 : 1, run = { left: toCorner < 0, right: toCorner > 0 };
    const foe = this.live().filter(o => isFoe(f, o) && o.hp > 0 && !o.leaving).sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
    if (foe && Math.sign(foe.x - f.x) === toCorner && Math.abs(foe.x - f.x) < 230) {
      // the foe is in the way: jump over them now and then, otherwise keep fighting
      if (f.grounded && Math.random() < 0.05) return { ...NO_INPUT, ...run, upP: true };
      return f.air > 0 ? { ...NO_INPUT, ...run } : null;
    }
    if (foe && foe.attacking && Math.abs(foe.x - f.x) < 120 && Math.random() < 0.5) return null;
    if (!inCorner(f) || Math.abs(f.x - CORNER_X[f.team]) > TAG_ZONE - 40) return { ...NO_INPUT, ...run };
    return { ...NO_INPUT, down: true };
  },

  finishTeams(t) {
    this.phase = 'over'; this.phaseT = 0; this.champTeam = t;
    const mates = this.fighters.filter(f => f.team === t);
    this.champ = mates.find(f => !f.out && f.hp > 0) || mates.find(f => !f.out) || mates[0];
    for (const f of this.live()) if (f.team === t && f.hp > 0 && (f.canAct || f.state === 'win')) f.state = 'win';
    music.play(null); music.duck(false);
    const hum = this.fighters.filter(f => this.isHumanHere(f));
    music.jingle(!hum.length || hum.some(f => f.team === t));
  },

  // Team Battle: crouch next to a knocked-out partner for 1.5 s to bring them back (once per round)
  updateRevive(F, dt) {
    for (const d of F) {
      if (d.hp > 0 || d.revived || d.air > 0) { d.revT = 0; continue; }
      const helper = F.find(h => h !== d && h.team === d.team && h.hp > 0 && h.state === 'crouch' && Math.abs(h.x - d.x) < 95);
      d.revT = helper ? d.revT + dt : Math.max(0, d.revT - dt * 2);
      if (d.revT >= 1.5) {
        Object.assign(d, { hp: 35, trail: 35, state: 'getup', timer: 0.35, inv: 1.2, revived: true, revT: 0, vx: 0 });
        this.callout(d, 'REVIVED!'); sfx.select(); this.effect('breakout', [d.x, GROUND - 60]);
        this.sparks([d.x, GROUND - 60], 14, TEAM_COL2[d.team], 1); this.sparks([d.x, GROUND - 60], 14, TEAM_COL2[d.team], -1);
      }
    }
  },

  // CPU partners go and revive a fallen teammate when no foe is close
  cpuRevive(f) {
    const L = this.live();
    const ally = L.find(a => a !== f && a.team === f.team && a.hp <= 0 && !a.revived && a.air <= 0);
    if (!ally || f.hp <= 0) return null;
    const foeNear = L.some(o => isFoe(f, o) && o.hp > 0 && Math.abs(o.x - f.x) < 230);
    if (foeNear) return null;
    const dx = ally.x - f.x;
    if (Math.abs(dx) > 60) return { ...NO_INPUT, left: dx < 0, right: dx > 0 };
    return { ...NO_INPUT, down: true };
  },

  specialKeyOf(f) {
    const c = this.ctrl[f.slot];
    if (!c || c.type !== 'kb') return null;
    if (isTouch && c.scheme === SCHEMES.solo) return 'SP';
    return keyLabel((c.scheme === SCHEMES.p2 ? BIND.p2 : BIND.p1).special);
  },

  isHumanHere(f) { const c = this.ctrl[f.slot]; return !!c && (c.type === 'kb' || c.type === 'pad'); },

  // who a fighter faces / fights: rumble CPUs keep a chosen focus, everyone else the nearest
  targetOf(f) {
    if (this.live().length > 2 && this.ctrl[f.slot] && this.ctrl[f.slot].type === 'cpu') {
      const o = f.focus;
      if (o && o.hp > 0 && !o.out && isFoe(f, o) && this.t < f.focusT) return o;
      f.focus = this.pickFocus(f); f.focusT = this.t + 1.4 + Math.random() * 1.4;
      return f.focus;
    }
    return this.nearestOf(f);
  },

  // rumble CPU target: avoid piling onto someone already under attack,
  // chase the leader, and pay back whoever just hit you
  pickFocus(f) {
    const live = this.live().filter(o => isFoe(f, o) && o.hp > 0);
    if (!live.length) return this.nearestOf(f);
    let best = null, bs = Infinity;
    for (const o of live) {
      const gang = this.live().filter(g => g !== f && g !== o && g.hp > 0 && isFoe(g, o)
        && (this.ctrl[g.slot] && this.ctrl[g.slot].type === 'cpu' ? g.focus === o : this.nearestOf(g) === o)).length;
      const revenge = f.lastAtt === o && this.t - f.lastAttT < 2.5 ? 260 : 0;
      const score = Math.abs(o.x - f.x) + gang * 420 - o.hp * 2.2 - revenge + Math.random() * 90;
      if (score < bs) { bs = score; best = o; }
    }
    return best;
  },

  // hit from both sides by two different fighters within half a second -> free escape burst
  checkBreakout(d) {
    if (this.live().length < 3 || d.hp <= 0 || !d.hitSide || this.phase !== 'fight') return;
    const L = d.hitSide[-1], R = d.hitSide[1];
    if (!L || !R || L.att === R.att || Math.abs(L.t - R.t) > 0.55 || this.t - d.breakT < 5) return;
    if (this.live().filter(o => o.hp > 0).length < 3) return;
    d.breakT = this.t; d.hitSide = { '-1': null, '1': null };
    if (d.state === 'hurt') Object.assign(d, { state: 'idle', stun: 0, vx: 0 });
    d.inv = 1.1; d.combo = 0; d.meter = Math.min(100, d.meter + 15);
    const c = [d.x, GROUND - 90 * d.sc - d.air];
    this.effect('breakout', c); this.shake(12); this.flash = Math.max(this.flash, 0.3); this.hitstop(0.1);
    sfx.shatter(); sfx.block();
    this.callout(d, 'BREAKOUT!');
    for (const o of this.live()) {
      if (!isFoe(d, o) || o.hp <= 0 || o.inv > 0 || Math.abs(o.x - d.x) > 300) continue;
      const dir = Math.sign(o.x - d.x) || (o.slot < d.slot ? -1 : 1);
      o.vx = dir * 950;
      if (o.grounded && o.state !== 'down' && o.state !== 'special') Object.assign(o, { state: 'hurt', stun: 0.45, action: null });
      o.focus = null;                         // the gang breaks up: everyone re-picks a target
      game.sparks([o.x, GROUND - 90 * o.sc - o.air], 8, '#ffe65a', dir);
    }
  },

  // the nearest fighter still standing (falls back to anyone else)
  nearestOf(f) {
    let best = null, bd = Infinity;
    for (const o of this.live()) {
      if (o === f) continue;
      const d = Math.abs(o.x - f.x) + (o.hp <= 0 ? 1e6 : 0) + (isFoe(f, o) ? 0 : 2e6);
      if (d < bd) { bd = d; best = o; }
    }
    return best || this.fighters.find(o => o !== f);
  },

  inputFor(f, dt) {
    const c = this.ctrl[f.slot];
    if (!c) return NO_INPUT;
    if (c.type === 'kb') return readInput(c.scheme);
    if (c.type === 'cpu') {
      if (this.teamMode === 'team') { const r = this.cpuRevive(f); if (r) return r; }
      if (this.rule === 'koth' && this.hill && f.canAct && f.hp > 0) {
        const dx = this.hill.x - f.x, foeNear = this.live().some(o => isFoe(f, o) && o.hp > 0 && Math.abs(o.x - f.x) < 140);
        if (Math.abs(dx) > this.hill.w / 2 - 30 && !foeNear && Math.random() < 0.85) return { ...NO_INPUT, left: dx < 0, right: dx > 0 };
      }
      if (this.teamMode === 'wrestle') {
        const r = this.cpuTag(f); if (r) return r;
        const o = this.targetOf(f);              // the foe is running to tag out: chase them down
        if (o && o.wantTag && f.canAct && Math.abs(o.x - f.x) > 110 && Math.random() < 0.8) return { ...NO_INPUT, left: o.x < f.x, right: o.x > f.x };
      }
      return c.ai.get(f, this.targetOf(f), dt);
    }
    if (c.type === 'pad') return readPad(c.index);
    if (c.type === 'dummy') {                       // training dummy: stand, block, or fight back
      const m = this.dummyMode || 0;
      return m === 2 ? c.ai.get(f, this.targetOf(f), dt) : m === 1 ? { ...NO_INPUT, block: true } : NO_INPUT;
    }
    if (c.type === 'net') return net.inputFor(c, f);
    return NO_INPUT;
  },

  // ----- update -----
  update(dt) {
    this.t += dt;
    if (this.toast && (this.toast.t += dt) > 1.4) this.toast = null;
    if (this.screen !== 'loading') this.handleGlobalKeys();
    if (this.screen === 'loading') return this.updateLoading();
    if (this.screen === 'title' || this.screen === 'controls') return this.updateTitle();
    if (this.screen === 'select') return this.updateSelect(dt);
    if (this.screen === 'stage') return this.updateStage();
    if (this.screen === 'story') return this.updateScene(dt);
    if (this.screen === 'online') return net.updateScreen(dt);
    if (this.screen === 'rsetup') return this.updateRumbleSetup();
    if (this.screen === 'rselect') return this.updateRumbleSelect(dt);
    if (this.screen === 'bracket') return this.updateBracket();
    this.updateFight(dt);
    if (net.role === 'host' && this.screen === 'fight' && net.game) net.sendSnapshot();
  },

  updateLoading() {
    if (pressed.size || video.ended) this.toTitle();
  },

  updateTitle() {
    const up = ['ArrowUp', 'KeyW'].some(k => pressed.has(k)) || anyPadPressed('up'), dn = ['ArrowDown', 'KeyS'].some(k => pressed.has(k)) || anyPadPressed('down');
    const lf = ['ArrowLeft', 'KeyA'].some(k => pressed.has(k)) || anyPadPressed('left'), rt = ['ArrowRight', 'KeyD'].some(k => pressed.has(k)) || anyPadPressed('right');
    const ok = CONFIRM_KEYS.some(k => pressed.has(k)) || anyPadPressed('punch');
    if (this.screen === 'controls') return this.updateControls();
    if (this.screen === 'title' && net.autoJoin && net.checked) { this.mode = 'online'; return net.open(); }   // opened from an invite link
    if (up) { this.menuSel = (this.menuSel + MENU.length - 1) % MENU.length; sfx.blip(); }
    if (dn) { this.menuSel = (this.menuSel + 1) % MENU.length; sfx.blip(); }
    if (this.menuSel === MENU_I['VS DIFFICULTY'] && (lf || rt)) { this.diff = (this.diff + (rt ? 1 : 2)) % 3; sfx.blip(); }
    if (ok) this.choose(this.menuSel);
  },

  choose(i) {
    sfx.select();
    const m = MENU[i];
    if (m === 'STORY MODE') this.openSelect(false, 'story');
    else if (m === '1 PLAYER VS CPU') this.openSelect(false);
    else if (m === '2 PLAYERS') this.openSelect(true);
    else if (m === 'ROYAL RUMBLE') this.openRumble();
    else if (m === 'SURVIVAL') this.openSelect(false, 'survival');
    else if (m === 'ARCADE') this.openSelect(false, 'arcade');
    else if (m === 'TOURNAMENT') this.openSelect(false, 'tourney');
    else if (m === 'TIME ATTACK') this.openSelect(false, 'timeatk');
    else if (m === 'CRAZY BATTLE') this.openSelect(false, 'crazy');
    else if (m === 'CRAZY 2 PLAYERS') this.openSelect(true, 'crazy');
    else if (m === 'HORDE') this.openSelect(false, 'horde');
    else if (m === 'TRAINING') this.openSelect(false, 'training');
    else if (m === 'ONLINE') net.open();
    else if (m === 'VS DIFFICULTY') this.diff = (this.diff + 1) % 3;
    else { this.screen = 'controls'; this.ctl = { row: 0, col: 0, wait: false, msg: '', msgT: 0 }; }
  },

  // ----- controls screen: change keys -----
  // rows 0-7 are the actions (column 0 = P1, column 1 = P2); row 8 holds RESET (col 0) and BACK (col 1)
  updateControls() {
    const c = this.ctl, has = k => pressed.has(k);
    if (c.msgT > 0) c.msgT -= 1 / 60;
    if (c.wait) return;                       // the keydown handler takes the next key
    const up = has('ArrowUp') || anyPadPressed('up'), dn = has('ArrowDown') || anyPadPressed('down');
    const lf = has('ArrowLeft') || anyPadPressed('left'), rt = has('ArrowRight') || anyPadPressed('right');
    const ok = has('Enter') || has('NumpadEnter') || has('Space') || anyPadPressed('punch');
    if (has('Escape') || has('Backspace') || anyPadPressed('special')) { this.screen = 'title'; return sfx.blip(); }
    if (up) { c.row = (c.row + 8) % 9; sfx.blip(); }
    if (dn) { c.row = (c.row + 1) % 9; sfx.blip(); }
    if (lf || rt) { c.col = 1 - c.col; sfx.blip(); }
    if (ok) this.activateControl();
  },
  activateControl() {
    const c = this.ctl;
    if (c.row < 8) { c.wait = true; held.clear(); sfx.select(); return; }
    if (c.col === 1) { this.screen = 'title'; return sfx.blip(); }
    BIND.p1 = { ...DEFAULT_BINDS.p1 }; BIND.p2 = { ...DEFAULT_BINDS.p2 }; applyBinds(true);
    c.msg = 'All keys are back to the defaults.'; c.msgT = 3; sfx.lock();
  },
  captureKey(code) {
    const c = this.ctl, p = c.col ? 'p2' : 'p1', a = ACTIONS_ORDER[c.row];
    if (code === 'Escape') { c.wait = false; return sfx.blip(); }
    if (!okBindKey(code)) {
      c.msg = `${keyLabel(code)} is used by the game (pause, menus, sound). Pick another key, or Esc to cancel.`; c.msgT = 3.5;
      return sfx.blip();
    }
    let swapped = null;
    for (const q of ['p1', 'p2']) for (const b of ACTIONS_ORDER) if (BIND[q][b] === code && !(q === p && b === a)) swapped = [q, b];
    setBind(p, a, code);
    c.wait = false;
    c.msg = `${p.toUpperCase()} ${ACTION_NAMES[a]}: ${keyLabel(code)}` +
      (swapped ? `   ·   ${swapped[0].toUpperCase()} ${ACTION_NAMES[swapped[1]]} moved to ${keyLabel(BIND[swapped[0]][swapped[1]])}` : '');
    c.msgT = 3.5; sfx.lock();
  },
  ctlLayout() {
    return { cA: 170, cx: [500, 690], top: 166, gap: 44, cw: 170, ch: 36, btnY: 166 + 8 * 44 + 16, btnX: [395, 715], btnW: 280 };
  },
  clickControls(x, y) {
    const c = this.ctl, L = this.ctlLayout();
    if (c.wait) { c.wait = false; return sfx.blip(); }
    for (let r = 0; r < 8; r++) for (let k = 0; k < 2; k++) {
      const y0 = L.top + r * L.gap;
      if (Math.abs(x - L.cx[k]) <= L.cw / 2 && Math.abs(y - y0) <= L.ch / 2) { c.row = r; c.col = k; return this.activateControl(); }
    }
    for (let k = 0; k < 2; k++) if (Math.abs(x - L.btnX[k]) <= L.btnW / 2 && Math.abs(y - L.btnY) <= 24) { c.row = 8; c.col = k; return this.activateControl(); }
  },
  drawControls() {
    const c = this.ctl, L = this.ctlLayout(), x0 = 110, y0 = 30, w = W - 220, h = H - 60;
    ctx.fillStyle = 'rgba(14,9,22,.9)'; ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3; ctx.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, h - 3);
    bigText('CONTROLS', 44, y0 + 40, '#ffd23c', '#140f19');
    smallText('Pick a key and press ENTER (or click it), then press the new key', W / 2, y0 + 78, 17, '#c9b8d6');
    smallText('ACTION', L.cA, L.top - 36, 20, '#aaa', 'left');
    smallText('PLAYER 1', L.cx[0], L.top - 36, 22, '#6aa8ff');
    smallText('PLAYER 2', L.cx[1], L.top - 36, 22, '#ff7b74');
    const blink = 0.55 + 0.45 * Math.sin(this.t * 8);
    ACTIONS_ORDER.forEach((a, r) => {
      const y = L.top + r * L.gap;
      ctx.fillStyle = r % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.07)';
      ctx.fillRect(L.cA - 14, y - 21, L.cx[1] + L.cw / 2 + 28 - L.cA, 42);
      smallText(ACTION_NAMES[a], L.cA, y, 22, a === 'special' ? '#ffd23c' : '#fff', 'left');
      ['p1', 'p2'].forEach((p, k) => {
        const sel = c.row === r && c.col === k, cx = L.cx[k];
        if (sel) {
          ctx.fillStyle = c.wait ? `rgba(255,210,60,${0.25 * blink})` : 'rgba(255,210,60,.12)';
          ctx.fillRect(cx - L.cw / 2, y - L.ch / 2, L.cw, L.ch);
          ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2; ctx.strokeRect(cx - L.cw / 2, y - L.ch / 2, L.cw, L.ch);
        }
        if (sel && c.wait) smallText('PRESS A KEY', cx, y, 19, '#ffd23c', 'center', blink);
        else keycaps(keyLabel(BIND[p][a]), cx, y, 1);
      });
    });
    ['RESET TO DEFAULT', 'BACK'].forEach((label, k) => {
      const sel = c.row === 8 && c.col === k, bx = L.btnX[k] - L.btnW / 2;
      ctx.fillStyle = sel ? 'rgba(255,210,60,.18)' : 'rgba(255,255,255,.06)'; ctx.fillRect(bx, L.btnY - 22, L.btnW, 44);
      ctx.strokeStyle = sel ? '#ffd23c' : 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.strokeRect(bx, L.btnY - 22, L.btnW, 44);
      smallText(label, L.btnX[k], L.btnY, 22, sel ? '#ffd23c' : '#fff');
    });
    // right column: keys that never change
    const mx = 870;
    smallText('ALWAYS', mx, L.top - 36, 22, '#ffd23c', 'left');
    [['Pause', 'Esc / P'], ['Quit (when paused)', 'Q'], ['Fight guide', 'Tab'], ['Sound / music', 'M / N'], ['Menus', 'Arrows · Enter · Esc']]
      .forEach(([n, k], i) => { smallText(n, mx, L.top + i * 46 - 8, 19, '#fff', 'left'); smallText(k, mx, L.top + i * 46 + 13, 16, '#c9b8d6', 'left'); });
    smallText('Keys are saved in this browser.', mx, L.top + 5 * 46 + 4, 16, '#9d8fae', 'left');
    smallText('1 PLAYER uses the Player 1 keys.', mx, L.top + 5 * 46 + 28, 16, '#9d8fae', 'left');
    smallText('GAMEPAD:  stick / d-pad move · A jump · X punch · Y kick · B special · bumpers block · START pause', W / 2, y0 + h - 70, 17, '#7fe9ff');
    if (c.msgT > 0) smallText(c.msg, W / 2, y0 + h - 34, 20, '#ffd23c', 'center', Math.min(1, c.msgT));
    else smallText(c.wait ? 'Press the new key  ·  Esc cancels' : '↑ ↓ ← → choose  ·  ENTER change  ·  ESC back', W / 2, y0 + h - 34, 20, '#ddd');
  },

  updateSelect(dt) {
    const s = this.sel, n = ROSTER.length, has = k => pressed.has(k);
    const p1L = has('KeyA') || (!this.twoP && has('ArrowLeft')), p1R = has('KeyD') || (!this.twoP && has('ArrowRight'));
    const p1OK = has('KeyZ') || has('Space') || (!this.twoP && (has('KeyJ') || has('Enter'))) || (this.twoP && has('Enter') && !s.lock[0]);
    const p1Back = has('KeyX') || has('Escape');
    rollRandom(s, dt);
    if (!s.lock[0]) {
      const p1U = has('KeyW') || (!this.twoP && has('ArrowUp')), p1D = has('KeyS') || (!this.twoP && has('ArrowDown'));
      if (moveCursor(s, 0, p1L, p1R, p1U, p1D)) sfx.blip();
      if (p1OK) { lockRandom(s, 0); s.lock[0] = true; sfx.lock(); if (!this.twoP) { s.roll = 0.9; s.rollT = 0; } }
      if (SOLO_PICK.includes(this.mode)) { if (p1OK) s.doneT = 0; }
      if (this.mode !== 'story' && p1Back && !(this.twoP && s.lock[1])) { this.toTitle(); return; }
    } else if (p1Back) { s.lock[0] = false; s.doneT = 0; if (!this.twoP) s.lock[1] = false; sfx.blip(); }

    if (SOLO_PICK.includes(this.mode)) {
      if (s.lock[0]) { s.doneT += dt; if (s.doneT > 0.7) ({ story: () => this.startStory(s.c[0]), survival: () => this.startSurvival(s.c[0]), arcade: () => this.startArcade(s.c[0]), tourney: () => this.startTourney(s.c[0]), timeatk: () => this.startTimeAttack(s.c[0]), horde: () => this.startHorde(s.c[0]) })[this.mode](); }
      return;
    }
    if (this.twoP) {
      if (!s.lock[1]) {
        if (moveCursor(s, 1, has('ArrowLeft'), has('ArrowRight'), has('ArrowUp'), has('ArrowDown'))) sfx.blip();
        if (has('KeyJ') || (has('Enter') && s.lock[0] && !p1OK)) { lockRandom(s, 1); s.lock[1] = true; sfx.lock(); }
      } else if (has('KeyK')) { s.lock[1] = false; s.doneT = 0; sfx.blip(); }
    } else if (s.lock[0] && !s.lock[1]) {
      // CPU roulette
      s.roll -= dt; s.rollT -= dt;
      if (s.rollT <= 0) { s.rollT = 0.07; s.c[1] = Math.floor(Math.random() * n); sfx.blip(); }
      if (s.roll <= 0) {
        do { s.c[1] = Math.floor(Math.random() * n); } while (s.c[1] === s.c[0]);
        s.lock[1] = true; sfx.lock();
      }
    }
    if (s.lock[0] && s.lock[1]) { s.doneT += dt; if (s.doneT > 0.7) this.openStage(); }
  },

  updateStage() {
    const has = k => pressed.has(k), n = visibleStages().length + 1;      // + the RANDOM tile
    if (has('KeyA') || has('ArrowLeft') || anyPadPressed('left')) { this.stageSel = (this.stageSel + n - 1) % n; sfx.blip(); }
    if (has('KeyD') || has('ArrowRight') || anyPadPressed('right')) { this.stageSel = (this.stageSel + 1) % n; sfx.blip(); }
    const per = stagePer(n);
    if ((has('KeyW') || has('ArrowUp') || anyPadPressed('up')) && this.stageSel >= per) { this.stageSel -= per; sfx.blip(); }
    if ((has('KeyS') || has('ArrowDown') || anyPadPressed('down')) && this.stageSel + per < n) { this.stageSel += per; sfx.blip(); }
    if (CONFIRM_KEYS.some(has) || anyPadPressed('punch')) { sfx.select(); this.startMatch(); }
    else if (has('KeyX') || has('KeyK') || has('Escape') || anyPadPressed('special')) {
      sfx.blip();
      if (this.mode === 'rumble') this.openRumbleSelect(); else this.openSelect(this.twoP, this.mode === 'training' || this.mode === 'crazy' ? this.mode : 'vs');
    }
  },

  updateFight(dt) {
    if (net.role) {
      // online: menus never freeze the fight for everyone else
      const esc = pressed.has('Escape') || pressed.has('KeyP') || pressed.has('T_pause');
      if (net.role === 'host' && this.phase === 'over' && this.phaseT > 1 && !this.paused) {
        if ([...CONFIRM_KEYS, 'T_punch'].some(k => pressed.has(k))) return net.startGame();
        if (esc || pressed.has('T_block')) return net.backToLobby();
      } else if (esc) { this.paused = !this.paused; this.showGuide = false; sfx.blip(); }
      if (pressed.has('Tab') && !this.paused) this.showGuide = !this.showGuide;
      if (this.paused && (pressed.has('KeyQ') || pressed.has('T_block'))) return net.leave();
      if (net.role === 'client') return this.updateNetClient(dt);
    } else {
      if (pressed.has('Escape') || pressed.has('KeyP') || pressed.has('T_pause') || anyPadPressed('start')) {
        if (this.phase !== 'over') { this.paused = !this.paused; this.showGuide = false; music.duck(this.paused); sfx.blip(); }
      }
      if (pressed.has('Tab') && !this.paused) { this.showGuide = !this.showGuide; sfx.blip(); }
      if (this.paused) {
        if (pressed.has('KeyQ') || pressed.has('T_block')) this.toTitle();
        return;
      }
      if (this.showGuide) return;          // the guide overlay freezes the fight
      if (this.mode === 'training' && pressed.has('KeyR')) { this.dummyMode = ((this.dummyMode || 0) + 1) % 3; sfx.blip(); }
    }
    if (net.role) { /* host: no story/rematch handling here */ }
    else if (this.phase === 'over' && this.phaseT > 1 && this.mode === 'story') {
      const ok = [...CONFIRM_KEYS, 'T_punch'].some(k => pressed.has(k));
      if (this.champ === this.p1) { if (ok || this.phaseT > 3) return this.storyWon(); }
      else {
        if (ok) { this.story.continues++; return this.startStoryFight(this.story.chapter); }
        if (pressed.has('Escape') || pressed.has('KeyQ') || pressed.has('T_block')) return this.toTitle();
      }
    } else if (this.phase === 'over' && this.phaseT > 1 && this.mode === 'arcade') {
      const ok = [...CONFIRM_KEYS, 'T_punch'].some(k => pressed.has(k)), a = this.arc;
      if (this.champ === this.p1) {
        if (a.done) { if (ok) return this.toTitle(); }
        else if (ok || this.phaseT > 3.2) return this.arcadeFight();
      } else {
        if (ok) { a.cont++; a.score = Math.floor(a.score * 0.75); return this.arcadeFight(); }   // continuing costs a quarter of your score
        if (pressed.has('Escape') || pressed.has('KeyQ') || pressed.has('T_block')) return this.arcadeGiveUp();
      }
    } else if (this.phase === 'over' && this.phaseT > 1 && this.mode === 'tourney') {
      const ok = [...CONFIRM_KEYS, 'T_punch'].some(k => pressed.has(k));
      if (ok || (this.champ === this.p1 && this.phaseT > 2.6)) return this.openBracket();
      if (pressed.has('Escape') || pressed.has('KeyQ') || pressed.has('T_block')) return this.toTitle();
    } else if (this.phase === 'over' && this.phaseT > 1 && this.mode === 'timeatk') {
      const ok = [...CONFIRM_KEYS, 'T_punch'].some(k => pressed.has(k)), ta = this.ta;
      if (this.champ === this.p1 && !ta.done) { if (ok || this.phaseT > 2.4) return this.taFight(); }
      else {
        if (ok) return this.startTimeAttack(ta.char);
        if (pressed.has('KeyS') || pressed.has('T_kick')) return this.openSelect(false, 'timeatk');
        if (pressed.has('Escape') || pressed.has('KeyQ') || pressed.has('T_block')) return this.toTitle();
      }
    } else if (this.phase === 'over' && this.phaseT > 1 && this.mode === 'horde') {
      if ([...CONFIRM_KEYS, 'T_punch'].some(k => pressed.has(k))) return this.startHorde(this.horde.char);
      if (pressed.has('KeyS') || pressed.has('T_kick')) return this.openSelect(false, 'horde');
      if (pressed.has('Escape') || pressed.has('KeyQ') || pressed.has('T_block')) return this.toTitle();
    } else if (this.phase === 'over' && this.phaseT > 1 && this.mode === 'survival') {
      const ok = [...CONFIRM_KEYS, 'T_punch'].some(k => pressed.has(k));
      if (this.champ === this.p1) { if (ok || this.phaseT > 2.6) return this.survivalFight(); }
      else {
        if (ok) return this.startSurvival(this.surv.char);
        if (pressed.has('KeyS') || pressed.has('T_kick')) return this.openSelect(false, 'survival');
        if (pressed.has('Escape') || pressed.has('KeyQ') || pressed.has('T_block')) return this.toTitle();
      }
    } else if (this.phase === 'over' && this.phaseT > 1) {
      if ([...CONFIRM_KEYS, 'T_punch'].some(k => pressed.has(k))) return this.startMatch();
      if (pressed.has('KeyS') || pressed.has('T_kick')) return this.mode === 'rumble' ? this.openRumbleSelect() : this.openSelect(this.twoP, this.mode === 'crazy' ? 'crazy' : 'vs');
      if (pressed.has('Escape') || pressed.has('KeyQ') || pressed.has('T_block')) return this.toTitle();
    }

    this.tickEffects(dt);

    // presses made during a freeze are kept and used on the next live frame
    for (const k of pressed) this.buffer.add(k);
    if (this.superT > 0) { this.superT -= dt; return; }   // special-move freeze frame
    if (this.freeze > 0) { this.freeze -= dt; return; }
    if (this.slow > 0) { this.slow -= dt; dt *= 0.3; }
    if (this.crazy === 'turbo') dt *= 1.4;
    if (this.crazy === 'slowmo') dt *= 0.6;
    for (const k of this.buffer) pressed.add(k);
    this.buffer.clear();

    this.phaseT += dt;
    const F = this.live();
    const inputs = F.map(f => this.phase === 'fight' ? this.inputFor(f, dt) : NO_INPUT);
    if (this.phase === 'fight') {
      const before = Math.ceil(this.timer);
      this.timer -= dt;
      if (Math.ceil(this.timer) < before && before <= 10 && this.timer > 0) sfx.tick();
      if (this.timer <= 0) {
        this.timer = 0; this.phase = 'ko'; this.phaseT = 0; this.koText = 'TIME!';
        const ranked = F.filter(f => f.hp > 0).sort((a, b) => b.hp - a.hp);
        this.koWinner = ranked.length && (ranked.length === 1 || ranked[0].hp > ranked[1].hp) ? ranked[0] : null;
        if (this.teamMode === 'team' || this.teamMode === 'wrestle') {   // time out: the team with more health left wins
          const sum = t => (this.teamMode === 'wrestle' ? this.fighters.filter(f => !f.elim) : F).filter(f => f.team === t && f.hp > 0).reduce((a, f) => a + f.hp, 0);
          const a = sum(0), b = sum(1);
          this.koWinner = a === b ? null : ranked.find(f => f.team === (a > b ? 0 : 1)) || null;
        }
        if (this.rule === 'raid') this.koWinner = F.find(f => f.boss) || null;     // time up: the Void King survives
        if (this.rule === 'lives' || this.rule === 'koth') {
          const key = f => this.rule === 'koth' ? f.pts : f.lives * 1000 + Math.max(0, f.hp);
          const rk = [...F].sort((a, b) => key(b) - key(a));
          this.koWinner = rk.length && (rk.length === 1 || key(rk[0]) > key(rk[1])) ? rk[0] : null;
        }
        sfx.bell();
      }
    } else if (this.phase === 'intro') {
      if (this.phaseT >= 1.1 && this.phaseT - dt < 1.1) sfx.fight();
      if (this.phaseT > 1.8) { this.phase = 'fight'; this.phaseT = 0; }
    } else if (this.phase === 'ko' && this.phaseT > 2.6) {
      this.endRound();
      return;
    }

    F.forEach((f, i) => f.update(dt, inputs[i], this.targetOf(f)));
    for (const a of F) for (const d of F) if (a !== d) tryHit(a, d);
    if (this.teamMode === 'team' && this.phase === 'fight') this.updateRevive(F, dt);
    if (this.teamMode === 'wrestle' && (this.phase === 'fight' || this.phase === 'ko')) this.updateWrestle(F, dt, inputs);
    if (this.rule && this.phase === 'fight') this.updateRules(F, dt);
    if (this.mode === 'horde' && this.phase === 'fight') this.updateHorde(dt);
    if (this.mode === 'timeatk' && this.phase === 'fight') this.ta.time += dt;
    if (this.crazy === 'frenzy' && this.phase === 'fight') for (const f of F) f.meter = 100;
    if (this.crazy === 'regen' && this.phase === 'fight') for (const f of F) if (f.hp > 0 && !f.downed) { f.hp = Math.min(100, f.hp + 3.5 * dt); f.trail = Math.max(f.trail, f.hp); }
    if (this.crazy === 'swap' && this.phase === 'fight' && (this.swapT -= dt) <= 0) {
      this.swapT = 5;
      const L = F.filter(f => !f.out && f.hp > 0);
      if (L.length >= 2) {
        const xs = L.map(f => f.x);
        L.forEach((f, i) => { this.poof(f.skel.hip); f.x = xs[(i + 1) % xs.length]; f.f = -f.f; f.skel = skeleton(f.pose, f.x, f.air, f.f, f.sc); });
        sfx.poof(); this.say('SWITCH!');
      }
    }
    if (this.mode === 'training' && this.phase === 'fight') this.updateTraining(dt);
    this.updateProjs(dt);

    // keep fighters from overlapping
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
      const a = F[i], b = F[j];
      if (a.downed || b.downed || a.alpha < 1 || b.alpha < 1 || !isFoe(a, b)) continue;   // partners pass through each other
      const dx = b.x - a.x, min = 36 * (a.sc + b.sc);
      if (Math.abs(dx) < min && Math.abs(a.air - b.air) < 80) {
        const push = (min - Math.abs(dx)) / 2 * (Math.sign(dx) || (i % 2 ? 1 : -1));
        a.x = clamp(a.x - push, 60, W - 60); b.x = clamp(b.x + push, 60, W - 60);
      }
    }
    for (const f of F) f.trail = f.trail > f.hp ? Math.max(f.hp, f.trail - dt * 40 * (f.state === 'hurt' ? 0 : 1)) : f.hp;
    if (this.phase === 'ko' && this.koWinner && this.phaseT > 1.2 && this.koWinner.canAct) this.koWinner.state = 'win';
  },

  // particles, pop-ups, snow, shake: these run in real time (also on online clients)
  tickEffects(dt) {
    for (const e of this.effects) e.t += dt;
    this.effects = this.effects.filter(e => e.t < e.dur);
    for (const p of this.parts) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= Math.exp(-dt * 3); }
    this.parts = this.parts.filter(p => p.t < p.life && p.y < GROUND + 4);
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter(p => p.t < 1.1);
    for (const c of this.callouts) c.t += dt;
    this.callouts = this.callouts.filter(c => c.t < 1.2);
    const boss = this.p2 && this.p2.boss ? this.p2 : null;
    if (boss && boss.enraged && boss.alpha > 0.5 && Math.random() < 0.5) {
      const s = boss.skel;
      this.part({ x: s.hip[0] + (Math.random() - 0.5) * 70, y: s.hip[1] - Math.random() * 120, vx: 0, vy: -60 - Math.random() * 60, life: 0.6, color: Math.random() < 0.5 ? '#ff2a5a' : '#ff8a3d', shape: 'dot', r: 3 + Math.random() * 3, g: -100 });
    }
    // the defeated boss dissolves into the void
    if (boss && this.koWinner === this.p1 && (this.phase === 'ko' || this.phase === 'over') && boss.hp <= 0) {
      const k = this.phase === 'over' ? 1 : clamp((this.phaseT - 0.6) / 1.4, 0, 1);
      boss.alpha = 1 - k;
      if (k > 0 && k < 1 && Math.random() < 0.9) {
        const s = boss.skel, src = s[['head', 'neck', 'hip', 'fk', 'bk', 'fe', 'be'][Math.floor(Math.random() * 7)]];
        this.part({ x: src[0], y: src[1], vx: (Math.random() - 0.5) * 300, vy: -100 - Math.random() * 300, life: 0.9, color: Math.random() < 0.5 ? '#b44cff' : '#ffffff', shape: 'dot', r: 3 + Math.random() * 4, g: -50 });
      }
    }
    for (const f of this.flakes) {
      const sw = this.stage.fx === 'petals' || this.stage.fx === 'leaves' || this.stage.fx === 'feathers' ? 60 : this.stage.fx === 'fireflies' ? 45 : this.stage.fx === 'rain' ? 0 : 20;
      f.y += f.v * dt; f.x += ((f.vx || 0) + Math.sin(this.t * 1.5 + f.ph) * sw) * dt;
      if (f.y > H + 10) { f.y = -8; f.x = Math.random() * (W + 200); } else if (f.y < -10) { f.y = H + 8; f.x = Math.random() * W; }
      if (f.x > W + 20) { f.x = -15; f.y = Math.random() * H; } else if (f.x < -40) f.x = W + 15;
    }
    this.shakeAmt *= Math.exp(-dt * 10);
    this.flash = Math.max(0, this.flash - dt * 3);
  },

  // ----- draw -----
  draw() {
    ctx.clearRect(0, 0, W, H);
    this.drawMain();
    if (isTouch) this.drawTouchOverlay();
  },

  touchBack() {
    const sc = this.screen;
    if (sc === 'online') return net.view === 'code' || net.view === 'unavailable' || net.view === 'p2pwait';
    return ['select', 'stage', 'rsetup', 'rselect', 'controls', 'bracket'].includes(sc);
  },

  // touch music button: top-right on every menu, and on the pause screen during a fight
  musicBtn() {
    if (this.screen === 'loading' || (this.screen === 'online' && net.view === 'code')) return null;
    if (this.screen === 'fight' && !this.paused) return null;
    return [W - 184, 12, 170, 52];
  },

  drawTouchOverlay() {
    const mb = this.musicBtn();
    if (mb) {
      ctx.fillStyle = 'rgba(14,9,22,.85)'; ctx.fillRect(...mb);
      ctx.strokeStyle = musicOn ? '#ffd23c' : '#888'; ctx.lineWidth = 3; ctx.strokeRect(...mb);
      smallText(musicOn ? '♪ MUSIC ON' : '♪ MUSIC OFF', mb[0] + mb[2] / 2, mb[1] + 26, 24, musicOn ? '#ffd23c' : '#aaa');
    }
    if (this.touchBack()) {
      ctx.fillStyle = 'rgba(14,9,22,.85)'; ctx.fillRect(14, 12, 150, 52);
      ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3; ctx.strokeRect(14, 12, 150, 52);
      smallText('◀ BACK', 89, 38, 26, '#ffd23c');
    }
    const hint = { select: 'TAP A FIGHTER TO PICK', rselect: 'TAP A FIGHTER TO PICK', stage: 'TAP A STAGE TO FIGHT THERE',
      rsetup: 'TAP A ROW TO CHANGE IT  ·  TAP START TO BEGIN', online: net.view === 'lobby' ? 'TAP A ROW TO CHANGE IT' : null }[this.screen];
    if (hint) { ctx.fillStyle = 'rgba(14,9,22,.94)'; ctx.fillRect(0, H - 44, W, 44); smallText(hint, W / 2, H - 22, 22, '#ffd23c'); }
  },

  drawMain() {
    if (this.screen === 'loading') return this.drawLoading();
    if (this.screen === 'title') return this.drawTitle();
    if (this.screen === 'controls') return this.drawControls();
    if (this.screen === 'select') return this.drawSelect();
    if (this.screen === 'stage') return this.drawStage();
    if (this.screen === 'story') return this.drawScene();
    if (this.screen === 'online') return net.drawScreen();
    if (this.screen === 'rsetup') return this.drawRumbleSetup();
    if (this.screen === 'rselect') return this.drawRumbleSelect();
    if (this.screen === 'bracket') return this.drawBracket();
    this.drawFight();
  },

  // Story cutscene: stage backdrop, character portraits, chapter map, typewriter text box.
  drawScene() {
    const sc = this.scene, line = this.sceneLine(), st = this.story;
    const bg = line.bg || sc.bg, right = line.right !== undefined ? line.right : sc.right;
    ctx.drawImage(bg.bg, 40, 40, W, H, 0, 0, W, H);
    ctx.fillStyle = 'rgba(8,4,14,.45)'; ctx.fillRect(0, 0, W, H);
    const me = sc.left, sp = line.sp;
    if (line.lineup) {
      const n = ROSTER.length, step = Math.min(180, 1080 / (n - 1)), x0 = W / 2 - step * (n - 1) / 2;
      ROSTER.forEach((c, i) => drawPreview(c, false, x0 + i * step, 540, n > 6 ? Math.min(0.85, step / 75) : 1.05, i < n / 2 ? 1 : -1, this.t + i * 0.3, c === me ? 'victory' : 'stance'));
    } else {
      if (me) drawPreview(me, false, 270, 545, 1.5, 1, this.t, sp === 'p' ? 'victory' : 'stance', { alpha: sp === 'p' || sp === 'n' ? 1 : 0.55 });
      if (right) {
        const isBoss = !!right.boss, possessed = !isBoss && sc.rightPossessed;
        drawPreview(right, !isBoss && st && right === ROSTER[st.char], isBoss ? 1060 : 1010, 545, isBoss ? 1.3 : 1.5, -1, this.t + 1, 'stance',
          { possessed, alpha: sp === 'o' || sp === 'b' || sp === 'n' ? 1 : 0.55 });
      }
    }
    // chapter map
    if (sc.progress && st) {
      const n = STORY.chapters.length + 1, sp = Math.min(110, 1000 / (n - 1)), x0 = W / 2 - (n - 1) * sp / 2;
      ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x0, 46); ctx.lineTo(x0 + (n - 1) * sp, 46); ctx.stroke();
      for (let i = 0; i < n; i++) {
        const x = x0 + i * sp, boss = i === n - 1;
        const done = i < st.chapter || (i === st.chapter && sc.justCleared), cur = i === st.chapter && !sc.justCleared;
        ctx.beginPath(); ctx.arc(x, 46, boss ? 20 : 15, 0, Math.PI * 2);
        ctx.fillStyle = done ? '#7dff8a' : cur ? '#ffd23c' : 'rgba(30,20,40,.9)'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = boss ? '#ff3cd2' : '#fff'; ctx.stroke();
        smallText(boss ? '♛' : String(i + 1), x, 47, boss ? 22 : 17, done || cur ? '#140f19' : '#fff');
        if (!boss && st.opps[i] !== undefined) smallText(ROSTER[st.opps[i]].name, x, 80, 13, done ? '#7dff8a' : '#c9b8d6');
        if (boss) smallText('VOID KING', x, 80, 13, '#ff9ce6');
      }
    }
    // text box
    if (line.card) {
      const shown = line.text.slice(0, Math.floor(sc.t * 45)), total = wrapText(line.text, 1000, `52px ${FONT}`).length;
      ctx.fillStyle = 'rgba(8,4,14,.6)'; ctx.fillRect(0, 300 - total * 31 - 30, W, total * 62);
      wrapText(shown, 1000, `52px ${FONT}`).forEach((l, i) => bigText(l, 52, 300 + i * 62 - (total - 1) * 31, '#ffd23c', '#140f19'));
    } else {
      const bx = 80, by = 560, bw = W - 160, bh = 135;
      panel(bx, by, bw, bh, sp === 'b' ? '#ff3cd2' : sp === 'o' ? '#b44cff' : sp === 'p' ? '#2d78f0' : 'rgba(255,255,255,.3)');
      const name = sp === 'p' ? me.name : sp === 'o' ? `${right.name}${sc.rightPossessed ? ' (POSSESSED)' : ''}` : sp === 'b' ? 'VOID KING' : '';
      if (name) {
        const col = sp === 'b' ? '#ff3cd2' : sp === 'o' ? (sc.rightPossessed ? '#d68cff' : right.color) : me.color;
        ctx.font = `22px ${FONT}`;
        ctx.fillStyle = col; ctx.fillRect(bx + 20, by - 18, ctx.measureText(name).width + 26, 34);
        smallText(name, bx + 32, by - 1, 22, '#fff', 'left');
      }
      const shown = line.text.slice(0, Math.floor(sc.t * 45));
      const lines = wrapText(shown, bw - 60, `24px ${FONT}`);
      lines.forEach((l, i) => smallText(l, bx + 30, by + 42 + i * 32, 24, sp === 'n' ? '#e8e0f0' : '#fff', 'left'));
    }
    const doneTyping = sc.t * 45 >= line.text.length;
    smallText(doneTyping ? 'Z / ENTER / TAP: next   ·   ESC: skip scene' : 'Z / ENTER / TAP: show all', W - 90, H - 12, 15, '#c9b8d6', 'right', doneTyping ? 0.7 + 0.3 * Math.sin(this.t * 5) : 0.6);
  },

  drawLoading() {
    const dur = video.duration || 12, prog = Math.min(1, (video.currentTime || 0) / dur);
    const g = ctx.createLinearGradient(0, H - 130, 0, H);
    g.addColorStop(0, 'rgba(10,6,16,0)'); g.addColorStop(1, 'rgba(10,6,16,.85)');
    ctx.fillStyle = g; ctx.fillRect(0, H - 130, W, 130);
    const bx = 340, bw = 600, by = H - 52;
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = '#ffd23c'; ctx.fillRect(bx, by, bw * prog, 10);
    smallText(prog < 1 ? `LOADING… ${Math.floor(prog * 100)}%` : 'READY', W / 2, by - 22, 26);
    smallText('PRESS ANY KEY OR TAP TO SKIP', W - 30, H - 26, 18, '#ddd', 'right', 0.6 + 0.4 * Math.sin(this.t * 4));
    smallText('STICKMAN SHOWDOWN', 30, H - 26, 20, '#fff', 'left', 0.85);
  },

  drawTitle() {
    if (video.readyState < 2 || video.error) ctx.drawImage(STAGES[0].bg, 40, 40, W, H, 0, 0, W, H);
    // roster parade along the bottom
    ROSTER.forEach((c, i) => drawPreview(c, false, 130 + i * 204, 705, 0.5, i < 3 ? 1 : -1, this.t + i * 0.4));
    bigText('STICKMAN', 96, 92, '#ffd23c', '#7a1414');
    bigText('SHOWDOWN', 96, 182, '#ffffff', '#1d3c8f');
    this.menuRects = [];
    MENU.forEach((m, i) => {
      const y = 228 + i * 23, sel = i === this.menuSel;
      const label = m === 'VS DIFFICULTY' ? `VS DIFFICULTY:  ◀ ${DIFF_NAMES[this.diff]} ▶` : m === 'STORY MODE' && save.cleared.length ? 'STORY MODE  ★'
        : m === 'SURVIVAL' && save.survBest ? `SURVIVAL  (BEST ${save.survBest})` : m === 'ARCADE' && save.arcBest ? `ARCADE  (BEST ${save.arcBest})`
        : m === 'TOURNAMENT' && save.tourWins ? `TOURNAMENT  (${save.tourWins} 🏆)` : m === 'TIME ATTACK' && save.taBest ? `TIME ATTACK  (BEST ${fmtTime(save.taBest)})`
        : m === 'HORDE' && save.hordeBest ? `HORDE  (BEST ${save.hordeBest})` : m;
      const col = { 'STORY MODE': '#ffb3f0', 'ARCADE': '#ffe082', 'TOURNAMENT': '#90caf9', 'TIME ATTACK': '#80deea', 'CRAZY BATTLE': '#ff9ce6', 'CRAZY 2 PLAYERS': '#ff9ce6', 'HORDE': '#b388ff', 'ROYAL RUMBLE': '#ffb27a', 'SURVIVAL': '#ff8a80', 'TRAINING': '#b9f6ca', 'ONLINE': '#7fe9ff' }[m] || '#ffffff';
      if (sel) { ctx.fillStyle = 'rgba(255,210,60,.18)'; ctx.fillRect(W / 2 - 280, y - 11, 560, 23); }
      bigText(label, sel ? 22 : 19, y, sel ? '#ffd23c' : col, '#140f19');
      this.menuRects.push([W / 2 - 280, y - 11, 560, 23]);
    });
    const badge = save.cleared.length ? `★ Story cleared with ${save.cleared.join(', ')}   ·   ` : '';
    smallText(`${badge}↑ ↓ choose · ENTER select · click / tap   ·   M sound · N music`, W / 2, 578, 17, '#ddd');
    if (this.toast) smallText(this.toast.text, W / 2, 300, 22, '#ffd23c', 'center', Math.min(1, (1.4 - this.toast.t) / 0.3));
  },

  // Full control guide panel: used by the Controls menu, the pause screen and the TAB overlay.
  drawGuide(title, footer) {
    const x0 = 110, y0 = 30, w = W - 220, h = H - 60;
    ctx.fillStyle = 'rgba(14,9,22,.88)'; ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 3; ctx.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, h - 3);
    bigText(title, 50, y0 + 46, '#ffd23c', '#140f19');
    const cA = x0 + 50, c1 = x0 + 300, c2 = x0 + 470, top = y0 + 110;
    const fightCPU = this.screen === 'fight' && !this.twoP;
    smallText('ACTION', cA, top, 20, '#aaa', 'left');
    smallText(fightCPU ? 'YOU' : 'PLAYER 1', c1, top, 22, '#6aa8ff');
    smallText('PLAYER 2', c2, top, 22, '#ff7b74', 'center', fightCPU ? 0.5 : 1);
    GUIDE.rows.forEach(([act, k1, k2], i) => {
      const y = top + 46 + i * 47;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.07)';
      ctx.fillRect(cA - 14, y - 21, 560, 42);
      smallText(act, cA, y, 23, act === 'Special' ? '#ffd23c' : '#fff', 'left');
      keycaps(k1, c1, y, 1); keycaps(k2, c2, y, fightCPU ? 0.5 : 1);
    });
    const mx = x0 + 640;
    smallText('MOVES', mx, top, 22, '#ffd23c', 'left');
    GUIDE.moves.forEach(([name, how], i) => {
      const y = top + 42 + i * 48;
      smallText(name, mx, y - 10, 22, '#fff', 'left');
      smallText(how, mx, y + 13, 17, '#c9b8d6', 'left');
    });
    if (this.screen === 'fight') {
      const names = [...new Set(this.fighters.map(f => `${f.char.name}: ${f.char.spName}`))].join('   ·   ');
      smallText(names, W / 2, y0 + h - 100, this.fighters.length > 2 ? 16 : 20, '#ffd23c');
    } else {
      smallText('GAMEPAD:  stick / d-pad move · A jump · X punch · Y kick · B special · bumpers block · START pause', W / 2, y0 + h - 100, 18, '#7fe9ff');
    }
    smallText('M: sound on/off   ·   N: music on/off   ·   TAB: guide during a fight', W / 2, y0 + h - 70, 19, '#c9b8d6');
    if (footer) smallText(footer, W / 2, y0 + h - 34, 24, '#ffd23c', 'center', 0.7 + 0.3 * Math.sin(this.t * 4));
  },

  cardRect(i) {
    const n = ROSTER.length, cols = selectCols(), rows = Math.ceil(n / cols);
    const w = (W - 2 * CARD.x0 - CARD.gap * (cols - 1)) / cols, h = rows > 1 ? 120 : CARD.h;
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
    const x0 = (W - (w * inRow + CARD.gap * (inRow - 1))) / 2;
    return [x0 + (i % cols) * (w + CARD.gap), (rows > 1 ? 84 : CARD.y) + row * (h + 8), w, h];
  },

  drawSelect() {
    const s = this.sel;
    ctx.fillStyle = 'rgba(10,6,16,.55)'; ctx.fillRect(0, 0, W, H);
    bigText('CHOOSE YOUR FIGHTER', 54, 52, '#ffd23c', '#140f19');
    ROSTER.forEach((c, i) => {
      const [x, y, w, h] = this.cardRect(i);
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(1, c.dark + 'aa');
      ctx.fillStyle = 'rgba(14,9,22,.85)'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      const hot = s.c[0] === i || s.c[1] === i;
      const nb = h < 150 ? 24 : 34;
      drawPreview(c, false, x + w / 2, y + h - nb - 8, Math.min(0.78, w / 150, (h - nb) / 250), 1, this.t + i * 0.5);
      ctx.fillStyle = 'rgba(14,9,22,.8)'; ctx.fillRect(x, y + h - nb, w, nb);
      smallText(c.name, x + w / 2, y + h - nb / 2, h < 150 ? 15 : w < 130 ? 18 : 22, '#fff');
    });
    // cursors
    drawRandBtn(s, this.t, ['#2d78f0', '#e63737']);
    const cursor = (who, idx, col, label, locked, off) => {
      if (s.rnd[who] && !locked) return;
      const [x, y, w, h] = this.cardRect(idx);
      ctx.strokeStyle = col; ctx.lineWidth = locked ? 6 : 4;
      const pulse = locked ? 0 : 2 * Math.sin(this.t * 8);
      ctx.strokeRect(x - 4 - off - pulse, y - 4 - off - pulse, w + 8 + 2 * (off + pulse), h + 8 + 2 * (off + pulse));
      ctx.fillStyle = col; const tw = Math.min(60, w - 10);
      const tx = who === 0 ? x - 4 - off : x + w + 4 + off - tw, ty = h < 150 ? y + 2 : y - 30 - off;
      ctx.fillRect(tx, ty, tw, h < 150 ? 22 : 26);
      smallText(locked ? `${label} ✓` : label, tx + tw / 2, ty + (h < 150 ? 11 : 13), h < 150 ? 15 : 18, '#fff');
    };
    const same = s.c[0] === s.c[1];
    if (this.mode === 'story') {
      cursor(0, s.c[0], '#2d78f0', 'YOU', s.lock[0], 0);
      this.drawInfo(0, 65, 352, 565, 300);
      // boss teaser
      const x = 650, y = 352, w = 565, h = 300;
      panel(x, y, w, h, '#b44cff');
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.drawImage(VOID_STAGE.bg, 300, 200, 700, 380, x, y, w, h);
      ctx.fillStyle = 'rgba(10,4,20,.45)'; ctx.fillRect(x, y, w, h);
      drawPreview(BOSS, false, x + 150, y + h - 20, 0.72, -1, this.t, 'stance', { silhouette: true });
      ctx.restore();
      smallText('STORY MODE', x + 300, y + 40, 34, '#ffb3f0', 'left');
      wrapText(`Free ${STORY.chapters.length} possessed friends — a new lineup every time — then face the VOID KING in his Rift.`, 240, `18px ${FONT}`)
        .forEach((l, i) => smallText(l, x + 300, y + 86 + i * 26, 18, '#fff', 'left'));
      smallText(`${STORY.chapters.length} CHAPTERS + BOSS`, x + 300, y + 200, 20, '#ffd23c', 'left');
      smallText('Lose a fight? Continue as often as you like.', x + 300, y + 232, 15, '#c9b8d6', 'left');
      smallText('A D W S choose · Z / ENTER start story · X / ESC back', W / 2, 690, 19, '#ddd');
      return;
    }
    if (this.mode === 'timeatk' || this.mode === 'horde') {
      const ta = this.mode === 'timeatk';
      cursor(0, s.c[0], '#2d78f0', 'YOU', s.lock[0], 0);
      this.drawInfo(0, 65, 352, 565, 300);
      const x = 650, y = 352, w = 565, h = 300;
      panel(x, y, w, h, ta ? '#26c6da' : '#7c4dff');
      smallText(ta ? 'TIME ATTACK' : 'HORDE', x + w / 2, y + 44, 38, ta ? '#80deea' : '#b388ff');
      (ta ? ['Beat 5 fighters in a row as fast as you can.', 'One round each — the clock never stops.', 'Lose once and you start over.', 'Your best time is saved.']
        : ['Endless shadow fighters attack from both sides!', 'Each knock-out heals you a little.', 'Every 6 knock-outs: a new, tougher wave.', 'How many can you defeat?'])
        .forEach((l, i) => smallText(l, x + w / 2, y + 100 + i * 32, 19, '#fff'));
      smallText(ta ? (save.taBest ? `BEST TIME: ${fmtTime(save.taBest)}` : 'NO RECORD YET') : (save.hordeBest ? `BEST: ${save.hordeBest} SHADOWS` : 'NO RECORD YET'), x + w / 2, y + 250, 26, '#ffd23c');
      smallText('A D W S choose · Z / ENTER start · X / ESC back', W / 2, 690, 19, '#ddd');
      return;
    }
    if (this.mode === 'arcade' || this.mode === 'tourney') {
      const arc = this.mode === 'arcade';
      cursor(0, s.c[0], '#2d78f0', 'YOU', s.lock[0], 0);
      this.drawInfo(0, 65, 352, 565, 300);
      const x = 650, y = 352, w = 565, h = 300;
      panel(x, y, w, h, arc ? '#ffca28' : '#42a5f5');
      smallText(arc ? 'ARCADE' : 'TOURNAMENT', x + w / 2, y + 44, 38, arc ? '#ffe082' : '#90caf9');
      (arc ? ['Beat 6 fighters in a row, best of 3 rounds each.', 'They get tougher: EASY, then NORMAL, then HARD.', 'Then face the VOID KING himself!', 'Score points — fast wins and perfects score more.']
        : ['Pick a bracket: 4, 8, 10, 12 or 16 fighters.', 'Odd sizes get BYEs — lucky draws skip round 1.', 'Each match is best of 3 rounds.', 'Lose once and you are out of the tournament.'])
        .forEach((l, i) => smallText(l, x + w / 2, y + 100 + i * 32, 19, '#fff'));
      smallText(arc ? (save.arcBest ? `BEST SCORE: ${save.arcBest}` : 'NO RECORD YET') : (save.tourWins ? `TOURNAMENTS WON: ${save.tourWins}` : 'NO TROPHIES YET'), x + w / 2, y + 250, 26, '#ffd23c');
      smallText('A D W S choose · Z / ENTER start · X / ESC back', W / 2, 690, 19, '#ddd');
      return;
    }
    if (this.mode === 'survival') {
      cursor(0, s.c[0], '#2d78f0', 'YOU', s.lock[0], 0);
      this.drawInfo(0, 65, 352, 565, 300);
      const x = 650, y = 352, w = 565, h = 300;
      panel(x, y, w, h, '#ff5252');
      smallText('SURVIVAL', x + w / 2, y + 44, 38, '#ff8a80');
      ['Fight one CPU after another — how long can you last?', 'Health carries over: +30 after every win.',
        'Foes get tougher: EASY, then NORMAL, then HARD.', 'One loss and the run is over.']
        .forEach((l, i) => smallText(l, x + w / 2, y + 100 + i * 32, 19, '#fff'));
      smallText(save.survBest ? `YOUR BEST: ${save.survBest} FOES` : 'NO RECORD YET', x + w / 2, y + 250, 26, '#ffd23c');
      smallText('A D W S choose · Z / ENTER start · X / ESC back', W / 2, 690, 19, '#ddd');
      return;
    }
    cursor(1, s.c[1], '#e63737', this.twoP ? 'P2' : this.mode === 'training' ? 'DUMMY' : 'CPU', s.lock[1], same ? 6 : 0);
    cursor(0, s.c[0], '#2d78f0', this.twoP ? 'P1' : 'YOU', s.lock[0], 0);
    // info panels
    this.drawInfo(0, 65, 352, 565, 300);
    this.drawInfo(1, 650, 352, 565, 300);
    const hint = this.twoP
      ? 'P1: A D W S choose · Z confirm · X back        P2: ← → ↑ ↓ choose · J confirm · K back'
      : 'A D W S choose · Z / ENTER confirm · X / ESC back   (CPU opponent picked at random)';
    smallText(hint, W / 2, 690, 19, '#ddd');
  },

  drawInfo(who, x, y, w, h) {
    const s = this.sel, c = ROSTER[s.c[who]], locked = s.lock[who];
    const rolling = who === 1 && !this.twoP && !locked;
    panel(x, y, w, h, who === 0 ? '#2d78f0' : '#e63737');
    const alt = who === 1 && s.c[0] === s.c[1];
    if (rolling && !s.lock[0]) {
      bigText('?', 120, y + h / 2, '#fff', '#140f19', 0.5, x + w / 2);
      smallText('CPU PICKS AFTER YOU', x + w / 2, y + h - 36, 22, '#c9b8d6');
      return;
    }
    drawPreview(c, alt, x + 110, y + h - 30, 1.0 / Math.max(1, c.sc * 0.95), who === 0 ? 1 : -1, this.t, locked ? 'victory' : 'stance');
    const tx = x + 225;
    smallText(c.name, tx, y + 36, 42, alt ? c.alt[0] : c.color, 'left');
    smallText(c.style.toUpperCase(), tx, y + 72, 19, '#c9b8d6', 'left');
    c.bars.forEach((v, i) => {
      const by = y + 106 + i * 28;
      smallText(BAR_NAMES[i], tx, by, 16, '#fff', 'left');
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = k < v ? (alt ? c.alt[0] : c.color) : 'rgba(255,255,255,.14)';
        ctx.fillRect(tx + 92 + k * 46, by - 8, 40, 16);
      }
    });
    smallText(`SPECIAL: ${c.spName}`, tx, y + 230, 20, '#ffd23c', 'left');
    smallText(c.spDesc, tx, y + 256, 15, '#ddd', 'left');
    if (locked) smallText('READY!', x + w - 16, y + 34, 24, '#7dff8a', 'right');
  },

  drawStage() {
    ctx.fillStyle = 'rgba(10,6,16,.6)'; ctx.fillRect(0, 0, W, H);
    bigText('CHOOSE A STAGE', 54, 70, '#ffd23c', '#140f19');
    this.stageRects = [];
    const stages = visibleStages(), list = [...stages, null], gap = 18, per = stagePer(list.length), rows = Math.ceil(list.length / per), tw = per === 9 ? 120 : per === 8 ? 136 : per === 6 ? 182 : per === 5 ? 214 : 250, th = tw * 9 / 16;
    list.forEach((st, i) => {
      const row = Math.floor(i / per), inRow = Math.min(per, list.length - row * per);
      const x = (W - (tw * inRow + gap * (inRow - 1))) / 2 + (i % per) * (tw + gap), y = (rows > 1 ? 112 : 170) + row * (th + (per >= 8 ? 40 : per === 6 ? 46 : 52)), sel = i === this.stageSel;
      if (!st) {                                   // RANDOM: flicks through the stages behind a big "?"
        const peek = stages[Math.floor(this.t * 6) % stages.length];
        ctx.drawImage(peek.bg, 40, 40, W, H, x, y, tw, th);
        ctx.fillStyle = sel ? 'rgba(30,10,50,.55)' : 'rgba(10,6,16,.72)'; ctx.fillRect(x, y, tw, th);
        bigText('?', Math.round(th * 0.75), y + th / 2, sel ? '#ffd23c' : '#ff9ce6', '#140f19', 1, x + tw / 2);
        st = { name: 'RANDOM' };
      } else {
        ctx.drawImage(st.bg, 40, 40, W, H, x, y, tw, th);
        if (!sel) { ctx.fillStyle = 'rgba(10,6,16,.45)'; ctx.fillRect(x, y, tw, th); }
      }
      ctx.strokeStyle = sel ? '#ffd23c' : 'rgba(255,255,255,.3)'; ctx.lineWidth = sel ? 6 : 2;
      ctx.strokeRect(x - (sel ? 3 : 0), y - (sel ? 3 : 0), tw + (sel ? 6 : 0), th + (sel ? 6 : 0));
      smallText(st.name, x + tw / 2, y + th + (per >= 8 ? 18 : 22), per === 9 ? (sel ? 16 : 13) : per === 8 ? (sel ? 18 : 15) : sel ? 24 : 19, sel ? '#ffd23c' : '#fff');
      if (st.secret) smallText('★ UNLOCKED', x + tw / 2, y + 14, per >= 8 ? 13 : 16, '#ffb3f0');
      this.stageRects.push([x, y, tw, th]);
    });
    if (this.mode === 'rumble') {
      const cs = this.rumble.sel.c, n = cs.length;
      cs.forEach((c, i) => {
        const x = W / 2 + (i - (n - 1) / 2) * 250;
        drawPreview(ROSTER[c], cs.indexOf(c) !== i, x, 688, 0.62, x < W / 2 ? 1 : -1, this.t + i);
        smallText(ROSTER[c].name, x, 706, 18, '#fff');
      });
      bigText('ROYAL RUMBLE', 40, 560, '#ff3c32', '#ffe65a');
    } else {
      const [c1, c2] = this.sel.c;
      drawPreview(ROSTER[c1], false, 260, 700, 0.72, 1, this.t);
      drawPreview(ROSTER[c2], c1 === c2, 1020, 700, 0.72, -1, this.t + 1);
      bigText('VS', 64, 610, '#ff3c32', '#ffe65a');
      smallText(`${ROSTER[c1].name}`, 360, 640, 28, ROSTER[c1].color, 'left'); smallText(`${ROSTER[c2].name}`, 920, 640, 28, c1 === c2 ? ROSTER[c2].alt[0] : ROSTER[c2].color, 'right');
    }
    if (!isTouch) smallText('← → ↑ ↓ choose · ENTER / Z / J fight! · ESC / X back', W / 2, 492, 20, '#ddd');
  },

  drawFight() {
    const { p1, p2 } = this, st = this.stage;
    ctx.save();
    const a = this.shakeAmt;
    ctx.translate((Math.random() * 2 - 1) * a, (Math.random() * 2 - 1) * a);
    ctx.drawImage(st.bg, -40, -40);

    // shadows
    ctx.fillStyle = st.shadow;
    const LIVE = this.live();
    for (const f of LIVE) {
      const s = f.skel, x = (s.hip[0] + s.fs[0] + s.bs[0]) / 3, w = Math.max(18, 46 * f.sc - f.air * 0.12);
      ctx.globalAlpha = f.alpha; ctx.beginPath(); ctx.ellipse(x, GROUND, w, 5, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (this.teamMode === 'team') {                 // team rings under everyone so allies are easy to spot
      ctx.lineWidth = 3;
      for (const f of LIVE) {
        if (f.hp <= 0 && f.revived) continue;
        const x = f.skel.hip[0];
        ctx.globalAlpha = 0.85 * f.alpha; ctx.strokeStyle = TEAM_COL[f.team];
        ctx.beginPath(); ctx.ellipse(x, GROUND + 2, 40 * f.sc, 9, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    // dust
    for (const e of this.effects.filter(e => e.type === 'dust')) {
      const u = e.t / e.dur;
      ctx.fillStyle = `rgba(${st.dust},${0.7 * (1 - u)})`;
      for (const dir of [-1, 1]) for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(e.x + dir * (15 + 50 * u + k * 14) * e.size, GROUND - 6 - 14 * u - k * 4, (6 + 10 * u - k * 2) * e.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.teamMode === 'wrestle') this.drawCorners();
    if (this.rule === 'koth' && this.hill) this.drawHill();
    // projectiles (shockwaves under the fighters)
    for (const p of this.projs.filter(p => p.kind === 'wave' || p.kind === 'twister')) this.drawProj(p);
    // motion trails then fighters (the one attacking on top)
    const order = [...LIVE].sort((a, b) => (a.hp > 0) - (b.hp > 0) || a.attacking - b.attacking);
    for (const f of order) {
      if (!(f.attacking || ['jump', 'down', 'hurt'].includes(f.state)) || f.frozen > 0) continue;
      [[2, 0.28], [4, 0.16], [6, 0.08]].forEach(([i, al]) => {
        if (!f.hist[i]) return;
        ctx.globalAlpha = al * f.alpha; drawFighter(f.hist[i], f.look, f.f, { noAcc: true });
      });
      ctx.globalAlpha = 1;
    }
    for (const f of order) this.drawOneFighter(f);
    for (const p of this.projs.filter(p => p.kind !== 'wave' && p.kind !== 'twister')) this.drawProj(p);
    this.drawEffects();
    ctx.restore();

    if (this.flakes.length) {
      const fx = st.fx;
      for (const f of this.flakes) {
        if (fx === 'petals') { ctx.fillStyle = '#ffb3c8'; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r, f.r * 0.55, this.t * 2 + f.ph, 0, Math.PI * 2); ctx.fill(); }
        else if (fx === 'embers') { ctx.fillStyle = `rgba(255,${120 + (f.ph * 20 | 0)},40,${0.5 + 0.5 * Math.sin(this.t * 6 + f.ph)})`; ctx.fillRect(f.x, f.y, f.r * 1.6, f.r * 1.6); }
        else if (fx === 'leaves') { ctx.fillStyle = f.ph > 3 ? '#4caf50' : '#8bc34a'; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * 1.3, f.r * 0.55, this.t * 2 + f.ph, 0, Math.PI * 2); ctx.fill(); }
        else if (fx === 'rain') { ctx.strokeStyle = 'rgba(190,215,240,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x - 3, f.y + 18); ctx.stroke(); }
        else if (fx === 'sand') { ctx.fillStyle = 'rgba(240,210,150,.7)'; ctx.fillRect(f.x, f.y, f.r * 3, f.r * 0.8); }
        else if (fx === 'fireflies') { const a = 0.3 + 0.7 * Math.max(0, Math.sin(this.t * 2.5 + f.ph * 3)); ctx.fillStyle = `rgba(220,255,120,${a})`; ctx.shadowColor = '#d4ff6a'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0; }
        else if (fx === 'stars') { const a = 0.3 + 0.7 * Math.abs(Math.sin(this.t * 1.6 + f.ph * 2)); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(f.x, f.y, f.r, f.r); }
        else if (fx === 'feathers') { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * 1.6, f.r * 0.5, Math.sin(this.t * 2 + f.ph) * 0.8, 0, Math.PI * 2); ctx.fill(); }
        else if (fx === 'bubbles') { ctx.strokeStyle = 'rgba(220,250,255,.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.stroke(); }
        else { ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill(); }
      }
    }
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${this.flash})`; ctx.fillRect(0, 0, W, H); }

    // special move freeze-frame
    if (this.superT > 0) {
      const f = this.superF, u = 1 - this.superT / (this.superText ? 0.9 : 0.6);
      ctx.fillStyle = 'rgba(8,4,14,.6)'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = f.look.color; ctx.globalAlpha = 0.35;
      for (let i = 0; i < 24; i++) {
        const an = i / 24 * Math.PI * 2 + this.t, r0 = 90 + 40 * Math.sin(i * 3.1), cx = f.skel.hip[0], cy = f.skel.hip[1] - 30;
        ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r0, cy + Math.sin(an) * r0); ctx.lineTo(cx + Math.cos(an) * 700, cy + Math.sin(an) * 700); ctx.stroke();
      }
      ctx.restore();
      this.drawOneFighter(f);
      const by = 200, slide = (1 - Math.min(1, u * 4)) * W * (f.x < W / 2 ? -1 : 1);
      ctx.save(); ctx.translate(slide, 0);
      ctx.fillStyle = f.look.color; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.moveTo(0, by - 50); ctx.lineTo(W, by - 70); ctx.lineTo(W, by + 30); ctx.lineTo(0, by + 50); ctx.fill();
      ctx.globalAlpha = 1;
      bigText(this.superText || f.char.spName, this.superText ? 54 : 66, by - 10, '#ffffff', '#140f19');
      smallText(this.superSub || f.char.name, W / 2, by + 34, 22, '#ffd23c');
      ctx.restore();
    }

    // boss move callouts above its head
    for (const c of this.callouts) {
      const h = c.f.skel.head, al = Math.min(1, c.t * 6, (1.2 - c.t) / 0.3);
      smallText(c.text.endsWith('!') ? c.text : c.text + '!', h[0], h[1] - 70 - c.t * 20, 30, '#ff9ce6', 'center', al * Math.max(0.4, c.f.alpha));
    }

    if (this.teamMode === 'team') for (const f of this.live()) {
      if (f.revT <= 0) continue;
      const h = f.skel.hip, u = Math.min(1, f.revT / 1.5);
      ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(20,15,25,.7)';
      ctx.beginPath(); ctx.arc(h[0], h[1] - 50, 26, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = TEAM_COL2[f.team];
      ctx.beginPath(); ctx.arc(h[0], h[1] - 50, 26, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2); ctx.stroke();
      smallText('REVIVING', h[0], h[1] - 94, 15, '#fff');
    }
    this.drawHUD();
    if (this.mode === 'training' && !net.role) this.drawTraining();
    if (this.mode === 'arcade' && this.arc && this.phase !== 'over') smallText(`ARCADE  ·  FIGHT ${this.arc.fight + 1} / ${ARC_N}  ·  SCORE ${this.arc.score}`, W / 2, 104, 20, '#ffe082');
    if (this.mode === 'tourney' && this.tour && this.phase !== 'over') smallText(`TOURNAMENT  ·  ${this.tourRound(this.tour.r)}`, W / 2, 104, 20, '#90caf9');
    if (this.mode === 'timeatk' && this.ta && this.phase !== 'over') smallText(`TIME ATTACK  ·  FOE ${this.ta.i + 1} / ${TA_DIFF.length}  ·  ${fmtTime(this.ta.time)}`, W / 2, 104, 22, '#80deea');
    if (this.crazy && this.phase !== 'over') smallText(`CRAZY RULE: ${CRAZY.find(c => c[0] === this.crazy)[1]}`, W / 2, 104, 20, '#ff9ce6');
    if (this.mode === 'survival' && this.surv && this.phase !== 'over') smallText(`SURVIVAL  ·  FOES BEATEN: ${this.surv.wins}`, W / 2, 104, 20, '#ff8a80');

    // combo counters
    for (const p of this.pops) {
      const crowd = this.live().length > 2, leftSide = this.teamMode === 'tag' || this.teamMode === 'wrestle' ? p.f.team === 0 : p.f === p1;
      const x = crowd ? clamp(p.f.x, 130, W - 130) : leftSide ? 170 : W - 170, y = crowd ? 250 : 172;
      const s = 1 + 0.4 * Math.max(0, 1 - p.t / 0.12), al = Math.min(1, (1.1 - p.t) / 0.3);
      bigText(`${p.n} HITS`, 50 * s, y, '#ffd23c', '#7a1414', al, x);
      bigText('COMBO!', 26 * s, y + 38, '#fff', '#140f19', al, x);
    }
    if (this.toast) smallText(this.toast.text, W / 2, 140, 22, '#ffd23c', 'center', Math.min(1, (1.4 - this.toast.t) / 0.3));

    // announcer text
    const pt = this.phaseT;
    if (this.phase === 'intro') {
      if (pt < 1.1) {
        const title = this.teamMode === 'tag' ? `BOUT ${this.round}` : this.mode !== 'story' ? `ROUND ${this.round}` : p2.boss ? 'FINAL BATTLE' : `CHAPTER ${this.story.chapter + 1}`;
        const boss = this.mode === 'story' && p2.boss, fade = Math.min(1, pt * 4, (1.1 - pt) * 5);
        bigText(title, 110 * Math.min(1, 0.5 + pt * 2), 270, boss ? '#ff9ce6' : '#fff', '#1e1432', fade);
        const names = t => (this.teamMode === 'wrestle' ? this.fighters : this.live()).filter(f => f.team === t).map(f => f.char.name).join(' & ');
        if (this.teamMode) smallText(`${names(0)}   VS   ${names(1)}${this.round === 1 ? `   ·   ${st.name}` : ''}`, W / 2, 350, 26, '#ffd23c', 'center', fade);
        else if (this.round === 1 && this.mode !== 'horde') smallText(`${this.fighters.map(f => f.char.name).join('  VS  ')}   ·   ${st.name}`, W / 2, 350, 26, '#ffd23c', 'center', fade);
        if (this.mode === 'horde') smallText('THE SHADOWS ARE COMING — DEFEAT AS MANY AS YOU CAN!', W / 2, 350, 26, '#b388ff', 'center', fade);
        if (this.crazy) { const c = CRAZY.find(c => c[0] === this.crazy); bigText(c[1], 54, 420, '#ff9ce6', '#140f19', fade); smallText(c[2], W / 2, 466, 24, '#fff', 'center', fade); }
      } else bigText('FIGHT!', 110 * (1.5 - 0.4 * Math.min(1, (pt - 1.1) * 6)), 270, '#ffdc3c', '#961414');
    } else if (this.phase === 'fight' && pt < 0.4) {
      bigText('FIGHT!', 110, 270, '#ffdc3c', '#961414', 1 - pt / 0.4);
    } else if (this.phase === 'ko') {
      const u = Math.min(1, pt / 0.3);
      bigText(this.koText, 190 - 50 * u, 250, '#ff3c32', '#ffe65a', u);
      if (this.perfect && pt > 0.9) bigText('PERFECT!', 70 * (1 + 0.3 * Math.max(0, 1 - (pt - 0.9) / 0.15)), 350, '#ffffff', '#c27a00', (pt - 0.9) * 4);
      if (pt > 1.2 && this.mode !== 'story' && this.mode !== 'survival' && this.mode !== 'timeatk' && this.mode !== 'horde' && !(this.mode === 'arcade' && this.p2.boss)) {
        const w = this.koWinner;
        const txt = !w ? 'DRAW' : this.teamMode === 'tag' ? `${w.char.name} WINS THE BOUT`
          : this.rule === 'raid' ? (w.boss ? 'THE VOID KING PREVAILS' : 'THE VOID KING FALLS!')
          : this.teamMode === 'team' || this.teamMode === 'wrestle' ? `TEAM ${TEAM_NAMES[w.team]} TAKES ROUND ${this.round}` : `${w.char.name} TAKES ROUND ${this.round}`;
        bigText(txt, 44, this.perfect ? 430 : 360, '#fff', '#140f19', (pt - 1.2) * 3);
      }
    } else if (this.phase === 'over' && this.mode === 'arcade') {
      const a = this.arc, blink = 0.6 + 0.4 * Math.sin(this.t * 4);
      if (this.champ === p1) {
        bigText(a.done ? 'ARCADE CLEAR!' : `FIGHT ${a.fight} CLEAR!`, 96, 240, '#7dff8a', '#14301a', pt * 3);
        if (pt > 0.5) smallText(`+${a.gain} POINTS   ·   SCORE ${a.score}${this.perfect ? '   ·   PERFECT BONUS!' : ''}`, W / 2, 320, 26, '#ffd23c', 'center', Math.min(1, (pt - 0.5) * 3));
        if (pt > 1) smallText(a.done ? (a.newBest ? 'NEW BEST SCORE!  ·  ENTER: MENU' : `BEST ${save.arcBest}  ·  ENTER: MENU`)
          : a.fight >= ARC_DIFF.length ? 'NEXT: THE VOID KING!' : `NEXT: ${ROSTER[a.opps[a.fight]].name}  (${ARC_DIFF[a.fight]})`, W / 2, 370, 26, a.done ? '#fff' : '#ff9ce6', 'center', blink);
      } else {
        ctx.fillStyle = `rgba(8,4,14,${Math.min(0.6, pt)})`; ctx.fillRect(0, 0, W, H);
        bigText('CONTINUE?', 110, 250, '#ffffff', '#961e23', pt * 3);
        if (pt > 0.6) smallText(`SCORE ${a.score}  ·  continuing costs 25% of it`, W / 2, 320, 24, '#fff', 'center', Math.min(1, pt));
        if (pt > 1) smallText(isTouch ? 'P: TRY AGAIN   ·   B: GIVE UP' : 'ENTER / Z: TRY AGAIN   ·   ESC: GIVE UP', W / 2, 370, 26, '#ffd23c', 'center', blink);
      }
    } else if (this.phase === 'over' && this.mode === 'tourney') {
      const won = this.champ === p1, T = this.tour;
      bigText(won ? (T.champ === T.char ? 'CHAMPION!' : `${T.r > 0 ? this.tourRound(T.r - 1) : 'MATCH'} WON!`) : 'ELIMINATED', 100, 250, won ? '#7dff8a' : '#ffffff', won ? '#14301a' : '#961e23', pt * 3);
      if (pt > 1) smallText(isTouch ? 'P: SEE THE BRACKET' : 'ENTER: SEE THE BRACKET', W / 2, 340, 26, '#ffd23c', 'center', 0.6 + 0.4 * Math.sin(this.t * 4));
    } else if (this.phase === 'over' && this.mode === 'timeatk') {
      const ta = this.ta, blink = 0.6 + 0.4 * Math.sin(this.t * 4);
      if (this.champ === p1 && !ta.done) {
        bigText(`FOE ${ta.i} DOWN!`, 96, 250, '#7dff8a', '#14301a', pt * 3);
        if (pt > 0.5) smallText(`TIME ${fmtTime(ta.time)}   ·   NEXT: ${ROSTER[ta.opps[ta.i]].name} (${TA_DIFF[ta.i]})`, W / 2, 330, 26, '#ffd23c', 'center', Math.min(1, (pt - 0.5) * 3));
      } else {
        ctx.fillStyle = `rgba(8,4,14,${Math.min(0.6, pt)})`; ctx.fillRect(0, 0, W, H);
        bigText(ta.done ? 'TIME ATTACK CLEAR!' : 'TIME ATTACK FAILED', 84, 230, '#ffffff', ta.done ? '#00838f' : '#961e23', pt * 3);
        smallText(ta.done ? `YOUR TIME: ${fmtTime(ta.time)}${ta.newBest ? '   ·   NEW BEST!' : `   ·   BEST ${fmtTime(save.taBest)}`}` : `YOU BEAT ${ta.i} OF ${TA_DIFF.length} FIGHTERS`,
          W / 2, 310, 30, ta.newBest ? '#7dff8a' : '#fff', 'center', Math.min(1, pt * 2));
        if (pt > 1) smallText(isTouch ? 'P: TRY AGAIN  ·  K: NEW FIGHTER  ·  B: MENU' : 'ENTER: TRY AGAIN   ·   S: NEW FIGHTER   ·   ESC: MENU', W / 2, 370, 26, '#ffd23c', 'center', blink);
      }
    } else if (this.phase === 'over' && this.mode === 'horde') {
      const h = this.horde;
      ctx.fillStyle = `rgba(8,4,14,${Math.min(0.6, pt)})`; ctx.fillRect(0, 0, W, H);
      bigText('HORDE OVER', 100, 230, '#ffffff', '#4527a0', pt * 3);
      smallText(`YOU DEFEATED ${h.kills} SHADOW${h.kills === 1 ? '' : 'S'}  ·  WAVE ${h.wave}${h.newBest ? '  ·  NEW BEST!' : `  ·  BEST ${save.hordeBest || 0}`}`, W / 2, 310, 28, h.newBest ? '#7dff8a' : '#fff', 'center', Math.min(1, pt * 2));
      if (pt > 1) smallText(isTouch ? 'P: TRY AGAIN  ·  K: NEW FIGHTER  ·  B: MENU' : 'ENTER: TRY AGAIN   ·   S: NEW FIGHTER   ·   ESC: MENU', W / 2, 370, 26, '#ffd23c', 'center', 0.6 + 0.4 * Math.sin(this.t * 4));
    } else if (this.phase === 'over' && this.mode === 'survival') {
      const sv = this.surv;
      if (this.champ === p1) {
        bigText(`FOE ${sv.wins} DOWN!`, 96, 250, '#7dff8a', '#14301a', pt * 3);
        if (pt > 0.6) smallText(`HEALTH +30  ·  NEXT FOE: ${sv.wins < 3 ? 'EASY' : sv.wins < 7 ? 'NORMAL' : 'HARD'}`, W / 2, 330, 26, '#ffd23c', 'center', Math.min(1, (pt - 0.6) * 3));
      } else {
        ctx.fillStyle = `rgba(8,4,14,${Math.min(0.6, pt)})`; ctx.fillRect(0, 0, W, H);
        bigText('SURVIVAL OVER', 96, 230, '#ffffff', '#961e23', pt * 3);
        smallText(`YOU BEAT ${sv.wins} FOE${sv.wins === 1 ? '' : 'S'}${sv.newBest ? '  ·  NEW BEST!' : `  ·  BEST ${save.survBest || 0}`}`, W / 2, 310, 30, sv.newBest ? '#7dff8a' : '#fff', 'center', Math.min(1, pt * 2));
        if (pt > 1) smallText(isTouch ? 'P: TRY AGAIN  ·  K: NEW FIGHTER  ·  B: MENU' : 'ENTER: TRY AGAIN   ·   S: NEW FIGHTER   ·   ESC: MENU', W / 2, 370, 26, '#ffd23c', 'center', 0.6 + 0.4 * Math.sin(this.t * 4));
      }
    } else if (this.phase === 'over' && this.mode === 'story') {
      if (this.champ === p1) {
        bigText(p2.boss ? 'VOID KING DEFEATED!' : 'FRIEND FREED!', 96, 250, '#7dff8a', '#14301a', pt * 3);
        if (pt > 1) smallText('PRESS ENTER TO CONTINUE', W / 2, 340, 26, '#ffd23c', 'center', 0.6 + 0.4 * Math.sin(this.t * 4));
      } else {
        ctx.fillStyle = `rgba(8,4,14,${Math.min(0.6, pt)})`; ctx.fillRect(0, 0, W, H);
        bigText('CONTINUE?', 110, 260, '#ffffff', '#961e23', pt * 3);
        if (pt > 1) smallText(isTouch ? 'P: TRY AGAIN   ·   B: GIVE UP' : 'ENTER / Z: TRY AGAIN   ·   ESC: GIVE UP', W / 2, 350, 28, '#ffd23c', 'center', 0.6 + 0.4 * Math.sin(this.t * 4));
        if (p2.boss && pt > 1) smallText(STORY.freed[1 + Math.floor(this.t / 4) % 3], W / 2, 410, 19, '#d6c8e6');
      }
    } else if (this.phase === 'over') {
      const champ = this.champ, humans = this.fighters.filter(f => this.isHumanHere(f));
      let msg;
      if (this.teamMode && this.champTeam >= 0) {
        const t = this.champTeam, me = net.active ? this.fighters[net.mySlot] : null;
        const hTeams = new Set(humans.map(f => f.team));
        msg = me ? (me.team === t ? 'YOUR TEAM WINS!' : 'YOUR TEAM LOSES')
          : !net.active && hTeams.size === 1 ? ([...hTeams][0] === t ? 'YOUR TEAM WINS!' : 'YOUR TEAM LOSES') : `TEAM ${TEAM_NAMES[t]} WINS!`;
        if (this.rule === 'raid') msg = t === 0 ? 'THE HEROES WIN!' : 'THE VOID KING WINS!';
        bigText(msg, msg.length > 14 ? 84 : 120, 250, '#ffffff', TEAM_COL[t], pt * 3);
      } else {
        msg = net.active ? (champ.slot === net.mySlot ? 'YOU WIN!' : `${champ.char.name} WINS!`)
          : this.twoP || humans.length !== 1 ? `${champ.char.name}${this.mode === 'rumble' ? ` (${champ.tag})` : ''} WINS!` : champ === humans[0] ? 'YOU WIN!' : 'YOU LOSE';
        bigText(msg, msg.length > 14 ? 84 : 120, 250, '#ffffff', champ.look.dark, pt * 3);
      }
      if (net.active) { if (pt > 1) smallText(net.role === 'host' ? (isTouch ? 'P: REMATCH   ·   B: BACK TO LOBBY' : 'ENTER: REMATCH   ·   ESC: BACK TO LOBBY') : 'WAITING FOR THE HOST…', W / 2, 350, 28, '#ffd23c', 'center', 0.6 + 0.4 * Math.sin(this.t * 4)); }
      else if (pt > 1) smallText(isTouch && !this.twoP ? 'P: REMATCH  ·  K: NEW FIGHTERS  ·  B: MENU' : 'ENTER: REMATCH   ·   S: NEW FIGHTERS   ·   ESC: MENU', W / 2, 350, 28, '#ffd23c', 'center', 0.6 + 0.4 * Math.sin(this.t * 4));
    }

    if (this.round === 1 && (this.phase === 'intro' || (this.phase === 'fight' && pt < 4)) && !this.paused && !this.showGuide) {
      ctx.save(); ctx.globalAlpha = this.phase === 'fight' ? Math.min(1, (4 - pt) / 0.5) : 1;
      this.drawKeyStrip(); ctx.restore();
    }
    if (this.paused) this.drawGuide(net.role ? 'MENU (THE FIGHT GOES ON)' : 'PAUSED', isTouch
      ? (net.role ? 'II: CLOSE   ·   B: LEAVE THE ONLINE GAME' : 'II: RESUME   ·   B: QUIT TO MENU')
      : (net.role ? 'ESC / P: CLOSE   ·   Q: LEAVE THE ONLINE GAME' : 'ESC / P: RESUME   ·   Q: QUIT TO MENU'));
    else if (this.showGuide) this.drawGuide('CONTROL GUIDE', 'TAB: CLOSE AND KEEP FIGHTING');
  },

  // wrestling tag: a corner post with ropes on each side, the waiting partner standing behind them
  drawCorners() {
    for (const t of [0, 1]) {
      const px = CORNER_POST[t], edge = t === 0 ? -40 : W + 40, mate = this.fighters.find(m => m.team === t && m.out && !m.elim);
      if (mate) {
        ctx.save(); ctx.globalAlpha = 0.92;
        const s = skeleton(POSES.stance, CORNER_X[t], 0, t === 0 ? 1 : -1, mate.sc);
        drawFighter(s, mate.look, t === 0 ? 1 : -1, { t: mate.clock });
        ctx.restore();
        const active = this.live().find(a => a.team === t && !a.leaving && a.hp > 0);
        const called = this.t - (mate.callT || -9) < 1;
        if (called || (active && inCorner(active))) smallText(called ? 'TAG ME IN!' : 'TAG!', CORNER_X[t] + (t === 0 ? 20 : -20), GROUND - 205, 16, '#ffd23c', 'center', 0.6 + 0.4 * Math.sin(this.t * 8));
      }
      // ropes in front of the partner, then the post
      const ropes = [['#e8e2ee', 52], [TEAM_COL[t], 92], ['#e8e2ee', 132]];
      ctx.lineWidth = 5;
      for (const [col, h] of ropes) { ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(edge, GROUND - h + 6); ctx.lineTo(px, GROUND - h); ctx.stroke(); }
      ctx.fillStyle = '#2a2230'; ctx.fillRect(px - 7, GROUND - 160, 14, 160);
      ctx.fillStyle = TEAM_COL[t]; ctx.fillRect(px - 10, GROUND - 168, 20, 20);
      ctx.fillStyle = TEAM_COL2[t]; for (const [, h] of ropes) ctx.fillRect(px - 9, GROUND - h - 6, 18, 12);
      // tag-in hint for a human fighter on stage
      const a = this.live().find(f => f.team === t && !f.leaving && f.hp > 0);
      if (a && mate && mate.hp > 0 && this.phase === 'fight' && this.isHumanHere(a)) {
        const hy = a.skel.head[1] - 58 * a.sc;
        if (inCorner(a)) {
          smallText(a.tagT > 0 ? 'TAGGING…' : `HOLD ${isTouch ? '▼' : 'DOWN'} TO TAG`, a.x, hy, 16, '#ffd23c');
          if (a.tagT > 0) { ctx.fillStyle = '#140f19'; ctx.fillRect(a.x - 40, hy + 8, 80, 8); ctx.fillStyle = '#ffd23c'; ctx.fillRect(a.x - 40, hy + 8, 80 * Math.min(1, a.tagT / 0.3), 8); }
        } else if (a.hp < 40) smallText(t === 0 ? '◀ TAG YOUR PARTNER' : 'TAG YOUR PARTNER ▶', a.x, hy, 15, '#ff9a8a', 'center', 0.6 + 0.4 * Math.sin(this.t * 6));
      }
    }
  },

  drawOneFighter(f) {
    ctx.save();
    ctx.globalAlpha = f.alpha * (f.inv > 0 && f.state === 'idle' && Math.floor(this.t * 20) % 2 ? 0.5 : 1)
      * (this.crazy === 'ghost' && this.phase === 'fight' && !(f.attacking || f.downed || f.state === 'hurt') ? 0.13 + 0.07 * Math.sin(this.t * 5 + f.slot) : 1);
    if (f.frozen > 0) {
      drawFighter(f.skel, f.look, f.f, { color: '#c9f3ff', dark: '#8fd8ee', t: f.clock });
      const xs = Object.values(f.skel).map(p => p[0]), ys = Object.values(f.skel).map(p => p[1]);
      const x0 = Math.min(...xs) - 14, y0 = Math.min(...ys) - 26, x1 = Math.max(...xs) + 14, y1 = Math.max(...ys) + 6;
      ctx.fillStyle = 'rgba(170,235,255,.35)'; ctx.strokeStyle = 'rgba(230,250,255,.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0 + 10, y0); ctx.lineTo(x1 - 6, y0 + 8); ctx.lineTo(x1, y1 - 20); ctx.lineTo(x1 - 12, y1); ctx.lineTo(x0 + 4, y1); ctx.lineTo(x0, y0 + 30); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else {
      if (f.boss || f.possessed) { ctx.shadowColor = f.enraged ? '#ff2a3d' : f.boss ? '#ff2a8a' : '#b44cff'; ctx.shadowBlur = f.enraged ? 26 + 8 * Math.sin(this.t * 10) : 18; }
      drawFighter(f.skel, f.look, f.f, f.flinch > 0 ? { t: f.clock, color: '#ffffff', dark: '#ffd6f5' } : { t: f.clock });
    }
    ctx.restore();
  },

  drawProj(p) {
    if (p.kind === 'meteor') {
      ctx.save();
      const g = ctx.createLinearGradient(p.x, p.y - 170, p.x, p.y);
      g.addColorStop(0, 'rgba(255,171,64,0)'); g.addColorStop(1, 'rgba(255,214,90,.85)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(p.x - 26, p.y); ctx.lineTo(p.x, p.y - 170); ctx.lineTo(p.x + 26, p.y); ctx.fill();
      ctx.shadowColor = '#ffd54f'; ctx.shadowBlur = 24;
      ctx.fillStyle = '#6d5a8a'; ctx.beginPath(); ctx.arc(p.x, p.y, 26, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0; ctx.fillStyle = '#4a3d63';
      for (const [dx, dy, rr] of [[-8, -6, 7], [9, 4, 5], [-2, 10, 4]]) { ctx.beginPath(); ctx.arc(p.x + dx, p.y + dy, rr, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#fff59d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x, p.y, 26, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      ctx.restore(); return;
    }
    if (p.kind === 'thorn') {
      if (p.t < p.delay) {                                  // a green glow where the thorns will burst
        const u = p.t / p.delay, pulse = 0.5 + 0.5 * Math.sin(p.t * 30);
        ctx.save(); ctx.shadowColor = '#8bc34a'; ctx.shadowBlur = 14;
        ctx.fillStyle = `rgba(120,200,60,${0.25 + 0.35 * pulse})`;
        ctx.beginPath(); ctx.ellipse(p.x, GROUND + 2, p.r * (0.6 + u * 0.4), 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        return;
      }
      const a = p.t - p.delay, grow = clamp(a / 0.08, 0, 1), fade = clamp(p.life / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = fade;
      [[-28, 60], [-12, 95], [4, 120], [18, 90], [32, 58]].forEach(([dx, h], i) => {
        const hh = h * grow;
        ctx.strokeStyle = i % 2 ? '#2e6b1e' : '#4e8f2a'; ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x + dx, GROUND); ctx.quadraticCurveTo(p.x + dx + (i - 2) * 10, GROUND - hh * 0.6, p.x + dx + (i - 2) * 4, GROUND - hh); ctx.stroke();
        ctx.fillStyle = '#ff80ab'; ctx.beginPath(); ctx.arc(p.x + dx + (i - 2) * 4, GROUND - hh, 5 * grow, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore(); return;
    }
    if (p.kind === 'breath') {
      const u = clamp(p.t / 0.42, 0, 1), r = 14 + u * 34;
      ctx.save(); ctx.globalAlpha = 1 - u * 0.7;
      for (const [k, col] of [[1, 'rgba(255,90,31,.55)'], [0.65, 'rgba(255,176,46,.8)'], [0.3, 'rgba(255,240,180,.95)']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, r * k, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore(); return;
    }
    if (p.kind === 'sonic') {
      const dir = Math.sign(p.vx) || 1, fade = clamp(p.life / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = fade; ctx.lineCap = 'round'; ctx.shadowColor = '#00e5ff'; ctx.shadowBlur = 12;
      for (let i = 0; i < 3; i++) {
        const rr = 26 + i * 16 + Math.sin(p.t * 20 + i) * 3;
        ctx.strokeStyle = i === 1 ? '#ffffff' : '#00e5ff'; ctx.lineWidth = 6 - i * 1.5;
        ctx.beginPath(); ctx.arc(p.x - dir * i * 18, p.y, rr, -0.9 + (dir < 0 ? Math.PI : 0), 0.9 + (dir < 0 ? Math.PI : 0)); ctx.stroke();
      }
      ctx.restore(); return;
    }
    if (p.kind === 'boom') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.t * 22);
      ctx.strokeStyle = '#3b2a12'; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-p.r, -p.r * 0.5); ctx.lineTo(0, p.r * 0.35); ctx.lineTo(p.r, -p.r * 0.5); ctx.stroke();
      ctx.strokeStyle = '#a3e635'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-p.r, -p.r * 0.5); ctx.lineTo(0, p.r * 0.35); ctx.lineTo(p.r, -p.r * 0.5); ctx.stroke();
      ctx.restore(); return;
    }
    if (p.kind === 'twister') {
      const fade = clamp(p.life / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = 0.75 * fade;
      for (let i = 0; i < 9; i++) {
        const y = GROUND - 8 - i * 26, w = 14 + i * 9, sx = Math.sin(p.t * 9 + i * 0.7) * (6 + i * 2.2);
        ctx.strokeStyle = i % 2 ? 'rgba(220,245,255,.9)' : 'rgba(140,200,230,.9)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(p.x + sx, y, w, 6 + i * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore(); return;
    }
    if (p.kind === 'venom') {
      ctx.save(); ctx.shadowColor = '#7dff6a'; ctx.shadowBlur = 14;
      ctx.fillStyle = '#3fbf4a'; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 1.15, p.r * 0.9, p.t * 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#b6ff8a'; ctx.beginPath(); ctx.arc(p.x - 4, p.y - 4, p.r * 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.restore(); return;
    }
    if (p.kind === 'chi') {
      const u = clamp(p.t / 0.42, 0, 1), dir = Math.sign(p.vx) || 1;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const [r, col] of [[p.r * 1.5, 'rgba(255,170,40,.28)'], [p.r * 1.05, 'rgba(255,220,120,.55)'], [p.r * 0.55, 'rgba(255,255,230,.9)']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(p.x, p.y, r * (0.7 + 0.3 * u), r, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = `rgba(255,240,180,${1 - u})`; ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(p.x - dir * (20 + i * 16), p.y, p.r * (0.9 + i * 0.25), -0.9, 0.9); ctx.stroke(); }
      ctx.restore(); return;
    }
    if (p.kind === 'star') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.t * 9);
      ctx.shadowColor = '#fff07a'; ctx.shadowBlur = 18; ctx.fillStyle = '#fff07a';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? p.r * 0.45 : p.r * 1.1; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.restore(); return;
    }
    if (p.kind === 'fireball') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const fl = 1 + 0.15 * Math.sin(p.t * 40);
      for (const [r, col] of [[p.r * 1.8 * fl, 'rgba(255,90,20,.35)'], [p.r * 1.2 * fl, 'rgba(255,150,40,.7)'], [p.r * 0.7, 'rgba(255,240,170,1)']]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else if (p.kind === 'ice') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.t * 10);
      ctx.fillStyle = 'rgba(160,235,255,.9)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -p.r); ctx.lineTo(p.r * 0.6, 0); ctx.lineTo(0, p.r); ctx.lineTo(-p.r * 0.6, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.rotate(Math.PI / 2); ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.moveTo(0, -p.r * 0.8); ctx.lineTo(p.r * 0.4, 0); ctx.lineTo(0, p.r * 0.8); ctx.lineTo(-p.r * 0.4, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (p.kind === 'orb') {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const fl = 1 + 0.2 * Math.sin(p.t * 30);
      for (const [r, col] of [[p.r * 1.9 * fl, 'rgba(180,60,255,.3)'], [p.r * 1.2, 'rgba(255,60,210,.6)']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
      ctx.fillStyle = '#12051f'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2); ctx.fill();
    } else if (p.kind === 'warn' || (p.kind === 'spike' && p.t < p.delay)) {
      const u = p.kind === 'warn' ? p.t / 0.6 : p.t / p.delay, pulse = 0.5 + 0.5 * Math.sin(p.t * 30);
      ctx.save(); ctx.shadowColor = '#ff2a3d'; ctx.shadowBlur = 16;
      ctx.fillStyle = `rgba(255,40,70,${0.25 + 0.35 * pulse})`;
      ctx.beginPath(); ctx.ellipse(p.x, GROUND + 2, p.r * (p.kind === 'warn' ? 1.2 - u * 0.5 : 0.6 + u * 0.4), 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff6a80'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(p.x + i * 12, GROUND); ctx.lineTo(p.x + i * 16 + 6, GROUND - 6 * u); ctx.stroke(); }
      ctx.restore();
    } else if (p.kind === 'spike') {
      const a = p.t - p.delay, grow = clamp(a / 0.08, 0, 1), fade = clamp((p.life) / 0.3, 0, 1);
      ctx.save(); ctx.globalAlpha = fade; ctx.shadowColor = '#d68cff'; ctx.shadowBlur = 14;
      [[-30, 70], [-14, 110], [2, 140], [17, 100], [32, 65]].forEach(([dx, h], i) => {
        const hh = h * grow;
        ctx.fillStyle = i % 2 ? '#7a3cc8' : '#b46cff';
        ctx.beginPath(); ctx.moveTo(p.x + dx - 11, GROUND); ctx.lineTo(p.x + dx + (i - 2) * 3, GROUND - hh); ctx.lineTo(p.x + dx + 11, GROUND); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(p.x + dx - 2, GROUND - hh * 0.2); ctx.lineTo(p.x + dx + (i - 2) * 3, GROUND - hh); ctx.lineTo(p.x + dx + 2, GROUND - hh * 0.25); ctx.fill();
      });
      ctx.restore();
    } else if (p.kind === 'wave') {
      const life = clamp(p.life / 0.85, 0, 1);
      for (let i = -2; i <= 2; i++) {
        const h = 40 * (1 - Math.abs(i) / 3) * (0.4 + 0.6 * life), x = p.x + i * 11;
        ctx.fillStyle = i % 2 ? '#c8a27a' : '#e6c9a3';
        ctx.beginPath(); ctx.moveTo(x - 9, GROUND); ctx.lineTo(x, GROUND - h); ctx.lineTo(x + 9, GROUND); ctx.fill();
      }
      ctx.strokeStyle = `rgba(255,240,200,${0.6 * life})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(p.x - Math.sign(p.vx) * 20, GROUND - 4, 40, 10, 0, Math.PI, Math.PI * 2); ctx.stroke();
    }
  },

  drawEffects() {
    for (const e of this.effects) {
      const u = e.t / e.dur;
      if (e.type === 'burst') {
        const n = e.big ? 12 : 9, r0 = 8 + (e.big ? 55 : 35) * u, r1 = r0 + (e.big ? 45 : 28) * (1 - u);
        ctx.strokeStyle = '#fff078'; ctx.lineWidth = (e.big ? 5 : 4) * (1 - u) + 1;
        for (let i = 0; i < n; i++) {
          const an = (i / n) * Math.PI * 2 + (i % 2) * 0.15;
          ctx.beginPath(); ctx.moveTo(e.x + Math.cos(an) * r0, e.y + Math.sin(an) * r0);
          ctx.lineTo(e.x + Math.cos(an) * r1, e.y + Math.sin(an) * r1); ctx.stroke();
        }
        ctx.strokeStyle = `rgba(255,255,255,${1 - u})`; ctx.lineWidth = 5 * (1 - u) + 0.5;
        ctx.beginPath(); ctx.arc(e.x, e.y, 18 + 60 * u, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffffe6'; ctx.beginPath(); ctx.arc(e.x, e.y, 14 * (1 - u), 0, Math.PI * 2); ctx.fill();
      } else if (e.type === 'slash') {
        const len = 90 + 140 * Math.min(1, u * 3);
        ctx.save(); ctx.shadowColor = '#bffff4'; ctx.shadowBlur = 16;
        for (const [a, w] of [[-0.45, 7], [0.5, 4]]) {
          ctx.strokeStyle = `rgba(255,255,255,${1 - u})`; ctx.lineWidth = w * (1 - u) + 1;
          ctx.beginPath(); ctx.moveTo(e.x - Math.cos(a) * len, e.y - Math.sin(a) * len); ctx.lineTo(e.x + Math.cos(a) * len, e.y + Math.sin(a) * len); ctx.stroke();
        }
        ctx.restore();
      } else if (e.type === 'breakout') {
        ctx.strokeStyle = `rgba(255,230,90,${1 - u})`; ctx.lineWidth = 14 * (1 - u) + 1;
        ctx.beginPath(); ctx.arc(e.x, e.y, 20 + 280 * u, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${1 - u})`; ctx.lineWidth = 6 * (1 - u) + 1;
        ctx.beginPath(); ctx.arc(e.x, e.y, 10 + 190 * u, 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === 'quakering') {
        ctx.strokeStyle = `rgba(200,162,106,${1 - u})`; ctx.lineWidth = 10 * (1 - u) + 1;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 30 + 360 * u, 10 + 40 * u, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(255,236,190,${1 - u})`; ctx.lineWidth = 4 * (1 - u) + 1;
        ctx.beginPath(); ctx.ellipse(e.x, e.y, 20 + 250 * u, 6 + 26 * u, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === 'ring') {
        ctx.strokeStyle = `rgba(255,60,200,${1 - u})`; ctx.lineWidth = 12 * (1 - u) + 1;
        ctx.beginPath(); ctx.arc(e.x, e.y, 30 + 600 * u, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(180,76,255,${1 - u})`; ctx.lineWidth = 6 * (1 - u) + 1;
        ctx.beginPath(); ctx.arc(e.x, e.y, 10 + 420 * u, 0, Math.PI * 2); ctx.stroke();
      } else if (e.type === 'spark') {
        ctx.strokeStyle = '#c8e6ff'; ctx.lineWidth = 3 * (1 - u) + 1;
        for (let i = 0; i < 7; i++) {
          const an = (i / 7) * Math.PI * 2, r0 = 6 + 22 * u, r1 = r0 + 16 * (1 - u);
          ctx.beginPath(); ctx.moveTo(e.x + Math.cos(an) * r0, e.y + Math.sin(an) * r0);
          ctx.lineTo(e.x + Math.cos(an) * r1, e.y + Math.sin(an) * r1); ctx.stroke();
        }
      }
    }
    for (const p of this.parts) {
      const al = 1 - p.t / p.life;
      if (p.shape === 'dot') {
        ctx.globalAlpha = al * 0.9; ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + 0.5 * al), 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.globalAlpha = al; ctx.strokeStyle = p.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.025, p.y - p.vy * 0.025); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  },

  drawKeyStrip() {
    if (isTouch && !this.twoP && !(this.mode === 'rumble' && this.rumble.p2 && !net.role)) {
      ctx.fillStyle = 'rgba(14,9,22,.72)'; ctx.fillRect(W / 2 - 430, 150, 860, 40);
      smallText('◀ ▶ move · ▲ jump · ▼ crouch · P punch · K kick · B block · SP special · II pause', W / 2, 170, 20, '#fff');
      return;
    }
    const strip = p => { const k = a => keyLabel(BIND[p][a]);
      return `${k('left')} ${k('right')} move · ${k('up')} jump · ${k('down')} crouch · ${k('punch')} punch · ${k('kick')} kick · ${k('block')} block · ${k('special')} special`; };
    const lines = this.twoP || (this.mode === 'rumble' && this.rumble.p2 && !net.role)
      ? ['P1:  ' + strip('p1'), 'P2:  ' + strip('p2')]
      : [strip('p1')];
    const hgt = 30 + lines.length * 28;
    ctx.fillStyle = 'rgba(14,9,22,.72)'; ctx.fillRect(0, H - hgt, W, hgt);
    lines.forEach((l, i) => smallText(l, W / 2, H - hgt + 22 + i * 28, 22, i ? '#ff9a94' : this.twoP ? '#8dbcff' : '#fff'));
    smallText('TAB: full control guide   ·   ESC / P: pause', W - 20, H - 14, 15, '#c9b8d6', 'right');
  },

  drawHUD() {
    if (this.mode === 'horde') return this.drawHordeHUD();
    if (this.teamMode === 'tag' || this.teamMode === 'wrestle') return this.drawTagHUD();
    if (this.fighters.length > 2) return this.drawCrowdHUD();
    const bw = 480, bh = 24, y = 30;
    [[this.p1, 40, false, 'V'], [this.p2, W - 40 - bw, true, ';']].forEach(([f, x0, right, key]) => {
      ctx.fillStyle = '#140f19'; ctx.fillRect(x0 - 3, y - 3, bw + 6, bh + 6);
      ctx.fillStyle = '#463c46'; ctx.fillRect(x0, y, bw, bh);
      for (const [v, col] of [[f.trail, '#ffe696'], [f.hp, f.boss ? (f.enraged ? '#ff2a5a' : '#b44cff') : f.possessed ? '#9b5cff' : f.look.color]]) {
        const w = bw * Math.max(0, v) / 100;
        ctx.fillStyle = col; ctx.fillRect(right ? x0 + bw - w : x0, y, w, bh);
      }
      if (f.boss) { ctx.fillStyle = '#140f19'; ctx.fillRect(x0 + bw / 2 - 1, y, 3, bh); }      // phase-2 marker
      smallText(`${f.tag} · ${f.char.name}`, right ? x0 + bw : x0, y + bh + 18, 22, f.boss ? '#ff9ce6' : '#fff', right ? 'right' : 'left');
      if (f.boss) return;                                   // no round dots or meter for the boss
      for (let i = 0; i < this.roundsToWin; i++) {
        const cx = right ? x0 + bw - 250 - i * 26 : x0 + 250 + i * 26;
        ctx.beginPath(); ctx.arc(cx, y + bh + 18, 8, 0, Math.PI * 2);
        ctx.fillStyle = i < f.wins ? '#ffd23c' : 'rgba(255,255,255,.2)'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#140f19'; ctx.stroke();
      }
      // special meter
      const mw = 240, my = y + bh + 38, full = f.meter >= 100, mx = right ? x0 + bw - mw : x0;
      ctx.fillStyle = '#140f19'; ctx.fillRect(mx - 2, my - 2, mw + 4, 14);
      const mfill = mw * f.meter / 100;
      ctx.fillStyle = full ? (Math.floor(this.t * 8) % 2 ? '#fff' : '#ffd23c') : '#c99a1a';
      ctx.fillRect(right ? mx + mw - mfill : mx, my, mfill, 10);
      const label = full ? (this.twoP || !right ? `SPECIAL READY  [${isTouch && !this.twoP ? 'SP' : keyLabel(BIND[right ? 'p2' : 'p1'].special)}]` : 'SPECIAL READY') : 'SPECIAL';
      smallText(label, right ? mx - 10 : mx + mw + 10, my + 5, 15, full ? '#ffd23c' : '#c9b8d6', right ? 'right' : 'left');
    });
    ctx.fillStyle = '#140f19'; ctx.fillRect(W / 2 - 38, 18, 76, 52);
    bigText(String(Math.ceil(this.timer)), 40, 46, this.timer < 10 ? '#ff5a50' : '#fff', '#140f19');
  },

  // Tag Team HUD: the two fighters on stage get big bars; their partners wait underneath
  drawTagHUD() {
    const bw = 480, bh = 24, y = 30, L = this.live();
    [0, 1].forEach(t => {
      const wr = this.teamMode === 'wrestle';
      const f = L.find(x => x.team === t && !x.leaving) || L.find(x => x.team === t), right = t === 1, x0 = right ? W - 40 - bw : 40;
      const me = f && net.active && f.slot === net.mySlot;
      const dots = wr ? `  ${'●'.repeat(this.teamWins[t])}${'○'.repeat(Math.max(0, this.roundsToWin - this.teamWins[t]))}` : '';
      smallText(right ? `${dots.trim()}  TEAM ${TEAM_NAMES[t]}` : `TEAM ${TEAM_NAMES[t]}${dots}`, right ? x0 + bw : x0, y - 14, 16, TEAM_COL2[t], right ? 'right' : 'left');
      ctx.fillStyle = TEAM_COL[t]; ctx.fillRect(x0 - 5, y - 5, bw + 10, bh + 10);
      ctx.fillStyle = '#140f19'; ctx.fillRect(x0 - 2, y - 2, bw + 4, bh + 4);
      ctx.fillStyle = '#463c46'; ctx.fillRect(x0, y, bw, bh);
      if (!f) return;
      for (const [v, col] of [[f.trail, '#ffe696'], [f.hp, f.look.color]]) {
        const w = bw * Math.max(0, v) / 100;
        ctx.fillStyle = col; ctx.fillRect(right ? x0 + bw - w : x0, y, w, bh);
      }
      smallText(`${f.tag}${me ? ' (YOU)' : ''} · ${f.char.name}`, right ? x0 + bw : x0, y + bh + 18, 22, '#fff', right ? 'right' : 'left');
      // the team, in fighting order: on stage / waiting / out
      const q = (this.tagQ && this.tagQ[t]) || this.fighters.filter(m => m.team === t).map(m => m.slot);
      q.forEach((slot, k) => {
        const m = this.fighters[slot]; if (!m) return;
        const cx = right ? x0 + bw - 210 - k * 120 : x0 + 210 + k * 120, cy = y + bh + 18;
        const st = m.elim ? 'OUT' : !m.out ? 'FIGHTING' : wr ? `CORNER · ${Math.ceil(m.hp)} HP` : 'NEXT';
        ctx.fillStyle = 'rgba(14,9,22,.85)'; ctx.fillRect(cx - 56, cy - 15, 112, 32);
        ctx.strokeStyle = m.elim ? '#5a4a5a' : !m.out ? '#ffd23c' : TEAM_COL[t]; ctx.lineWidth = 2; ctx.strokeRect(cx - 56, cy - 15, 112, 32);
        smallText(m.char.name, cx, cy - 4, 14, m.elim ? '#777' : m.look.color);
        smallText(st, cx, cy + 9, 10, m.elim ? '#ff5a50' : !m.out ? '#ffd23c' : '#c9b8d6');
      });
      // special meter
      const mw = 240, my = y + bh + 52, full = f.meter >= 100, mx = right ? x0 + bw - mw : x0;
      ctx.fillStyle = '#140f19'; ctx.fillRect(mx - 2, my - 2, mw + 4, 14);
      const mfill = mw * f.meter / 100;
      ctx.fillStyle = full ? (Math.floor(this.t * 8) % 2 ? '#fff' : '#ffd23c') : '#c99a1a';
      ctx.fillRect(right ? mx + mw - mfill : mx, my, mfill, 10);
      const key = full && !net.active ? this.specialKeyOf(f) : null;
      smallText(full ? (key ? `SPECIAL READY  [${key}]` : 'SPECIAL READY') : 'SPECIAL', right ? mx - 10 : mx + mw + 10, my + 5, 15, full ? '#ffd23c' : '#c9b8d6', right ? 'right' : 'left');
    });
    ctx.fillStyle = '#140f19'; ctx.fillRect(W / 2 - 38, 18, 76, 52);
    bigText(String(Math.ceil(this.timer)), 40, 46, this.timer < 10 ? '#ff5a50' : '#fff', '#140f19');
  },

  // Rumble HUD: one compact panel per fighter, timer on top (grouped by team in Team Battle)
  drawCrowdHUD() {
    const F = this.teamMode === 'team' ? [...this.fighters].sort((a, b) => a.team - b.team || a.slot - b.slot) : this.fighters;
    const n = F.length, gap = 16, pw = (W - 60 - gap * (n - 1)) / n, y = 66;
    ctx.fillStyle = '#140f19'; ctx.fillRect(W / 2 - 36, 6, 72, 48);
    bigText(String(Math.ceil(this.timer)), 36, 31, this.timer < 10 ? '#ff5a50' : '#fff', '#140f19');
    if (this.teamMode === 'team') {
      smallText(`TEAM ${TEAM_NAMES[0]}  ${'●'.repeat(this.teamWins[0])}${'○'.repeat(Math.max(0, this.roundsToWin - this.teamWins[0]))}`, 30, 30, 20, TEAM_COL2[0], 'left');
      smallText(`${'○'.repeat(Math.max(0, this.roundsToWin - this.teamWins[1]))}${'●'.repeat(this.teamWins[1])}  TEAM ${TEAM_NAMES[1]}`, W - 30, 30, 20, TEAM_COL2[1], 'right');
    }
    F.forEach((f, i) => {
      const x = 30 + i * (pw + gap), out = f.hp <= 0, me = net.active && f.slot === net.mySlot, team = this.teamMode === 'team';
      ctx.globalAlpha = out ? 0.45 : 1;
      ctx.fillStyle = 'rgba(14,9,22,.75)'; ctx.fillRect(x - 4, y - 6, pw + 8, 64);
      if (team) { ctx.fillStyle = TEAM_COL[f.team]; ctx.fillRect(x - 4, y - 10, pw + 8, 5); }
      if (me) { ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2; ctx.strokeRect(x - 4, y - 6, pw + 8, 64); }
      smallText(`${f.tag}${me ? ' (YOU)' : ''} · ${f.char.name}`, x, y + 6, 17, out ? '#aaa' : '#fff', 'left');
      for (let k = 0; k < this.roundsToWin; k++) {
        ctx.beginPath(); ctx.arc(x + pw - 8 - k * 18, y + 6, 6, 0, Math.PI * 2);
        ctx.fillStyle = k < f.wins ? '#ffd23c' : 'rgba(255,255,255,.2)'; ctx.fill();
      }
      ctx.fillStyle = '#463c46'; ctx.fillRect(x, y + 18, pw, 16);
      ctx.fillStyle = '#ffe696'; ctx.fillRect(x, y + 18, pw * Math.max(0, f.trail) / 100, 16);
      ctx.fillStyle = f.look.color; ctx.fillRect(x, y + 18, pw * Math.max(0, f.hp) / 100, 16);
      const full = f.meter >= 100;
      ctx.fillStyle = '#140f19'; ctx.fillRect(x, y + 40, pw, 8);
      ctx.fillStyle = full ? (Math.floor(this.t * 8) % 2 ? '#fff' : '#ffd23c') : '#c99a1a';
      ctx.fillRect(x, y + 40, pw * f.meter / 100, 8);
      if (out) smallText(f.respawnT > 0 ? 'COMING BACK…' : team && !f.revived ? 'DOWN' : 'OUT', x + pw / 2, y + 26, 20, f.respawnT > 0 ? '#ffd23c' : '#ff5a50');
      ctx.globalAlpha = 1;
      if (this.rule === 'lives') smallText(`${'♥'.repeat(Math.max(0, f.lives || 0))}${'♡'.repeat(Math.max(0, 3 - (f.lives || 0)))}`, x, y + 72, 20, '#ff6b8a', 'left');
      if (this.rule === 'koth') {
        ctx.fillStyle = '#140f19'; ctx.fillRect(x, y + 64, pw, 12);
        ctx.fillStyle = '#ffd23c'; ctx.fillRect(x, y + 64, pw * Math.min(1, (f.pts || 0) / HILL_GOAL), 12);
        smallText(`👑 ${Math.floor(f.pts || 0)} / ${HILL_GOAL}`, x + pw, y + 86, 15, '#ffd23c', 'right');
      }
      ctx.globalAlpha = 1;
      // name tag above each fighter so you can tell who is who
      if (!out && f.alpha > 0.3) smallText(f.tag + (me ? ' ★' : ''), f.skel.head[0], f.skel.head[1] - 38 * f.sc, 14, team ? TEAM_COL2[f.team] : f.look.color, 'center', 0.85);
    });
  },
};

// Host side: log cosmetic moments so online guests can replay them
netHook(game, 'effect', (type, pt, dmg) => ['e', type, Math.round(pt[0]), Math.round(pt[1]), Math.round(dmg || 0)]);
netHook(game, 'sparks', (pt, n, color, dir) => ['k', Math.round(pt[0]), Math.round(pt[1]), n, color, dir]);
netHook(game, 'dust', (x, size) => ['d', Math.round(x), r2(size)]);
netHook(game, 'poof', pt => ['p', Math.round(pt[0]), Math.round(pt[1])]);
netHook(game, 'shatter', pt => ['x', Math.round(pt[0]), Math.round(pt[1])]);
netHook(game, 'comboPop', (f, n) => ['c', f.slot, n]);
netHook(game, 'callout', (f, text) => ['o', f.slot, text]);

// ---------------------------------------------------------------------------
// Pointer (menus, select screens, skip, rematch)
// ---------------------------------------------------------------------------
canvas.addEventListener('pointerdown', e => {
  initAudio();
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
  const inside = ([rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
  if (game.screen === 'loading') return game.toTitle();
  if (isTouch && game.touchBack() && inside([14, 12, 150, 52])) { pressed.add('Escape'); sfx.blip(); return; }
  if (isTouch && game.musicBtn() && inside(game.musicBtn())) { setMusic(!musicOn); sfx.blip(); return; }
  if (game.screen === 'fight' && game.mode === 'training' && !game.paused && inside(game.dummyBtn())) { pressed.add('KeyR'); return; }
  if (game.screen === 'controls') return game.clickControls(x, y);
  if (game.screen === 'bracket') return game.bracketClick(x, y);
  if (game.screen === 'title') {
    game.menuRects.forEach((rc, i) => { if (inside(rc)) { game.menuSel = i; game.choose(i); } });
    return;
  }
  if (game.screen === 'select') {
    const s = game.sel;
    if (inside(RAND_BTN)) {
      if (!s.lock[0]) { s.c[0] = randChar(); s.lock[0] = true; sfx.lock(); if (!game.twoP) { s.roll = 0.9; s.rollT = 0; } }
      else if (game.twoP && !s.lock[1]) { s.c[1] = randChar(s.c[0]); s.lock[1] = true; sfx.lock(); }
      s.rnd = [false, false];
      return;
    }
    ROSTER.forEach((c, i) => {
      if (!inside(game.cardRect(i))) return;
      if (!s.lock[0]) { s.c[0] = i; s.lock[0] = true; sfx.lock(); if (!game.twoP) { s.roll = 0.9; s.rollT = 0; } }
      else if (game.twoP && !s.lock[1]) { s.c[1] = i; s.lock[1] = true; sfx.lock(); }
    });
    return;
  }
  if (game.screen === 'stage') {
    (game.stageRects || []).forEach((rc, i) => { if (inside(rc)) { game.stageSel = i; sfx.select(); game.startMatch(); } });
    return;
  }
  if (game.screen === 'story') return game.advanceScene();
  if (game.screen === 'online') {
    if (net.view === 'unavailable') return game.toTitle();
    if (net.view === 'p2pwait') return;
    if (net.view === 'code') {
      if (!net.rowRects.some(inside)) return;
      const c = prompt('Enter the 4-letter game code');
      if (c) net.joinCode(c.trim());
      return;
    }
    net.rowRects.forEach((rc, i) => {
      if (!inside(rc)) return;
      net.sel = i;
      if (net.view === 'menu') { sfx.select(); net.menuItems()[i].act(); }
      else if (net.view === 'lobby') net.changeRow(net.lobbyRows()[i], 1, true);
    });
    return;
  }
  if (game.screen === 'rsetup') {
    (game.rowRects || []).forEach((rc, i) => { if (inside(rc)) { game.rumble.row = i; game.rumbleRow(i, 1, true); } });
    return;
  }
  if (game.screen === 'rselect') {
    const s = game.rumble.sel;
    if (inside(RAND_BTN)) {
      const slot = s.ctrl.findIndex((cc, j) => cc !== 'cpu' && !s.lock[j]);
      if (slot >= 0) { s.c[slot] = randChar(); s.rnd[slot] = false; s.lock[slot] = true; sfx.lock(); }
      return;
    }
    ROSTER.forEach((c, i) => {
      if (!inside(game.cardRect(i))) return;
      const slot = s.ctrl.findIndex((cc, j) => cc !== 'cpu' && !s.lock[j]);
      if (slot >= 0) { s.c[slot] = i; s.lock[slot] = true; sfx.lock(); }
    });
    return;
  }
  if (game.screen === 'fight' && game.phase === 'over' && game.phaseT > 1) {
    if (net.role) { if (net.role === 'host') net.startGame(); return; }
    if (game.mode !== 'story') return game.startMatch();
    if (game.champ === game.p1) return game.storyWon();
    game.story.continues++; game.startStoryFight(game.story.chapter);
  }
});

// ---------------------------------------------------------------------------
// Boot: play the intro video as the loading screen
// ---------------------------------------------------------------------------
video.addEventListener('error', () => { if (game.screen === 'loading') game.toTitle(); });
net.init();
video.play().catch(() => {});
setTimeout(() => { if (game.screen === 'loading' && video.readyState === 0) game.toTitle(); }, 4000);

let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  pollPads();
  game.update(dt);
  game.draw();
  pressed.clear();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
