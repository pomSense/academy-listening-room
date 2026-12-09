'use strict';

const takes = document.body.dataset.lesson === 'rover'
  ? { original: {file: '../media/mission-rhythm-rover-6-0-0-79c9ecf0343a.mp3', duration: 7.12, starts: [0, 2.26, 4.93]} }
  : {
  original: {file: 'media/sarah-original.mp3', duration: 11.6, starts: [0, 2.05, 4.99, 9.21]},
  paced: {file: 'media/sarah-paced.mp3', duration: 14.4, starts: [0, 2.75, 6.79, 12.01]},
};
const play = document.querySelector('#play');
const replay = document.querySelector('#replay');
const status = document.querySelector('#status');
const position = document.querySelector('#position');
const clock = document.querySelector('#clock');
const caption = [...document.querySelectorAll('#caption span')];
const canvas = document.querySelector('canvas');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let audio = document.querySelector('audio');
let pace = 'original';
let elapsed = 0;
let running = false;
let frame = 0;

function timeLabel(seconds) {
  return '0:' + String(Math.round(seconds)).padStart(2, '0');
}
function updateClock() {
  const duration = takes[pace].duration;
  position.max = duration;
  position.value = elapsed;
  position.setAttribute('aria-valuetext', Math.round(elapsed) + ' seconds of ' + Math.round(duration));
  clock.textContent = timeLabel(elapsed) + ' / ' + timeLabel(duration);
}

function drawWater() {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.width) return;
  const w = canvas.width, h = canvas.height;
  const jet = t => [(0.26 + .51 * t) * w, (.83 - .98 * t * (1 - t)) * h];
  ctx.clearRect(0, 0, w, h);
  ctx.beginPath();
  ctx.moveTo(...jet(0));
  for (let i = 1; i <= 75; ++i) ctx.lineTo(...jet(i / 75));
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(30,105,145,.6)';
  ctx.lineWidth = w / 165;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(190,251,255,.95)';
  ctx.lineWidth = w / 420;
  ctx.stroke();
  const advance = motion.matches ? 0 : elapsed * .35;
  ctx.fillStyle = '#f1ffff';
  for (let i = 0; i < 17; ++i) {
    const t = ((i / 17) + advance) % 1;
    ctx.beginPath(); ctx.arc(...jet(t), w / 550, 0, Math.PI * 2); ctx.fill();
  }
  for (const t of [.5, .83]) {
    const [x, y] = jet(t);
    ctx.shadowColor = '#fce39e'; ctx.shadowBlur = w / 60;
    ctx.beginPath(); ctx.arc(x, y, Math.max(3, w / 185), 0, Math.PI * 2);
    ctx.fillStyle = '#fff7cb'; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#805d26'; ctx.lineWidth = Math.max(1, w / 840); ctx.stroke();
  }
}

function paintTime() {
  updateClock();
  const sentence = takes[pace].starts.findLastIndex(start => start <= elapsed);
  caption.forEach((span, index) => span.classList.toggle('active', running && index === sentence));
  drawWater();
}
function setPlaying(on) {
  running = on;
  play.classList.toggle('running', on);
  document.querySelector('#action').textContent = on ? 'Stop' : 'Play';
  cancelAnimationFrame(frame);
  paintTime();
}
function follow() {
  if (!running) return;
  elapsed = audio.currentTime;
  paintTime();
  if (!motion.matches) frame = requestAnimationFrame(follow);
}
// A new decoder owns each play. Late errors and finishes from a superseded
// recording cannot change the controls for the recording the listener chose.
function freshAudio() {
  const old = audio;
  const next = document.createElement('audio');
  next.preload = 'none';
  audio = next;
  old.pause();
  old.removeAttribute('src');
  old.load();
  old.replaceWith(next);
  return next;
}
function stop() {
  freshAudio();
  elapsed = 0;
  setPlaying(false);
  status.textContent = '';
}
function start(from = 0) {
  const next = freshAudio();
  elapsed = from;
  const startAt = from;
  replay.disabled = false;
  status.textContent = '';
  setPlaying(true);
  const fail = () => {
    if (audio !== next) return;
    freshAudio();
    elapsed = 0;
    setPlaying(false);
    status.textContent = 'The recording is unavailable. You can read the transcript below or try Replay.';
  };
  next.onerror = fail;
  next.onloadedmetadata = () => { if (audio === next && startAt) next.currentTime = startAt; };
  next.onplaying = () => { if (audio === next) follow(); };
  next.ontimeupdate = () => {
    if (audio === next && running) { elapsed = next.currentTime; paintTime(); }
  };
  next.onended = () => {
    if (audio !== next) return;
    elapsed = takes[pace].duration;
    setPlaying(false);
  };
  next.src = takes[pace].file;
  next.play().catch(fail);
}
for (const radio of document.querySelectorAll('[name=pace]')) {
  radio.addEventListener('change', () => {
    const wasPlaying = running;
    pace = radio.value;
    stop();
    if (wasPlaying) start();
  });
}
play.onclick = () => running ? stop() : start(elapsed >= takes[pace].duration ? 0 : elapsed);
replay.onclick = () => start();
position.oninput = () => {
  elapsed = Number(position.value);
  if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) audio.currentTime = elapsed;
  paintTime();
};
function resize() {
  if (!canvas) return;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(canvas.clientWidth * scale);
  canvas.height = Math.round(canvas.clientHeight * scale);
  drawWater();
}
if (canvas) new ResizeObserver(resize).observe(canvas);
motion.addEventListener('change', () => {
  cancelAnimationFrame(frame);
  if (running) follow(); else drawWater();
});
window.addEventListener('pagehide', stop);
document.addEventListener('visibilitychange', () => { if (document.hidden && running) stop(); });
resize();
paintTime();
