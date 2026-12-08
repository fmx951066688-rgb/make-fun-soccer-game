// Riverside Cup — everything the eye sees: the pitch and its markings, the
// crowd in the apron, the two teams, the ball, the scoreboard, the clock, the
// match log and the title / goal / full-time overlays. All art is drawn in
// code; there are no image files.
import { BALL, CANVAS, FONT, HUD, MATCH_SECONDS, PALETTE, PITCH, STAMINA, TEAMS } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PAUSED, SCREEN_TITLE } from './world.js';

const GOAL_Y = PITCH.y + PITCH.height / 2;
const MOUTH_HALF = PITCH.goalMouth / 2;

function fmtClock(clock) {
  const total = Math.max(0, Math.ceil(clock));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function drawPitch(ctx) {
  const { x, y, width: w, height: h } = PITCH;
  // Mowing stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PALETTE.pitchA : PALETTE.pitchB;
    ctx.fillRect(x + (i * w) / stripes, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 168, y + h / 2 - 198, 168, 396);
    ctx.strokeRect(side === 0 ? x : x + w - 72, y + h / 2 - 108, 72, 216);
    ctx.beginPath();
    ctx.arc(gx + dir * 168, y + h / 2, 84, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 118, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs: only the quarter inside the pitch.
    for (const [cx, cy, a0, a1] of [
      [x, y, 0, Math.PI / 2],
      [x + w, y, Math.PI / 2, Math.PI],
      [x + w, y + h, Math.PI, (Math.PI * 3) / 2],
      [x, y + h, (Math.PI * 3) / 2, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a1);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const depth = side === 0 ? -PITCH.goalDepth : PITCH.goalDepth;
    // Net: a hatched box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(Math.min(gx, gx + depth), GOAL_Y - MOUTH_HALF, PITCH.goalDepth, PITCH.goalMouth);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i += 1) {
      const ny = GOAL_Y - MOUTH_HALF + (i * PITCH.goalMouth) / 6;
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + depth, ny);
      ctx.stroke();
    }
    for (let i = 0; i <= 3; i += 1) {
      const nx = gx + (i * depth) / 3;
      ctx.beginPath();
      ctx.moveTo(nx, GOAL_Y - MOUTH_HALF);
      ctx.lineTo(nx, GOAL_Y + MOUTH_HALF);
      ctx.stroke();
    }
    // Frame and posts.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(gx, GOAL_Y - MOUTH_HALF);
    ctx.lineTo(gx + depth, GOAL_Y - MOUTH_HALF);
    ctx.lineTo(gx + depth, GOAL_Y + MOUTH_HALF);
    ctx.lineTo(gx, GOAL_Y + MOUTH_HALF);
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    for (const py of [GOAL_Y - MOUTH_HALF, GOAL_Y + MOUTH_HALF]) {
      ctx.beginPath();
      ctx.arc(gx, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCrowd(ctx, state) {
  const bounce = state.crowd;
  for (const dot of state.crowdDots) {
    const jump = Math.sin(state.time * 6 + dot.phase) * bounce * 5;
    ctx.fillStyle = `hsl(${dot.hue} 70% ${58 + bounce * 14}%)`;
    ctx.fillRect(dot.x - 2, dot.y - 2 + jump, 4, 4);
  }
}

function drawPlayer(ctx, state, player) {
  const team = TEAMS[player.team];
  const isControlled = state.controlled === player;
  const isKeeper = player.role === 'keeper';
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + 9, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Control ring under the player you drive.
  if (isControlled) {
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - 30);
    ctx.lineTo(player.x - 6, player.y - 20);
    ctx.lineTo(player.x + 6, player.y - 20);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt.
  ctx.fillStyle = isKeeper ? '#f2c94c' : team.shirt;
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.face) * 11, player.y + Math.sin(player.face) * 11);
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px ' + FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
}

function drawBall(ctx, state) {
  const ball = state.ball;
  const lift = ball.z;
  const scale = 1 + lift / 260;
  // Shadow stays on the grass; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 6, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL.radius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 1, 2.4 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3.5, by + 2.5, 1.6 * scale, 0, Math.PI * 2);
  ctx.fill();
  // A faint trail when the ball is travelling fast, so it reads at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x - (ball.vx / speed) * 6, by - (ball.vy / speed) * 6);
    ctx.stroke();
  }
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.globalAlpha = Math.min(1, c.life);
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x - c.size / 2, c.y - c.size / 2, c.size, c.size * 0.6);
  }
  ctx.globalAlpha = 1;
}

function drawScoreboard(ctx, state) {
  const cx = CANVAS.width / 2;
  const top = 8;
  ctx.fillStyle = PALETTE.panel;
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  const bw = 460;
  const bh = 40;
  ctx.beginPath();
  ctx.roundRect(cx - bw / 2, top, bw, bh, 8);
  ctx.fill();
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(cx - bw / 2 + 8, top + 8, 26, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('ROV', cx - bw / 2 + 42, top + bh / 2 + 1);
  // Away side.
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(cx + bw / 2 - 34, top + 8, 26, 24);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('HAR', cx + bw / 2 - 42, top + bh / 2 + 1);
  // Score and clock.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, cx - 52, top + bh / 2 + 1);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 17px ' + FONT;
  ctx.fillText(fmtClock(state.clock), cx + 78, top + bh / 2 + 1);
  // Shots tally, small, under the board's ends.
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText(`shots ${state.stats.shots[0]}`, cx - bw / 2 + 8, top + bh + 14);
  ctx.textAlign = 'right';
  ctx.fillText(`shots ${state.stats.shots[1]}`, cx + bw / 2 - 8, top + bh + 14);
}

function drawBottomBar(ctx, state) {
  // Stamina of the player you drive.
  const p = state.controlled;
  const bx = 64;
  const by = HUD.bottom + 14;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(p ? `STAMINA  ${p.name.toUpperCase()} #${p.number}` : 'STAMINA', bx, by);
  const barX = bx + 190;
  const barW = 150;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(barX, by - 6, barW, 12, 6);
  ctx.fill();
  const stamina = p ? p.stamina / STAMINA.max : 1;
  ctx.fillStyle = stamina > 0.4 ? '#34d399' : stamina > 0.18 ? '#f2c94c' : '#e5484d';
  ctx.beginPath();
  ctx.roundRect(barX, by - 6, Math.max(12, barW * stamina), 12, 6);
  ctx.fill();
  // Match log, bottom-left above the stamina line.
  ctx.textAlign = 'left';
  let ly = HUD.bottom - 8;
  for (let i = state.log.length - 1; i >= 0; i -= 1) {
    const entry = state.log[i];
    ctx.fillStyle = PALETTE.logText;
    ctx.font = '13px ' + FONT;
    ctx.fillText(`${entry.t}   ${entry.text}`, bx, ly);
    ly -= 19;
  }
  // Controls, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '12px ' + FONT;
  ctx.fillText('WASD / arrows move · Shift sprint · Space pass · X shoot · click a teammate to pass to them', CANVAS.width - 64, by);
  ctx.fillText('P pause · M sound · R restart after full time', CANVAS.width - 64, by + 18);
}

function overlay(ctx, alpha) {
  ctx.fillStyle = `rgba(4, 10, 20, ${alpha})`;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
}

function drawTitle(ctx, state) {
  overlay(ctx, 0.62);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px ' + FONT;
  ctx.fillText('RIVERSIDE CUP', CANVAS.width / 2, 250);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 22px ' + FONT;
  ctx.fillText('5-A-SIDE STREET SOCCER  ·  TWO MINUTES, ONE WINNER', CANVAS.width / 2, 312);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '20px ' + FONT;
  ctx.fillText('Riverside Rovers  vs  Harbor Athletic', CANVAS.width / 2, 372);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px ' + FONT;
  ctx.fillText('You drive the gold-ringed Rover nearest the ball. Pass, press, shoot — and mind your stamina.', CANVAS.width / 2, 412);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px ' + FONT;
  ctx.fillText('Press Enter or click to kick off', CANVAS.width / 2, 480);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px ' + FONT;
  ctx.fillText('WASD / arrows move · Shift sprint · Space pass · X shoot · click a teammate to pass · P pause · M sound', CANVAS.width / 2, 516);
}

function drawGoalBanner(ctx, state) {
  const scorer = state.goalScorer;
  overlay(ctx, 0.28);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 92px ' + FONT;
  ctx.fillText('GOAL!', CANVAS.width / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px ' + FONT;
  const teamName = scorer ? TEAMS[scorer.team].name : '';
  ctx.fillText(scorer ? `${scorer.name} scores for ${teamName}` : 'The ball crosses the line', CANVAS.width / 2, 408);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 34px ' + FONT;
  ctx.fillText(`Riverside Rovers ${state.score[0]}  –  ${state.score[1]} Harbor Athletic`, CANVAS.width / 2, 458);
}

function drawFullTime(ctx, state) {
  overlay(ctx, 0.66);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px ' + FONT;
  ctx.fillText('FULL TIME', CANVAS.width / 2, 250);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 44px ' + FONT;
  ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, CANVAS.width / 2, 330);
  const [home, away] = state.score;
  const verdict = home > away
    ? 'Riverside Rovers win the cup!'
    : away > home
      ? 'Harbor Athletic win the cup.'
      : 'All square — honours shared.';
  ctx.fillStyle = PALETTE.text;
  ctx.font = '22px ' + FONT;
  ctx.fillText(verdict, CANVAS.width / 2, 392);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '16px ' + FONT;
  ctx.fillText(`Shots ${state.stats.shots[0]}–${state.stats.shots[1]}   ·   Saves ${state.stats.saves[0]}–${state.stats.saves[1]}`, CANVAS.width / 2, 436);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px ' + FONT;
  ctx.fillText('Press R to play again', CANVAS.width / 2, 500);
}

function drawPaused(ctx) {
  overlay(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 48px ' + FONT;
  ctx.fillText('PAUSED', CANVAS.width / 2, 360);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '17px ' + FONT;
  ctx.fillText('Press P to resume', CANVAS.width / 2, 412);
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, CANVAS.width, CANVAS.height);
  ctx.fillStyle = PALETTE.apron;
  ctx.fillRect(0, 0, CANVAS.width, CANVAS.height);
  drawCrowd(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, keepers first so outfielders draw over them.
  for (const player of state.players) if (player.role === 'keeper') drawPlayer(ctx, state, player);
  for (const player of state.players) if (player.role !== 'keeper') drawPlayer(ctx, state, player);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  drawBottomBar(ctx, state);
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state);
  else if (state.screen === SCREEN_GOAL) drawGoalBanner(ctx, state);
  else if (state.screen === SCREEN_FULLTIME) drawFullTime(ctx, state);
  else if (state.screen === SCREEN_PAUSED) drawPaused(ctx);
}
