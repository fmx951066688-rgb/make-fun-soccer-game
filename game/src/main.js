// Riverside Cup — boot and the fixed-step loop. In normal play the loop steps
// the world at 60 Hz and drains its sound events; behind ?shot=… the world is
// staged once by shots.js and the page renders that frozen frame.
import { CANVAS, STEP } from './config.js';
import {
  attachInput,
  clearEdges,
  createInput,
  isDown,
  moveAxis,
  wasPressed,
} from './input.js';
import {
  createAudio,
  playBounce,
  playCheer,
  playHorn,
  playKick,
  playPass,
  playSave,
  playWhistle,
  toggleMute,
  unlockAudio,
} from './audio.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import {
  SCREEN_FULLTIME,
  SCREEN_GOAL,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createWorld,
  restartMatch,
  startMatch,
  stepWorld,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = params.get('seed') ?? 'riverside-5';
const shot = params.get('shot');

const input = createInput();
attachInput(input, canvas);
const audio = createAudio();
const state = createWorld(seed);

function playEvent(event) {
  if (event === 'kick') playKick(audio, true);
  else if (event === 'pass') playPass(audio);
  else if (event === 'bounce') playBounce(audio);
  else if (event === 'save') playSave(audio);
  else if (event === 'goal') {
    playCheer(audio);
    playHorn(audio);
  } else if (event === 'whistle1') playWhistle(audio, 1);
  else if (event === 'whistle3') playWhistle(audio, 3);
}

function drainEvents() {
  for (const event of state.events) playEvent(event);
  state.events.length = 0;
}

if (shot) {
  // Staged screenshot: freeze the world and render the same frame.
  stageShot(shot, state);
  render(ctx, state);
  const frozen = () => {
    render(ctx, state);
    requestAnimationFrame(frozen);
  };
  requestAnimationFrame(frozen);
} else {
  let last = performance.now();
  let acc = 0;
  let pausedBefore = SCREEN_PLAY;

  function buildHuman() {
    const axis = moveAxis(input);
    const controlled = state.controlled;
    let passTo = null;
    if (input.mouse.clicked && state.screen === SCREEN_PLAY && controlled && state.ball.owner === controlled) {
      for (const mate of state.players) {
        if (mate.team !== 0 || mate === controlled) continue;
        const d = Math.hypot(mate.x - input.mouse.clickX, mate.y - input.mouse.clickY);
        if (d < 30) {
          passTo = mate;
          break;
        }
      }
    }
    const passDir = axis.x !== 0 || axis.y !== 0 ? axis : null;
    return {
      axis,
      sprint: isDown(input, 'ShiftLeft') || isDown(input, 'ShiftRight'),
      pass: wasPressed(input, 'Space') || passTo !== null,
      passTo,
      passDir,
      shoot: wasPressed(input, 'KeyX') || wasPressed(input, 'Enter'),
    };
  }

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    unlockAudio(audio);
    const human = buildHuman();
    if (wasPressed(input, 'KeyM')) toggleMute(audio);
    if (state.screen === SCREEN_TITLE && (wasPressed(input, 'Enter') || input.mouse.clicked || wasPressed(input, 'Space'))) {
      startMatch(state);
      human.pass = false;
      human.shoot = false;
      human.passTo = null;
    } else if (state.screen === SCREEN_FULLTIME && wasPressed(input, 'KeyR')) {
      restartMatch(state);
    } else if (state.screen === SCREEN_PLAY && wasPressed(input, 'KeyP')) {
      pausedBefore = SCREEN_PLAY;
      state.screen = SCREEN_PAUSED;
    } else if (state.screen === SCREEN_PAUSED && wasPressed(input, 'KeyP')) {
      state.screen = pausedBefore;
    }
    if (state.screen === SCREEN_PLAY || state.screen === SCREEN_GOAL) {
      acc += elapsed;
      let first = true;
      while (acc >= STEP) {
        stepWorld(state, human, STEP);
        acc -= STEP;
        // A tap fires once, on the first step of the frame.
        if (first) {
          human.pass = false;
          human.shoot = false;
          human.passTo = null;
          first = false;
        }
      }
    } else {
      acc = 0;
    }
    drainEvents();
    render(ctx, state);
    clearEdges(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
