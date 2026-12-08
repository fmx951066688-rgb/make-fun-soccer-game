// The screenshot scenes behind ?shot=kickoff|attack|goal|fulltime. Each one
// plays the real rules forward from a fresh world for a fixed number of steps,
// both teams driven by the same autopilot that drives the away team in a live
// game, so the frame is what a real match looks like and the same seed always
// gives the same frame. Staging freezes the world: the page then renders the
// frozen frame and never steps it again.
import { STEP } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE, startMatch, stepWorld } from './world.js';

const ATTACK_SECONDS = 34;
const ATTACK_LIMIT_SECONDS = 48;
const GOAL_LIMIT_SECONDS = 240;
const FULLTIME_LIMIT_SECONDS = 320;

/** Step the world `seconds` forward with the autopilot driving both teams. */
function simulate(state, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(state, null, STEP);
}

function drainGoal(state) {
  const hit = state.events.includes('goal');
  state.events.length = 0;
  return hit;
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Any name other than attack/goal/fulltime is the kickoff title scene.
 */
export function stageShot(name, state) {
  if (name === 'attack') {
    startMatch(state);
    for (let t = 0; t < ATTACK_LIMIT_SECONDS; t += 1) {
      simulate(state, 1);
      const ball = state.ball;
      const inThird = ball.x > 900 || ball.x < 340;
      if (state.screen === SCREEN_PLAY && state.clock < 120 - 20 && inThird) break;
      if (state.screen === SCREEN_FULLTIME) break;
    }
    state.events.length = 0;
    return { screen: state.screen === SCREEN_FULLTIME ? SCREEN_FULLTIME : SCREEN_PLAY };
  }
  if (name === 'goal') {
    startMatch(state);
    for (let t = 0; t < GOAL_LIMIT_SECONDS; t += 1) {
      simulate(state, 1);
      if (drainGoal(state)) break;
      if (state.screen === SCREEN_FULLTIME) break;
    }
    state.events.length = 0;
    return { screen: state.screen };
  }
  if (name === 'fulltime') {
    startMatch(state);
    for (let t = 0; t < FULLTIME_LIMIT_SECONDS; t += 1) {
      simulate(state, 1);
      state.events.length = 0;
      if (state.screen === SCREEN_FULLTIME) break;
    }
    state.events.length = 0;
    return { screen: state.screen };
  }
  // Kickoff: a few steps of live play under the title overlay — the teams
  // have just begun to move — then back to the title with the clock reset so
  // the board reads 02:00, 0-0, and the log holds only the kick-off line.
  state.screen = SCREEN_PLAY;
  state.phase = 'play';
  simulate(state, 0.6);
  state.screen = SCREEN_TITLE;
  state.phase = 'kickoff';
  state.clock = 120;
  state.events.length = 0;
  return { screen: SCREEN_TITLE };
}
