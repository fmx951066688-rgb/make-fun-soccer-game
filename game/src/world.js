// Riverside Cup — the match itself: players, ball, physics, AI, the clock and
// the log. Pure logic, no DOM: the same file runs in a browser and in Node, so
// a whole match can be simulated headlessly to check the rules hold.
import {
  BALL,
  CROWD_COUNT,
  FORMATION,
  KEEPER,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
  STAMINA,
  STEP,
  TEAMS,
} from './config.js';
import { makeRng, pick, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';
export const SCREEN_PAUSED = 'paused';

const GOAL_CELEBRATION = 2.6;
const SHOOT_RANGE = 340;
const CENTER = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
const MOUTH_HALF = PITCH.goalMouth / 2;
const GOAL_Y = CENTER.y;

function goalLineX(team) {
  // The line the team defends: home defends the left line, away the right.
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The formation spot of a player, as a point on the pitch. */
export function formationSpot(state, player) {
  const team = TEAMS[player.team];
  const spot =
    player.role === 'keeper'
      ? FORMATION.keeper
      : player.role === 'defender'
        ? FORMATION.defender
        : player.role === 'forward'
          ? FORMATION.forward
          : FORMATION.midfield[player.idx - 2];
  const fx = team.attackX === 1 ? spot.x : 1 - spot.x;
  const baseX = PITCH.x + fx * PITCH.width;
  const baseY = PITCH.y + spot.y * PITCH.height;
  // Outfielders drift toward the ball so the shape follows play.
  if (player.role === 'keeper') return { x: baseX, y: baseY };
  const ball = state.ball;
  return {
    x: clamp(baseX + (ball.x - CENTER.x) * 0.16, PITCH.x + 30, PITCH.x + PITCH.width - 30),
    y: clamp(baseY + (ball.y - CENTER.y) * 0.2, PITCH.y + 30, PITCH.y + PITCH.height - 30),
  };
}

function makePlayer(team, idx, rng) {
  const def = TEAMS[team].players[idx];
  return {
    team,
    idx,
    number: def.number,
    name: def.name,
    role: def.role,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: team === 0 ? 0 : Math.PI,
    stamina: STAMINA.max,
    stealT: 0,
    cool: 0,
    holdT: 0,
    shootCool: 0,
    ai: { tx: 0, ty: 0, until: 0, pass: false, shoot: false, passTo: null },
    seedJitter: range(rng, -14, 14),
  };
}

function makeCrowd(rng) {
  const dots = [];
  for (let i = 0; i < CROWD_COUNT; i += 1) {
    // Dots live in the apron around the pitch: top, bottom and both sides.
    const side = Math.floor(rng() * 4);
    let x;
    let y;
    if (side === 0) {
      x = range(rng, PITCH.x - 46, PITCH.x + PITCH.width + 46);
      y = range(rng, 58, PITCH.y - 8);
    } else if (side === 1) {
      x = range(rng, PITCH.x - 46, PITCH.x + PITCH.width + 46);
      y = range(rng, PITCH.y + PITCH.height + 8, 742);
    } else if (side === 2) {
      x = range(rng, 8, PITCH.x - 8);
      y = range(rng, PITCH.y, PITCH.y + PITCH.height);
    } else {
      x = range(rng, PITCH.x + PITCH.width + 8, 1272);
      y = range(rng, PITCH.y, PITCH.y + PITCH.height);
    }
    dots.push({ x, y, hue: Math.floor(range(rng, 0, 360)), phase: range(rng, 0, Math.PI * 2) });
  }
  return dots;
}

export function createWorld(seed = 'riverside-5') {
  const rng = makeRng(seed);
  const state = {
    seed,
    rng,
    screen: SCREEN_TITLE,
    phase: 'kickoff',
    phaseT: 0,
    clock: MATCH_SECONDS,
    score: [0, 0],
    stats: { shots: [0, 0], saves: [0, 0] },
    players: [],
    ball: { x: CENTER.x, y: CENTER.y, z: 0, vz: 0, vx: 0, vy: 0, owner: null, passTo: null, lastTouch: 0 },
    controlled: null,
    kickoffTeam: 0,
    goalScorer: null,
    lastShooter: null,
    log: [],
    crowd: 0.25,
    confetti: [],
    crowdDots: makeCrowd(rng),
    events: [],
    time: 0,
  };
  for (let team = 0; team < 2; team += 1) {
    for (let idx = 0; idx < 5; idx += 1) state.players.push(makePlayer(team, idx, rng));
  }
  resetPositions(state, 0);
  state.ball.owner = state.players[4];
  state.controlled = state.players[4];
  logEvent(state, 'Kick-off — Riverside Rovers get us going');
  return state;
}

function logEvent(state, text) {
  const elapsed = MATCH_SECONDS - state.clock;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(Math.floor(elapsed % 60)).padStart(2, '0');
  state.log.push({ t: `${mm}:${ss}`, text });
  if (state.log.length > 5) state.log.shift();
}

export function resetPositions(state, kickoffTeam) {
  for (const player of state.players) {
    const spot = formationSpot(state, player);
    player.x = spot.x + player.seedJitter;
    player.y = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.stealT = 0;
    player.cool = 0;
    player.holdT = 0;
    player.face = player.team === 0 ? 0 : Math.PI;
    if (player.role === 'forward' && player.team === kickoffTeam) {
      player.x = CENTER.x + (player.team === 0 ? -26 : 26);
      player.y = CENTER.y;
    }
  }
  state.ball.x = CENTER.x;
  state.ball.y = CENTER.y;
  state.ball.z = 0;
  state.ball.vz = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.passTo = null;
  state.ball.lastTouch = kickoffTeam;
  state.ball.owner = state.players[kickoffTeam === 0 ? 4 : 9];
  state.kickoffTeam = kickoffTeam;
  state.controlled = state.ball.owner;
  state.goalScorer = null;
}

function switchControl(state, player) {
  if (player && player.team === 0 && player.role !== 'keeper') state.controlled = player;
}

/** The home outfielder nearest the ball takes control. */
function nearestHomeOutfielder(state) {
  let best = null;
  let bestD = Infinity;
  for (const player of state.players) {
    if (player.team !== 0 || player.role === 'keeper') continue;
    const d = dist(player.x, player.y, state.ball.x, state.ball.y);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  return best;
}

function teamHasBall(state, team) {
  return state.ball.owner !== null && state.ball.owner.team === team;
}

function passTo(state, from, to) {
  if (!to || to === from) return false;
  const ball = state.ball;
  const lead = 0.22;
  const tx = to.x + to.vx * lead;
  const ty = to.y + to.vy * lead;
  const d = dist(ball.x, ball.y, tx, ty);
  if (d < 4) return false;
  ball.owner = null;
  ball.passTo = to;
  ball.lastTouch = from.team;
  ball.vx = ((tx - ball.x) / d) * BALL.passSpeed;
  ball.vy = ((ty - ball.y) / d) * BALL.passSpeed;
  ball.vz = 0;
  from.face = Math.atan2(ty - from.y, tx - from.x);
  state.events.push('pass');
  return true;
}

function shootAtGoal(state, shooter) {
  const ball = state.ball;
  const gx = attackGoalX(shooter.team);
  const distance = dist(ball.x, ball.y, gx, GOAL_Y);
  const staminaFactor = 0.85 + (shooter.stamina / STAMINA.max) * 0.25;
  // Placement across the whole mouth: a shot down the middle meets the keeper,
  // a shot in the corner beats the dive. Tired legs spray it wider.
  const error = range(state.rng, -1, 1) * 80 * (2 - staminaFactor);
  const aimY = clamp(GOAL_Y + error, GOAL_Y - MOUTH_HALF + 4, GOAL_Y + MOUTH_HALF - 4);
  const speed = clamp(BALL.shootMin + distance * 0.55, BALL.shootMin, BALL.shootMax) * staminaFactor;
  const d = dist(ball.x, ball.y, gx, aimY);
  ball.owner = null;
  ball.passTo = null;
  ball.lastTouch = shooter.team;
  ball.vx = ((gx - ball.x) / d) * speed;
  ball.vy = ((aimY - ball.y) / d) * speed;
  ball.vz = 235;
  shooter.face = Math.atan2(aimY - shooter.y, gx - shooter.x);
  shooter.stamina = Math.max(0, shooter.stamina - 6);
  state.stats.shots[shooter.team] += 1;
  state.lastShooter = shooter;
  state.events.push('kick');
}

function openTeammate(state, from, ahead) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== from.team || mate === from) continue;
    const d = dist(from.x, from.y, mate.x, mate.y);
    if (d < 40) continue;
    let pressure = 0;
    for (const opp of state.players) {
      if (opp.team === from.team) continue;
      pressure += 1 / (1 + dist(mate.x, mate.y, opp.x, opp.y) / 60);
    }
    const forwardness = ahead ? (mate.x - from.x) * TEAMS[from.team].attackX : 0;
    const score = forwardness * 1.6 - pressure * 90 - d * 0.12;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/** What a bot-controlled player does this step. */
function botThink(state, player) {
  const ball = state.ball;
  const ai = player.ai;
  if (state.time < ai.until) return ai;
  ai.until = state.time + 0.12;
  ai.pass = false;
  ai.shoot = false;
  ai.passTo = null;
  const gx = attackGoalX(player.team);
  const goalDist = dist(player.x, player.y, gx, GOAL_Y);
  if (ball.owner === player) {
    // With the ball: drive at goal, shoot in range, pass when pressed.
    let nearestOpp = Infinity;
    for (const opp of state.players) {
      if (opp.team !== player.team) nearestOpp = Math.min(nearestOpp, dist(player.x, player.y, opp.x, opp.y));
    }
    if (goalDist < SHOOT_RANGE && Math.abs(player.y - GOAL_Y) < 300 && player.shootCool <= 0 && state.rng() < 0.3) {
      ai.shoot = true;
      player.shootCool = 1.4;
    } else if (nearestOpp < 36) {
      ai.passTo = openTeammate(state, player, true);
      ai.pass = ai.passTo !== null;
    }
    const wobble = player.role === 'forward' ? 0 : 60;
    ai.tx = gx + (player.team === 0 ? -40 : 40);
    ai.ty = clamp(GOAL_Y + range(state.rng, -wobble, wobble), PITCH.y + 40, PITCH.y + PITCH.height - 40);
    ai.sprint = nearestOpp > 60 && goalDist > 200;
    return ai;
  }
  if (ball.owner !== null && ball.owner.team === player.team) {
    // A teammate has it: spread to a support spot.
    const spot = formationSpot(state, player);
    ai.tx = spot.x;
    ai.ty = spot.y;
    ai.sprint = false;
    return ai;
  }
  // Chasing: the closest outfielder hunts the carrier (or the loose ball).
  let closest = null;
  let closestD = Infinity;
  for (const mate of state.players) {
    if (mate.team !== player.team || mate.role === 'keeper') continue;
    const d = dist(mate.x, mate.y, ball.x, ball.y);
    if (d < closestD) {
      closestD = d;
      closest = mate;
    }
  }
  if (closest === player) {
    const tx = ball.owner ? ball.owner.x + ball.owner.vx * 0.12 : ball.x;
    const ty = ball.owner ? ball.owner.y + ball.owner.vy * 0.12 : ball.y;
    ai.tx = tx;
    ai.ty = ty;
    ai.sprint = closestD > 140;
  } else {
    const spot = formationSpot(state, player);
    ai.tx = spot.x;
    ai.ty = spot.y;
    ai.sprint = false;
  }
  return ai;
}

function keeperThink(state, keeper) {
  const ball = state.ball;
  const lineX = goalLineX(keeper.team);
  const out = keeper.team === 0 ? 26 : -26;
  const homeX = lineX + out;
  let tx = homeX;
  let ty = clamp(ball.y, GOAL_Y - MOUTH_HALF - 30, GOAL_Y + MOUTH_HALF + 30);
  let sprint = false;
  if (keeper.holdT > 0) {
    tx = homeX;
    ty = keeper.y;
  } else if (ball.owner === null && ball.z < 40) {
    // A shot on its way in: dive for where it crosses the line. The keeper
    // commits late and reads the flight with error, so a well-placed shot
    // beats the dive; a shot straight at the keeper is smothered.
    const towardGoal = keeper.team === 0 ? ball.vx < -60 : ball.vx > 60;
    if (towardGoal) {
      const t = (lineX - ball.x) / ball.vx;
      if (t > 0 && t < 0.25) {
        const crossY = ball.y + ball.vy * t + range(state.rng, -35, 35);
        if (Math.abs(crossY - GOAL_Y) < MOUTH_HALF + 40) {
          tx = lineX + out * 0.4;
          ty = clamp(crossY, GOAL_Y - MOUTH_HALF - 20, GOAL_Y + MOUTH_HALF + 20);
          sprint = true;
          return { tx, ty, sprint };
        }
      }
    }
    const d = dist(keeper.x, keeper.y, ball.x, ball.y);
    if (d < 210 && dist(ball.x, ball.y, lineX, GOAL_Y) < 170) {
      tx = ball.x;
      ty = ball.y;
      sprint = true;
    }
  }
  return { tx, ty, sprint };
}

function movePlayer(state, player, tx, ty, sprint, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  let speed = PLAYER.maxSpeed;
  if (sprint && player.stamina > STAMINA.sprintFloor) {
    speed *= PLAYER.sprintMultiplier;
    player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
  } else {
    player.stamina = Math.min(STAMINA.max, player.stamina + STAMINA.regen * dt);
  }
  if (player.role === 'keeper') speed = sprint ? KEEPER.diveSpeed : KEEPER.maxSpeed;
  if (d > 4) {
    const wantX = (dx / d) * speed;
    const wantY = (dy / d) * speed;
    player.vx += (wantX - player.vx) * Math.min(1, 10 * dt);
    player.vy += (wantY - player.vy) * Math.min(1, 10 * dt);
    player.face = Math.atan2(dy, dx);
  } else {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(1 - 8 * dt, 0);
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
  player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  if (player.role === 'keeper') {
    const lineX = goalLineX(player.team);
    const minX = Math.min(lineX, lineX + (player.team === 0 ? 170 : -170));
    const maxX = Math.max(lineX, lineX + (player.team === 0 ? 170 : -170));
    player.x = clamp(player.x, minX, maxX);
  }
  if (player.cool > 0) player.cool -= dt;
}

function separatePlayers(state) {
  const list = state.players;
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function stepBall(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + Math.cos(o.face) * BALL.dribbleOffset;
    ball.y = o.y + Math.sin(o.face) * BALL.dribbleOffset;
    ball.z = 0;
    ball.vz = 0;
    ball.vx = o.vx;
    ball.vy = o.vy;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 900 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Boards: the ball rebounds everywhere except the goal mouths.
  const inMouth = Math.abs(ball.y - GOAL_Y) < MOUTH_HALF - 2 && ball.z < 40;
  if (!inMouth) {
    if (ball.x < PITCH.x + BALL.radius && ball.vx < 0) {
      ball.x = PITCH.x + BALL.radius;
      ball.vx = -ball.vx * BALL.wallBounce;
      state.events.push('bounce');
    } else if (ball.x > PITCH.x + PITCH.width - BALL.radius && ball.vx > 0) {
      ball.x = PITCH.x + PITCH.width - BALL.radius;
      ball.vx = -ball.vx * BALL.wallBounce;
      state.events.push('bounce');
    }
  }
  if (ball.y < PITCH.y + BALL.radius && ball.vy < 0) {
    ball.y = PITCH.y + BALL.radius;
    ball.vy = -ball.vy * BALL.wallBounce;
    state.events.push('bounce');
  } else if (ball.y > PITCH.y + PITCH.height - BALL.radius && ball.vy > 0) {
    ball.y = PITCH.y + PITCH.height - BALL.radius;
    ball.vy = -ball.vy * BALL.wallBounce;
    state.events.push('bounce');
  }
  // Posts: the four mouth corners knock the ball away.
  for (const px of [PITCH.x, PITCH.x + PITCH.width]) {
    for (const py of [GOAL_Y - MOUTH_HALF, GOAL_Y + MOUTH_HALF]) {
      const d = dist(ball.x, ball.y, px, py);
      if (d < BALL.radius + 5 && d > 0.01) {
        const nx = (ball.x - px) / d;
        const ny = (ball.y - py) / d;
        ball.x = px + nx * (BALL.radius + 5);
        ball.y = py + ny * (BALL.radius + 5);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx * BALL.postBounce;
          ball.vy -= 2 * dot * ny * BALL.postBounce;
          state.events.push('bounce');
        }
      }
    }
  }
}

function checkGoal(state) {
  const ball = state.ball;
  if (ball.owner || ball.z >= 40) return false;
  if (Math.abs(ball.y - GOAL_Y) >= MOUTH_HALF - 2) return false;
  if (ball.x < PITCH.x - 2) {
    onGoal(state, 1);
    return true;
  }
  if (ball.x > PITCH.x + PITCH.width + 2) {
    onGoal(state, 0);
    return true;
  }
  return false;
}

function onGoal(state, scoringTeam) {
  const scorer = state.lastShooter && state.lastShooter.team === scoringTeam ? state.lastShooter : null;
  state.score[scoringTeam] += 1;
  state.goalScorer = scorer;
  state.phase = 'goal';
  state.phaseT = 0;
  state.screen = SCREEN_GOAL;
  state.crowd = 1;
  state.ball.owner = null;
  state.ball.vx = 0;
  state.ball.vy = 0;
  const teamName = TEAMS[scoringTeam].name;
  const who = scorer ? ` — ${scorer.name}` : '';
  logEvent(state, `GOAL! ${teamName}${who} — ${state.score[0]}-${state.score[1]}`);
  state.events.push('goal');
  spawnConfetti(state);
}

function spawnConfetti(state) {
  const gx = state.score[0] > state.score[1] ? PITCH.x + PITCH.width : PITCH.x;
  const colors = ['#f2c94c', '#2f6df6', '#e5484d', '#ffffff', '#34d399'];
  for (let i = 0; i < 90; i += 1) {
    state.confetti.push({
      x: gx + range(state.rng, -30, 30),
      y: GOAL_Y + range(state.rng, -80, 80),
      vx: range(state.rng, -160, 160) + (gx < CENTER.x ? 120 : -120),
      vy: range(state.rng, -260, -40),
      color: pick(state.rng, colors),
      life: range(state.rng, 1.4, 2.4),
      size: range(state.rng, 3, 7),
    });
  }
}

function stepConfetti(state, dt) {
  for (const c of state.confetti) {
    c.life -= dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy += 420 * dt;
    c.vx *= 1 - 1.4 * dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < 800);
}

function tryTrapAndSteal(state, dt) {
  const ball = state.ball;
  if (ball.owner) {
    const carrier = ball.owner;
    if (carrier.holdT > 0) return;
    for (const opp of state.players) {
      if (opp.team === carrier.team || opp.role === 'keeper' || opp.cool > 0) continue;
      const d = dist(opp.x, opp.y, carrier.x, carrier.y);
      if (d < PLAYER.tackleRadius) {
        opp.stealT += dt;
        if (opp.stealT >= PLAYER.stealHold) {
          ball.owner = opp;
          ball.lastTouch = opp.team;
          opp.stealT = 0;
          opp.cool = PLAYER.stealCooldown;
          carrier.cool = PLAYER.stealCooldown;
          switchControl(state, opp);
          logEvent(state, `${opp.name} wins it back for ${TEAMS[opp.team].name}`);
          state.events.push('kick');
          return;
        }
      } else {
        opp.stealT = Math.max(0, opp.stealT - dt * 2);
      }
    }
    return;
  }
  // Loose ball: a slow ball is trapped; a keeper smothers one near goal.
  const speed = Math.hypot(ball.vx, ball.vy);
  for (const player of state.players) {
    const d = dist(player.x, player.y, ball.x, ball.y);
    // The intended receiver traps a pass on arrival, whatever its speed.
    if (ball.passTo === player && d < 24 && ball.z < 26) {
      ball.owner = player;
      ball.passTo = null;
      ball.lastTouch = player.team;
      ball.vx = 0;
      ball.vy = 0;
      switchControl(state, player);
      state.events.push('pass');
      return;
    }
    if (player.role === 'keeper') {
      // A keeper reaches a ball at chest height: a rising shot (apex ~31) is
      // saveable when the keeper is placed to meet it; a lob over the bar is not.
      // A fast ball needs a fingertip: the effective radius shrinks with speed.
      const reach = speed >= 640 ? KEEPER.fastBallRadius : KEEPER.catchRadius;
      if (d < reach && ball.z < 40) {
        if (speed < 640) {
          ball.owner = player;
          ball.passTo = null;
          ball.lastTouch = player.team;
          ball.vx = 0;
          ball.vy = 0;
          player.holdT = KEEPER.holdSeconds;
          state.stats.saves[player.team] += 1;
          logEvent(state, `Save! ${player.name} smothers it`);
          state.events.push('save');
          return;
        }
        // A fast shot the keeper gets a glove to is parried away.
        const away = player.team === 0 ? 1 : -1;
        ball.vx = away * range(state.rng, 300, 460);
        ball.vy = range(state.rng, -320, 320);
        ball.vz = 130;
        ball.passTo = null;
        ball.lastTouch = player.team;
        state.stats.saves[player.team] += 1;
        logEvent(state, `Save! ${player.name} parries it away`);
        state.events.push('save');
        return;
      }
      continue;
    }
    if (d < 18 && speed < BALL.looseTrapSpeed && ball.z < 26) {
      ball.owner = player;
      ball.passTo = null;
      ball.lastTouch = player.team;
      switchControl(state, player);
      return;
    }
    if (ball.passTo && d < 16 && ball.z < 26) {
      // An opponent cutting across a pass lane intercepts it.
      if (player.team !== ball.lastTouch) {
        ball.owner = player;
        ball.passTo = null;
        ball.lastTouch = player.team;
        ball.vx = 0;
        ball.vy = 0;
        switchControl(state, player);
        logEvent(state, `${player.name} cuts out the pass`);
        return;
      }
    }
  }
}

function keeperDistribute(state, keeper) {
  const mate = openTeammate(state, keeper, false) ?? state.players[keeper.team === 0 ? 1 : 6];
  passTo(state, keeper, mate);
}

function kickoff(state, team) {
  resetPositions(state, team);
  state.phase = 'play';
  state.phaseT = 0;
  state.screen = SCREEN_PLAY;
  logEvent(state, `Kick-off — ${TEAMS[team].name} restart`);
  state.events.push('whistle1');
}

/** Start the match from the title screen. */
export function startMatch(state) {
  if (state.screen !== SCREEN_TITLE) return;
  state.screen = SCREEN_PLAY;
  state.phase = 'play';
  state.clock = MATCH_SECONDS;
  state.score = [0, 0];
  state.stats = { shots: [0, 0], saves: [0, 0] };
  state.log = [];
  resetPositions(state, 0);
  state.ball.owner = state.players[4];
  state.controlled = state.players[4];
  logEvent(state, 'Kick-off — Riverside Rovers get us going');
  state.events.push('whistle1');
}

/** Restart after full time. */
export function restartMatch(state) {
  state.screen = SCREEN_TITLE;
  state.phase = 'kickoff';
  state.phaseT = 0;
  state.clock = MATCH_SECONDS;
  state.score = [0, 0];
  state.stats = { shots: [0, 0], saves: [0, 0] };
  state.log = [];
  state.confetti = [];
  state.crowd = 0.25;
  resetPositions(state, 0);
  state.ball.owner = state.players[4];
  state.controlled = state.players[4];
  logEvent(state, 'Kick-off — Riverside Rovers get us going');
}

function fullTime(state) {
  state.phase = 'over';
  state.screen = SCREEN_FULLTIME;
  const [home, away] = state.score;
  const result = home > away ? 'Riverside Rovers take it!' : away > home ? 'Harbor Athletic take it!' : "Dead level — honours shared";
  logEvent(state, `Full time: ${home}-${away}. ${result}`);
  state.events.push('whistle3');
}

/**
 * One fixed step. `human` drives the controlled player, or is null and the
 * autopilot drives both teams (screenshot staging, headless simulation).
 * human: { axis:{x,y}, sprint, pass, passTo, passDir, shoot } or null.
 */
export function stepWorld(state, human, dt = STEP) {
  state.time += dt;
  state.crowd = Math.max(0.15, state.crowd - 0.12 * dt);
  stepConfetti(state, dt);

  if (state.screen === SCREEN_TITLE || state.screen === SCREEN_PAUSED) return;
  if (state.screen === SCREEN_FULLTIME) return;

  if (state.phase === 'goal') {
    state.phaseT += dt;
    // Players drift back toward their spots during the celebration.
    for (const player of state.players) {
      const spot = formationSpot(state, player);
      movePlayer(state, player, spot.x, spot.y, false, dt);
    }
    if (state.phaseT >= GOAL_CELEBRATION) {
      // The team that conceded kicks off.
      const lastScorer = state.goalScorer ? state.goalScorer.team : state.ball.lastTouch;
      kickoff(state, lastScorer === 0 ? 1 : 0);
    }
    return;
  }

  // The clock runs only while the ball is live.
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    fullTime(state);
    return;
  }

  const ball = state.ball;

  // --- drive the players ---
  for (const player of state.players) {
    if (player.shootCool > 0) player.shootCool -= dt;
    if (player.role === 'keeper') {
      if (player.holdT > 0) {
        player.holdT -= dt;
        if (player.holdT <= 0) keeperDistribute(state, player);
        movePlayer(state, player, player.x, player.y, false, dt);
      } else {
        const k = keeperThink(state, player);
        movePlayer(state, player, k.tx, k.ty, k.sprint, dt);
      }
      continue;
    }
    const isControlled = human !== null && player === state.controlled;
    if (isControlled) {
      const axis = human.axis ?? { x: 0, y: 0 };
      const tx = player.x + axis.x * 60;
      const ty = player.y + axis.y * 60;
      movePlayer(state, player, tx, ty, Boolean(human.sprint), dt);
      if (human.pass) {
        let target = human.passTo ?? null;
        if (!target && human.passDir) {
          let best = null;
          let bestScore = -Infinity;
          for (const mate of state.players) {
            if (mate.team !== 0 || mate === player || mate.role === 'keeper') continue;
            const dx = mate.x - player.x;
            const dy = mate.y - player.y;
            const d = Math.hypot(dx, dy) || 1;
            const align = (dx * human.passDir.x + dy * human.passDir.y) / d;
            const score = align * 2 - d / 400;
            if (score > bestScore) {
              bestScore = score;
              best = mate;
            }
          }
          target = bestScore > -0.2 ? best : openTeammate(state, player, true);
        }
        if (ball.owner === player && target) {
          if (passTo(state, player, target)) switchControl(state, target);
        }
      }
      if (human.shoot && ball.owner === player) shootAtGoal(state, player);
    } else {
      const ai = botThink(state, player);
      movePlayer(state, player, ai.tx, ai.ty, Boolean(ai.sprint), dt);
      if (ai.shoot && ball.owner === player) shootAtGoal(state, player);
      else if (ai.pass && ai.passTo && ball.owner === player) passTo(state, player, ai.passTo);
    }
  }

  separatePlayers(state);
  stepBall(state, dt);
  tryTrapAndSteal(state, dt);
  checkGoal(state);
}
