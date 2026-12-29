"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startOverlay = document.getElementById("startOverlay");
const startButton = document.getElementById("startButton");

const WIDTH = 960;
const HEIGHT = 540;
const TAU = Math.PI * 2;
const keys = new Set();
const particles = [];
const nodes = [];
const hazards = [];
const stars = [];

let gameState = "menu";
let lastTime = 0;
let elapsed = 0;
let score = 0;
let combo = 1;
let comboTimer = 0;
let lives = 3;
let timeLeft = 60;
let spawnNodeTimer = 0;
let spawnHazardTimer = 0;
let screenShake = 0;
let flash = 0;

const player = {
  x: WIDTH / 2,
  y: HEIGHT / 2,
  vx: 0,
  vy: 0,
  radius: 15,
  angle: 0,
  charge: 100,
  rpm: 0,
  pulseCooldown: 0,
  invulnerable: 0
};

function random(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function resetGame() {
  Object.assign(player, {
    x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0,
    angle: 0, charge: 100, rpm: 0, pulseCooldown: 0, invulnerable: 2
  });
  nodes.length = 0;
  hazards.length = 0;
  particles.length = 0;
  score = 0;
  combo = 1;
  comboTimer = 0;
  lives = 3;
  timeLeft = 60;
  elapsed = 0;
  spawnNodeTimer = 0;
  spawnHazardTimer = 1;
  screenShake = 0;
  flash = 0;
  for (let i = 0; i < 5; i++) spawnNode();
  gameState = "playing";
  startOverlay.classList.add("hidden");
}

function spawnNode() {
  let node;
  do {
    node = { x: random(35, WIDTH - 35), y: random(35, HEIGHT - 35), radius: 9, phase: random(0, TAU) };
  } while (distance(node, player) < 130);
  nodes.push(node);
}

function spawnHazard() {
  const edge = Math.floor(Math.random() * 4);
  let x;
  let y;
  if (edge === 0) { x = random(20, WIDTH - 20); y = -30; }
  if (edge === 1) { x = WIDTH + 30; y = random(20, HEIGHT - 20); }
  if (edge === 2) { x = random(20, WIDTH - 20); y = HEIGHT + 30; }
  if (edge === 3) { x = -30; y = random(20, HEIGHT - 20); }
  const angle = Math.atan2(player.y - y, player.x - x);
  const speed = random(65, 115);
  hazards.push({
    x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    radius: random(14, 23), phase: random(0, TAU), alive: true
  });
}

function burst(x, y, color, count, speed = 120) {
  for (let i = 0; i < count; i++) {
    const angle = random(0, TAU);
    const velocity = random(speed * .35, speed);
    particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: random(.25, .75),
      maxLife: .75,
      size: random(1.5, 4),
      color
    });
  }
}

function collectNode(node, index) {
  nodes.splice(index, 1);
  score += Math.round(100 * combo);
  combo = Math.min(8, combo + .25);
  comboTimer = 2.5;
  player.charge = Math.min(100, player.charge + 14);
  player.rpm = Math.min(9000, player.rpm + 700);
  burst(node.x, node.y, "#39efff", 18, 170);
  flash = .12;
  spawnNode();
}

function hitHazard(hazard) {
  if (player.invulnerable > 0) return;
  lives--;
  player.invulnerable = 1.6;
  player.vx *= -.45;
  player.vy *= -.45;
  combo = 1;
  comboTimer = 0;
  screenShake = 14;
  flash = .35;
  burst(player.x, player.y, "#ff3b55", 28, 220);
  hazard.alive = false;
  if (lives <= 0) endGame(false);
}

function pulse() {
  if (player.pulseCooldown > 0 || gameState !== "playing") return;
  player.pulseCooldown = 2.2;
  player.charge = Math.max(0, player.charge - 18);
  burst(player.x, player.y, "#39efff", 26, 260);
  for (const hazard of hazards) {
    if (distance(player, hazard) < 145) {
      hazard.alive = false;
      score += 50;
      burst(hazard.x, hazard.y, "#ffb13b", 12, 150);
    }
  }
}

function endGame(won) {
  gameState = "ended";
  const card = startOverlay.querySelector(".overlay-card");
  card.querySelector(".eyebrow").textContent = won ? "CALIBRATION COMPLETE" : "DYNAMO FAILURE";
  card.querySelector("h2").textContent = won ? "Core stabilized." : "Overload.";
  card.querySelector("p:not(.eyebrow)").textContent =
    `Final score: ${score.toLocaleString()} · RPM peak: ${Math.round(player.rpm).toLocaleString()}`;
  startButton.textContent = "RUN AGAIN";
  startOverlay.classList.remove("hidden");
}

function update(dt) {
  if (gameState !== "playing") return;

  elapsed += dt;
  timeLeft = Math.max(0, 60 - elapsed);
  if (timeLeft <= 0) endGame(true);

  player.pulseCooldown = Math.max(0, player.pulseCooldown - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);
  comboTimer -= dt;
  if (comboTimer <= 0) combo = Math.max(1, combo - dt * .8);

  let ix = 0;
  let iy = 0;
  if (keys.has("ArrowLeft") || keys.has("KeyA")) ix--;
  if (keys.has("ArrowRight") || keys.has("KeyD")) ix++;
  if (keys.has("ArrowUp") || keys.has("KeyW")) iy--;
  if (keys.has("ArrowDown") || keys.has("KeyS")) iy++;
  if (ix && iy) { ix *= .707; iy *= .707; }

  const boosting = (keys.has("ShiftLeft") || keys.has("ShiftRight")) && player.charge > 0;
  const acceleration = boosting ? 720 : 470;
  const maxSpeed = boosting ? 330 : 220;
  player.vx += ix * acceleration * dt;
  player.vy += iy * acceleration * dt;
  if (boosting && (ix || iy)) player.charge = Math.max(0, player.charge - 15 * dt);
  else player.charge = Math.min(100, player.charge + 4 * dt);

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > maxSpeed) {
    player.vx = player.vx / speed * maxSpeed;
    player.vy = player.vy / speed * maxSpeed;
  }
  const friction = Math.pow(.86, dt * 60);
  if (!ix) player.vx *= friction;
  if (!iy) player.vy *= friction;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  if (player.x < player.radius) { player.x = player.radius; player.vx *= -.35; }
  if (player.x > WIDTH - player.radius) { player.x = WIDTH - player.radius; player.vx *= -.35; }
  if (player.y < player.radius) { player.y = player.radius; player.vy *= -.35; }
  if (player.y > HEIGHT - player.radius) { player.y = HEIGHT - player.radius; player.vy *= -.35; }
  if (speed > 10) player.angle = Math.atan2(player.vy, player.vx);
  player.rpm += (speed * 25 - player.rpm) * dt * 2.2;
  player.rpm = clamp(player.rpm, 0, 9000);

  spawnNodeTimer -= dt;
  if (spawnNodeTimer <= 0 && nodes.length < 7) {
    spawnNode();
    spawnNodeTimer = 1.5;
  }
  spawnHazardTimer -= dt;
  if (spawnHazardTimer <= 0) {
    spawnHazard();
    spawnHazardTimer = Math.max(.55, 1.7 - elapsed * .012);
  }

  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    node.phase += dt * 3;
    if (distance(player, node) < player.radius + node.radius + 4) collectNode(node, i);
  }

  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.x += h.vx * dt;
    h.y += h.vy * dt;
    h.phase += dt * 4;
    if (h.x < -80 || h.x > WIDTH + 80 || h.y < -80 || h.y > HEIGHT + 80) h.alive = false;
    if (h.alive && distance(player, h) < player.radius + h.radius) hitHazard(h);
    if (!h.alive) hazards.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(.96, dt * 60);
    p.vy *= Math.pow(.96, dt * 60);
    if (p.life <= 0) particles.splice(i, 1);
  }

  screenShake = Math.max(0, screenShake - 30 * dt);
  flash = Math.max(0, flash - dt);
}

function drawGrid() {
  ctx.fillStyle = "#040b12";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = "rgba(57,239,255,.055)";
  ctx.lineWidth = 1;
  const offset = (elapsed * 8) % 40;
  for (let x = -40 + offset; x < WIDTH + 40; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, HEIGHT); ctx.stroke();
  }
  for (let y = -40 + offset; y < HEIGHT + 40; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WIDTH, y); ctx.stroke();
  }
  ctx.fillStyle = "rgba(57,239,255,.16)";
  for (const star of stars) ctx.fillRect(star.x, star.y, star.size, star.size);
}

function drawHud() {
  ctx.save();
  ctx.font = "600 13px 'Share Tech Mono', monospace";
  ctx.fillStyle = "#39efff";
  ctx.fillText("G1394 / DYNAMO CORE", 24, 28);
  ctx.fillStyle = "#78969d";
  ctx.fillText("SCORE", 24, 54);
  ctx.fillStyle = "#d9fbff";
  ctx.font = "700 24px 'Chakra Petch', sans-serif";
  ctx.fillText(score.toString().padStart(6, "0"), 24, 79);

  ctx.textAlign = "right";
  ctx.font = "600 13px 'Share Tech Mono', monospace";
  ctx.fillStyle = "#78969d";
  ctx.fillText("TIME", WIDTH - 24, 28);
  ctx.fillStyle = timeLeft < 10 ? "#ff3b55" : "#d9fbff";
  ctx.font = "700 24px 'Chakra Petch', sans-serif";
  ctx.fillText(timeLeft.toFixed(1), WIDTH - 24, 53);

  ctx.fillStyle = "#78969d";
  ctx.font = "600 12px 'Share Tech Mono', monospace";
  ctx.fillText(`RPM ${Math.round(player.rpm).toString().padStart(4, "0")}`, WIDTH - 24, 79);
  ctx.fillStyle = "#39efff";
  ctx.fillRect(WIDTH - 144, 88, 120 * (player.charge / 100), 4);
  ctx.strokeStyle = "rgba(57,239,255,.35)";
  ctx.strokeRect(WIDTH - 144, 88, 120, 4);

  ctx.textAlign = "left";
  ctx.fillStyle = "#78969d";
  ctx.fillText("CORE", 24, HEIGHT - 34);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lives ? "#39efff" : "#19333c";
    ctx.beginPath();
    ctx.arc(72 + i * 18, HEIGHT - 38, 5, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = combo > 1 ? "#ffc857" : "#78969d";
  ctx.fillText(`CHAIN x${combo.toFixed(2)}`, 24, HEIGHT - 14);
  ctx.restore();
}

function drawNode(node) {
  const pulse = 1 + Math.sin(node.phase) * .18;
  ctx.save();
  ctx.translate(node.x, node.y);
  ctx.shadowBlur = 18;
  ctx.shadowColor = "#39efff";
  ctx.fillStyle = "#39efff";
  ctx.beginPath();
  ctx.arc(0, 0, node.radius * pulse, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "rgba(57,239,255,.38)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, node.radius * 2.2 + Math.sin(node.phase) * 3, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawHazard(h) {
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.rotate(h.phase * .2);
  ctx.shadowBlur = 16;
  ctx.shadowColor = "#ff3b55";
  ctx.strokeStyle = "#ff3b55";
  ctx.fillStyle = "rgba(255,59,85,.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    const r = i % 2 ? h.radius * .55 : h.radius;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.rotate(-h.phase * .35);
  ctx.fillStyle = "#ff3b55";
  ctx.fillRect(-3, -3, 6, 6);
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2) ctx.globalAlpha = .35;
  ctx.shadowBlur = 24;
  ctx.shadowColor = "#39efff";
  ctx.fillStyle = "#39efff";
  ctx.beginPath();
  ctx.moveTo(22, 0); ctx.lineTo(-13, -13); ctx.lineTo(-8, 0); ctx.lineTo(-13, 13); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#07121d";
  ctx.beginPath(); ctx.arc(2, 0, 6, 0, TAU); ctx.fill();
  ctx.strokeStyle = "#8bf8ff";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 18 + Math.sin(elapsed * 8) * 2, 0, TAU); ctx.stroke();
  ctx.restore();
}

function draw() {
  ctx.save();
  if (screenShake > 0) ctx.translate(random(-screenShake, screenShake), random(-screenShake, screenShake));
  drawGrid();
  for (const node of nodes) drawNode(node);
  for (const hazard of hazards) drawHazard(hazard);
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  drawPlayer();
  drawHud();
  ctx.restore();
  if (flash > 0) {
    ctx.fillStyle = `rgba(57,239,255,${flash * .35})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function loop(timestamp) {
  const dt = Math.min(.033, (timestamp - lastTime) / 1000 || 0);
  lastTime = timestamp;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

function onKeyDown(event) {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.code === "Space" && !event.repeat) pulse();
}
function onKeyUp(event) { keys.delete(event.code); }

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);
window.addEventListener("blur", () => keys.clear());
startButton.addEventListener("click", resetGame);

for (let i = 0; i < 70; i++) {
  stars.push({ x: random(0, WIDTH), y: random(0, HEIGHT), size: random(.5, 1.7) });
}

resetGame();
gameState = "menu";
startOverlay.classList.remove("hidden");
startButton.textContent = "START DYNAMO";
requestAnimationFrame(loop);
