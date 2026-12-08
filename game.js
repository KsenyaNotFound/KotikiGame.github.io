"use strict";

const byId = (id) => document.getElementById(id);
const canvas = byId("game");
const ctx = canvas.getContext("2d");
const { width, height } = canvas;
const skins = [
  ["Белый", "#fff1ea", "#ffd0de", "#fff7ef"],
  ["Чёрный", "#51415e", "#b987a7", "#675276"],
  ["Трёхцветный", "#ffeddd", "#f7ab86", "#574057"],
  ["Серый", "#b2a8cf", "#e7b0cf", "#8a7ba9"],
  ["Рыжий", "#fca96e", "#ffd1aa", "#d88057"],
  ["Персиковый", "#ffc9ae", "#fff0e2", "#f3a98f"],
];

function pixels(context, x, y, scale, rows, colors) {
  rows.forEach((row, j) => [...row].forEach((pixel, i) => {
    if (pixel === ".") return;
    context.fillStyle = colors[pixel];
    context.fillRect(x + i * scale, y + j * scale, scale, scale);
  }));
}

function drawCat(context, x, y, scale, index) {
  const [, fur, pink, patch] = skins[index];
  pixels(context, Math.round(x), Math.round(y), scale, [
    "..o.....o..",
    ".ofo...opo.",
    ".ofpo.oppo.",
    ".offpopppo.",
    ".offffffpo.",
    "oofffffffoo",
    "ofeffffeffo",
    "oppffnffppo",
    ".offmmfffo.",
    "..ooooooo..",
  ], { o: "#2b1938", f: fur, p: patch, e: index === 1 ? "#ffe6b7" : "#352038", n: "#a05a7c", m: pink });
}

function storedSkin() {
  try {
    const value = Number(localStorage.getItem("kotoboy-skin"));
    return Number.isInteger(value) && skins[value] ? value : 0;
  } catch {
    return 0;
  }
}

let skin = storedSkin();
const skinButtons = skins.map(([name], index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "skin";
  button.setAttribute("aria-label", index === 5 ? "Персиковый с белым" : name);
  button.setAttribute("aria-pressed", String(index === skin));
  const icon = document.createElement("canvas");
  icon.width = icon.height = 32;
  icon.setAttribute("aria-hidden", "true");
  drawCat(icon.getContext("2d"), 5, 6, 2, index);
  const label = document.createElement("span");
  label.textContent = name;
  button.append(icon, label);
  button.addEventListener("click", () => {
    skinButtons[skin].setAttribute("aria-pressed", "false");
    skin = index;
    button.setAttribute("aria-pressed", "true");
    try { localStorage.setItem("kotoboy-skin", String(index)); } catch {}
  });
  byId("skins").append(button);
  return button;
});
drawCat(byId("logo").getContext("2d"), 5, 6, 2, 5);

const levels = [
  ["NNSBNNN", "SNNNSBN", "NBNNSNN"],
  ["NSSBSSN", "SNBNBNS", "NSSNSSN", ".NNBNN."],
  ["SSBBBSS", "SNNBNNS", "BSNSNSB", "NSSBSSN"],
];
const colors = [
  ["#f38abb", "#9d477b"], ["#b38bf4", "#6547a1"], ["#85d5d3", "#427f91"],
  ["#ffc281", "#a36355"], ["#ed91e8", "#965097"], ["#95a8ff", "#505ca8"],
  ["#fa9e9c", "#aa5a72"],
];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const paddle = { x: 320, y: 397, width: 105 };
const ball = { x: 320, y: 369, r: 5, vx: 0, vy: 0 };
const keys = new Set();
const overlay = byId("overlay");
const play = byId("play");
const hint = byId("hint");
const pause = byId("pause");
let bricks, score, lives, level, state, boost, particles, trail;
let pointer = null;
let audio;
let sound = false;

function beep(frequency, length = .08) {
  if (!sound || !audio) return;
  const note = audio.createOscillator();
  const volume = audio.createGain();
  note.type = "triangle";
  note.frequency.value = frequency;
  volume.gain.setValueAtTime(.08, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(.001, audio.currentTime + length);
  note.connect(volume).connect(audio.destination);
  note.start();
  note.stop(audio.currentTime + length);
}

byId("sound").addEventListener("click", async () => {
  if (!window.AudioContext) return;
  sound = !sound;
  byId("sound").setAttribute("aria-pressed", String(sound));
  byId("sound").querySelector("span").textContent = sound ? "Звук вкл." : "Звук выкл.";
  if (sound) {
    audio ??= new AudioContext();
    await audio.resume();
    beep(660);
  }
});

function hud() {
  byId("score").textContent = String(score).padStart(4, "0");
  byId("level").textContent = `0${level + 1} / 0${levels.length}`;
  byId("lives").textContent = [...Array(3)].map((_, i) => i < lives ? "♥" : "♡").join(" ");
}

function setState(next, label = "", help = "") {
  state = next;
  overlay.hidden = next === "running";
  play.lastChild.textContent = " " + label;
  hint.textContent = help;
  pause.disabled = next !== "running" && next !== "paused";
  pause.textContent = next === "paused" ? "▶ Продолжить" : "Ⅱ Пауза";
}

function resetPaddle() {
  paddle.x = width / 2;
  paddle.width = 105;
  boost = 0;
  pointer = null;
  trail = [];
  ball.x = paddle.x + 23;
  ball.y = paddle.y - 22;
}

function loadLevel() {
  bricks = levels[level].flatMap((row, j) => [...row].flatMap((type, i) => {
    if (type === ".") return [];
    return [{
      x: 28 + i * 85, y: 60 + j * 48, w: 74, h: 19, type,
      health: type === "S" ? 2 : 1,
      cat: (i + j * 3 + level) % skins.length,
      color: type === "S" ? colors[1] : type === "B" ? colors[3] : colors[i],
    }];
  }));
  particles = [];
  resetPaddle();
  hud();
}

function reset() {
  score = 0;
  lives = 3;
  level = 0;
  loadLevel();
  setState("ready", "ИГРАТЬ", "или нажми пробел");
}

function action() {
  if (state === "ended") reset();
  if (state === "between") {
    level++;
    loadLevel();
  }
  if (state !== "paused" && state !== "running") {
    ball.vx = 145 + level * 20;
    ball.vy = -260 - level * 22;
    beep(520);
  }
  setState("running");
  canvas.focus({ preventScroll: true });
}

function togglePause() {
  if (state === "paused") action();
  else if (state === "running") setState("paused", "ПРОДОЛЖИТЬ", "игра на паузе");
}

play.addEventListener("click", action);
pause.addEventListener("click", togglePause);
byId("restart").addEventListener("click", reset);
document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(event.code)) {
    if (state !== "running" && state !== "ready") return;
    event.preventDefault();
    pointer = null;
    keys.add(event.code);
  }
  if (event.repeat) return;
  if (event.code === "KeyP" || event.code === "Escape") togglePause();
  if (event.code === "Space" && !(event.target instanceof HTMLButtonElement)) {
    event.preventDefault();
    if (state === "running") togglePause();
    else action();
  }
});
document.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => {
  keys.clear();
  if (state === "running") togglePause();
});

function movePointer(event) {
  if (state !== "running" && state !== "ready") return;
  const rect = canvas.getBoundingClientRect();
  pointer = (event.clientX - rect.left) * width / rect.width;
}
canvas.addEventListener("pointermove", movePointer);
canvas.addEventListener("pointerdown", (event) => {
  canvas.setPointerCapture(event.pointerId);
  movePointer(event);
});

function hitBrick(brick, previousX, previousY) {
  const closestX = clamp(ball.x, brick.x, brick.x + brick.w);
  const closestY = clamp(ball.y, brick.y, brick.y + brick.h);
  if ((ball.x - closestX) ** 2 + (ball.y - closestY) ** 2 > ball.r ** 2) return false;

  if (previousY <= brick.y - ball.r || previousY >= brick.y + brick.h + ball.r) {
    ball.y = previousY;
    ball.vy *= -1;
  } else if (previousX <= brick.x - ball.r || previousX >= brick.x + brick.w + ball.r) {
    ball.x = previousX;
    ball.vx *= -1;
  } else {
    ball.y = previousY;
    ball.vy *= -1;
  }
  brick.health--;
  if (brick.health) {
    beep(290);
    return true;
  }

  score += brick.type === "B" ? 250 : brick.type === "S" ? 150 : 100;
  if (brick.type === "B") {
    paddle.width = 150;
    boost = 12;
  }
  for (let i = 0; i < 13; i++) {
    particles.push({
      x: brick.x + brick.w / 2,
      y: brick.y,
      dx: (Math.random() - .5) * 145,
      dy: -Math.random() * 110,
      life: .65,
      color: i % 2 ? brick.color[0] : "#fff3ff",
    });
  }
  beep(brick.type === "B" ? 850 : 590);
  hud();
  return true;
}

function update(dt) {
  if (state !== "running" && state !== "ready") return;
  const right = keys.has("ArrowRight") || keys.has("KeyD");
  const left = keys.has("ArrowLeft") || keys.has("KeyA");
  if (boost > 0) {
    boost -= dt;
    if (boost <= 0) paddle.width = 105;
  }
  paddle.x = clamp(pointer ?? (paddle.x + (Number(right) - Number(left)) * 430 * dt),
    paddle.width / 2 + 5, width - paddle.width / 2 - 5);
  if (state === "ready") {
    ball.x = paddle.x + 23;
    return;
  }

  const previousX = ball.x;
  const previousY = ball.y;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.x < ball.r || ball.x > width - ball.r) {
    ball.x = clamp(ball.x, ball.r, width - ball.r);
    ball.vx *= -1;
    beep(220, .045);
  }
  if (ball.y < ball.r) {
    ball.y = ball.r;
    ball.vy = Math.abs(ball.vy);
  }

  if (ball.vy > 0 && previousY + ball.r <= paddle.y && ball.y + ball.r >= paddle.y &&
      Math.abs(ball.x - paddle.x) <= paddle.width / 2 + ball.r) {
    const offset = clamp((ball.x - paddle.x) / (paddle.width / 2), -1, 1);
    const speed = Math.min(510, Math.hypot(ball.vx, ball.vy) + 10);
    const angle = Math.abs(offset) < .09 ? (offset < 0 ? -.12 : .12) : offset * 1.12;
    ball.vx = Math.sin(angle) * speed;
    ball.vy = -Math.cos(angle) * speed;
    ball.y = paddle.y - ball.r;
    beep(410);
  }

  bricks.some((brick) => hitBrick(brick, previousX, previousY));
  bricks = bricks.filter((brick) => brick.health > 0);
  if (!bricks.length) {
    if (level === levels.length - 1) setState("ended", "ЕЩЁ РАЗ", "Все котики спасены!");
    else setState("between", "ДАЛЬШЕ", "Все котики уровня спасены!");
    return;
  }
  if (ball.y - ball.r > height) {
    lives--;
    hud();
    beep(155, .21);
    resetPaddle();
    if (lives) setState("ready", "ПОДАЧА", "или нажми пробел");
    else setState("ended", "ЕЩЁ РАЗ", `Игра окончена · счёт ${score}`);
  }
}

function rect(color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

const stars = Array.from({ length: 60 }, (_, i) => [
  (i * 193 + 16) % width, (i * i * 19 + i * 37 + 22) % height, i % 9 === 0,
]);

function drawBackground() {
  rect("#1b112d", 0, 0, width, height);
  for (let x = 0; x < width; x += 16) rect("#251739", x, 0, 1, height);
  for (let y = 0; y < height; y += 16) rect("#251739", 0, y, width, 1);
  for (const [x, y, bright] of stars) {
    if (bright) {
      rect("#9a5dac", x - 2, y, 7, 1);
      rect("#9a5dac", x + 1, y - 3, 1, 7);
      rect("#edb2ef", x + 1, y, 1, 1);
    } else rect("#55356c", x, y, 2, 2);
  }
  rect("#513264", 0, height - 12, width, 1);
}

function drawBrick(brick) {
  const { x, y, w, h, color, type, health, cat } = brick;
  const [light, dark] = color;
  rect("#120b20", x + 3, y + 4, w, h);
  rect(dark, x, y, w, h);
  rect(light, x + 2, y + 2, w - 4, h - 6);
  rect("#fff2ff88", x + 3, y + 2, w - 6, 2);
  rect(dark, x + 7, y + 7, 3, 3);
  rect(dark, x + w - 10, y + 7, 3, 3);
  if (type === "S") {
    rect(dark, x + 23, y + 7, 28, 4);
    rect(health === 2 ? "#f5dfff" : "#b38bf4", x + 25, y + 8, 11, 2);
    rect("#f5dfff", x + 38, y + 8, 11, 2);
  }
  if (type === "B") {
    rect("#fff3c6", x + 31, y + 8, 12, 2);
    rect("#fff3c6", x + 36, y + 4, 2, 10);
  }
  drawCat(ctx, x + (w - 22) / 2, y - 19, 2, cat);
}

function draw(dt) {
  drawBackground();
  bricks.forEach(drawBrick);
  for (const particle of particles) {
    if (state !== "paused") {
      particle.life -= dt;
      particle.x += particle.dx * dt;
      particle.y += particle.dy * dt;
      particle.dy += 270 * dt;
    }
    if (particle.life > 0) rect(particle.color, particle.x, particle.y, 3, 3);
  }
  particles = particles.filter((particle) => particle.life > 0);

  const edge = paddle.x - paddle.width / 2;
  rect("#653671", edge, paddle.y + 2, paddle.width, 12);
  rect("#fb8dce", edge + 2, paddle.y, paddle.width - 4, 10);
  rect("#ffd5ef", edge + 6, paddle.y + 2, paddle.width - 12, 2);
  drawCat(ctx, paddle.x - 16, paddle.y - 28, 3, skin);

  if (state === "running") {
    trail.push([ball.x, ball.y]);
    if (trail.length > 7) trail.shift();
  }
  trail.forEach(([x, y], i) => rect(i < 4 ? "#5d386d" : "#a064ac", x - 2, y - 2, 4, 4));
  if (state !== "between" && state !== "ended") {
    rect("#bc77cf", ball.x - 5, ball.y - 3, 10, 6);
    rect("#ffe2f7", ball.x - 3, ball.y - 5, 6, 10);
    rect("#fff9ff", ball.x - 3, ball.y - 3, 6, 6);
  }
}

reset();
let lastTime = performance.now();
let remaining = 0;
const step = 1 / 240;
function frame(time) {
  const elapsed = Math.min((time - lastTime) / 1000, .035);
  lastTime = time;
  remaining += elapsed;
  while (remaining >= step) {
    update(step);
    remaining -= step;
  }
  draw(elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
