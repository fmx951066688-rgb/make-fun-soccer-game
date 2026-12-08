// Riverside Cup — every tuning number and colour in one place.
// The pitch is a fixed 1280x800 logical area; the renderer draws it 1:1, so no
// rule below depends on the screen size. A 5-a-side street cup: boards keep the
// ball in play, no offside, one 2:00 period, then full time.
export const CANVAS = { width: 1280, height: 800 };

export const HUD = { top: 56, bottom: 744 };

export const PITCH = {
  x: 64,
  y: 72,
  width: 1152,
  height: 656,
  goalMouth: 168,
  goalDepth: 30,
  lineWidth: 3,
};

export const MATCH_SECONDS = 120;

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 13,
  accel: 1500,
  maxSpeed: 235,
  sprintMultiplier: 1.35,
  tackleRadius: 24,
  stealHold: 0.32,
  stealCooldown: 0.7,
};

export const KEEPER = {
  radius: 13,
  maxSpeed: 180,
  diveSpeed: 180,
  catchRadius: 24,
  fastBallRadius: 16,
  catchRadius: 24,
  holdSeconds: 0.9,
};

export const BALL = {
  radius: 8,
  friction: 1.55,
  passSpeed: 560,
  shootMin: 720,
  shootMax: 980,
  dribbleOffset: 20,
  looseTrapSpeed: 320,
  wallBounce: 0.62,
  postBounce: 0.7,
};

export const STAMINA = {
  max: 100,
  sprintDrain: 24,
  regen: 13,
  sprintFloor: 15,
};

export const TEAMS = [
  {
    key: 'home',
    name: 'Riverside Rovers',
    short: 'ROV',
    attackX: 1,
    shirt: '#2f6df6',
    shirtDark: '#1d4ed8',
    trim: '#ffffff',
    players: [
      { number: 1, name: 'Okafor', role: 'keeper' },
      { number: 4, name: 'Mensah', role: 'defender' },
      { number: 8, name: 'Duarte', role: 'midfield' },
      { number: 10, name: 'Kovac', role: 'midfield' },
      { number: 9, name: 'Lindqvist', role: 'forward' },
    ],
  },
  {
    key: 'away',
    name: 'Harbor Athletic',
    short: 'HAR',
    attackX: -1,
    shirt: '#e5484d',
    shirtDark: '#b91c1c',
    trim: '#ffffff',
    players: [
      { number: 1, name: 'Ferreira', role: 'keeper' },
      { number: 3, name: 'Tanaka', role: 'defender' },
      { number: 6, name: 'Osei', role: 'midfield' },
      { number: 7, name: 'Novak', role: 'midfield' },
      { number: 11, name: 'Bergstrom', role: 'forward' },
    ],
  },
];

/** Formation spots as fractions of the pitch, from the team's own goal outward. */
export const FORMATION = {
  keeper: { x: 0.045, y: 0.5 },
  defender: { x: 0.24, y: 0.5 },
  midfield: [
    { x: 0.45, y: 0.3 },
    { x: 0.45, y: 0.7 },
  ],
  forward: { x: 0.66, y: 0.5 },
};

export const PALETTE = {
  page: '#0b1220',
  apron: '#12351f',
  pitchA: '#2e9e4f',
  pitchB: '#2a9448',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.85)',
  text: '#eef1f5',
  muted: '#9aa5b1',
  panel: '#101828',
  panelEdge: '#263445',
  gold: '#f2c94c',
  banner: '#f8fafc',
  logText: '#cbd5e1',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Crowd dots drawn in the apron around the pitch. */
export const CROWD_COUNT = 300;
