"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startOverlay = document.getElementById("startOverlay");
const startButton = document.getElementById("startButton");
const restartLevelButton = document.getElementById("restartLevelButton");
const menuOverlay = document.getElementById("menuOverlay");
const mainMenuPanel = document.getElementById("mainMenuPanel");
const levelSelectPanel = document.getElementById("levelSelectPanel");
const playButton = document.getElementById("playButton");
const playLevelLabel = document.getElementById("playLevelLabel");
const levelSelectButton = document.getElementById("levelSelectButton");
const menuSettingsButton = document.getElementById("menuSettingsButton");
const level1Button = document.getElementById("level1Button");
const level2Button = document.getElementById("level2Button");
const level1Status = document.getElementById("level1Status");
const level2Status = document.getElementById("level2Status");
const levelBackButton = document.getElementById("levelBackButton");
const pauseOverlay = document.getElementById("pauseOverlay");
const resumeButton = document.getElementById("resumeButton");
const pauseRestartButton = document.getElementById("pauseRestartButton");
const pauseSettingsButton = document.getElementById("pauseSettingsButton");
const pauseMenuButton = document.getElementById("pauseMenuButton");
const settingsOverlay = document.getElementById("settingsOverlay");
const settingsVolumeRange = document.getElementById("settingsVolumeRange");
const settingsMuteButton = document.getElementById("settingsMuteButton");
const settingsBackButton = document.getElementById("settingsBackButton");
const easyModeCheckbox = document.getElementById("easyModeCheckbox");
const hintEnabledCheckbox = document.getElementById("hintEnabledCheckbox");
const hintPanel = document.getElementById("hintPanel");
const hintText = document.getElementById("hintText");
const hintButton = document.getElementById("hintButton");
const volumeRange = document.getElementById("volumeRange");
const muteButton = document.getElementById("muteButton");

const WIDTH = 960;
const HEIGHT = 540;
const TAU = Math.PI * 2;
const keys = new Set();
const particles = [];
const nodes = [];
const hazards = [];
const stars = [];
const playerHistory = [];
const obstacles = [
  { x: 48, y: 44, radius: 34, kind: "turbine" },
  { x: 912, y: 44, radius: 34, kind: "turbine" },
  { x: 48, y: 468, radius: 42, kind: "turbine" },
  { x: 912, y: 468, radius: 42, kind: "turbine" },
  { x: 480, y: 180, radius: 78, kind: "generator" },
  { x: 680, y: 180, radius: 55, kind: "flywheel" }
];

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
let flywheelAngle = 0;
let flywheelRPM = 0;
let secondaryFlywheelAngle = 0;
let secondaryFlywheelRPM = 0;
let assemblyARPM = 0;
let assemblyAAngle = 0;
let assemblyATarget = 0;
let assemblyACurrent = 0;
let assemblyAOutput = 0;
let assemblyBRPM = 0;
let assemblyBAngle = 0;
let assemblyBTarget = 0;
let assemblyBCurrent = 0;
let assemblyBOutput = 0;
let assemblyBManualTarget = 0;
let assemblyBManualMode = false;
let selectedAssembly = 1;
let flywheelTargetRPM = 0;
let manualFlywheelTarget = 0;
let manualFlywheelMode = false;
let clutchEngaged = true;
let coilExcited = true;
let assemblyACoilExcited = true;
let assemblyBCoilExcited = true;
let brakeEngaged = false;
let emergencyReleaseTimer = 0;
let coilCurrent = 0;
let generatorOutput = 0;
let torqueSpikeTimer = 0;
let torqueWarningTimer = 0;
let nextTorqueSpikeTimer = 7;
let torqueSpikeStrength = 0;
let torqueSpikeTarget = 1;
let activeTorqueSpikeTarget = 1;
let missionDuration = 30;
let easyMode = true;
let hintEnabled = true;
let hintTimer = 0;
let missionSafeTime = 0;
let missionFailed = false;
let missionComplete = false;
let missionFailureReason = "";
let redlineRPM = 3000;
let assemblyARedline = 3200;
let assemblyBRedline = 3400;
let currentLevel = 1;
let unlockedLevel = 1;
let pendingStartAction = null;
let settingsReturn = "menu";
const completedMissions = new Set();
let historyTimer = 0;
let shadowContactCooldown = 0;
let shadowDistance = Infinity;
let shadowWarningLevel = 0;
let shadowWarningPulse = 0;
let currentLane = "LANE A";
let laneTransitionTimer = 0;
let sceneFade = 0;
let audioContext = null;
let masterGain = null;
let ambientGain = null;
let turbineGain = null;
let turbineOscillator = null;
let turbineFilter = null;
let audioVolume = .35;
let audioMuted = false;
let audioReady = false;
const shadowEnemy = {
  x: WIDTH / 2,
  y: HEIGHT / 2,
  vx: 0,
  vy: 0,
  radius: 17,
  active: false,
  phase: 0
};
const controlHitboxes = [];

const player = {
  x: WIDTH / 2,
  y: HEIGHT / 2,
  vx: 0,
  vy: 0,
  radius: 15,
  angle: 0,
  walkPhase: 0,
  charge: 100,
  rpm: 0,
  pulseCooldown: 0,
  invulnerable: 0
};

function random(min, max) {
  return min + Math.random() * (max - min);
}

function saveCompletedMission(level) {
  completedMissions.add(level);
  try {
    localStorage.setItem("g1394-completed-missions", JSON.stringify([...completedMissions]));
  } catch (error) {
    console.warn("Completed mission could not be saved.", error);
  }
}

function updateLevelSelection() {
  playLevelLabel.textContent = String(currentLevel);
  level1Status.textContent = completedMissions.has(1) ? "COMPLETED" : "AVAILABLE";
  level2Status.textContent = unlockedLevel >= 2 ?
    (completedMissions.has(2) ? "COMPLETED" : "AVAILABLE") : "LOCKED";
  level2Button.classList.toggle("locked", unlockedLevel < 2);
  level2Button.disabled = unlockedLevel < 2;
}

function showMainMenu() {
  gameState = "menu";
  pauseOverlay.classList.add("hidden");
  settingsOverlay.classList.add("hidden");
  startOverlay.classList.add("hidden");
  menuOverlay.classList.remove("hidden");
  mainMenuPanel.hidden = false;
  levelSelectPanel.hidden = true;
  updateLevelSelection();
}

function returnToMainMenu() {
  showMainMenu();
}

function showLevelSelect() {
  mainMenuPanel.hidden = true;
  levelSelectPanel.hidden = false;
  updateLevelSelection();
}

function openSettings(returnTo) {
  settingsReturn = returnTo;
  settingsOverlay.classList.remove("hidden");
  menuOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  settingsVolumeRange.value = volumeRange.value;
  settingsMuteButton.textContent = audioMuted ? "UNMUTE" : "MUTE";
  settingsMuteButton.classList.toggle("muted", audioMuted);
  easyModeCheckbox.checked = easyMode;
  hintEnabledCheckbox.checked = hintEnabled;
}

function closeSettings() {
  settingsOverlay.classList.add("hidden");
  if (settingsReturn === "pause") pauseOverlay.classList.remove("hidden");
  else {
    menuOverlay.classList.remove("hidden");
    mainMenuPanel.hidden = false;
    levelSelectPanel.hidden = true;
  }
}

function togglePause() {
  if (gameState === "playing") {
    gameState = "paused";
    pauseOverlay.classList.remove("hidden");
  } else if (gameState === "paused") {
    gameState = "playing";
    pauseOverlay.classList.add("hidden");
  }
}

function showContextHint() {
  if (!hintEnabled || gameState !== "playing") return;
  let text = "Use 1/2 to select a flywheel, then Q/Z/C to accelerate, decelerate, or neutralize.";
  if (currentLevel === 2 && shadowWarningLevel >= 1)
    text = "The three-second shadow is close. Move through the central passage and keep distance.";
  else if (currentLevel === 2 && (assemblyARPM >= assemblyARedline * .82 || assemblyBRPM >= assemblyBRedline * .82))
    text = "A flywheel is near redline. Use Z to decelerate the selected assembly or C to neutralize.";
  else if (torqueSpikeTimer > 0)
    text = "Backspin spike active. Reduce RPM with Z and watch both gauges.";
  else if (currentLevel === 2)
    text = "Select A with 1 or B with 2. Q accelerates, Z decelerates, C neutralizes.";
  else
    text = "Hold Q to accelerate the flywheel, Z to decelerate, and C to return to neutral.";
  hintText.textContent = text;
  hintPanel.hidden = false;
  hintTimer = 6;
}

function toggleHint() {
  if (!hintEnabled) return;
  if (hintPanel.hidden) showContextHint();
  else hintPanel.hidden = true;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function ensureAudio() {
  if (audioReady) {
    if (audioContext?.state === "suspended") audioContext.resume();
    return;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  audioContext = new AudioContextClass();
  masterGain = audioContext.createGain();
  masterGain.gain.value = audioMuted ? 0 : audioVolume;
  masterGain.connect(audioContext.destination);

  ambientGain = audioContext.createGain();
  ambientGain.gain.value = .045;
  ambientGain.connect(masterGain);
  const ambientOsc = audioContext.createOscillator();
  const ambientOsc2 = audioContext.createOscillator();
  const ambientFilter = audioContext.createBiquadFilter();
  ambientOsc.type = "sine";
  ambientOsc.frequency.value = 38;
  ambientOsc2.type = "triangle";
  ambientOsc2.frequency.value = 57;
  ambientFilter.type = "lowpass";
  ambientFilter.frequency.value = 130;
  ambientOsc.connect(ambientFilter);
  ambientOsc2.connect(ambientFilter);
  ambientFilter.connect(ambientGain);
  ambientOsc.start();
  ambientOsc2.start();

  const noiseBuffer = audioContext.createBuffer(1, audioContext.sampleRate * 2, audioContext.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i++) noiseData[i] = Math.random() * 2 - 1;
  const noiseSource = audioContext.createBufferSource();
  const noiseFilter = audioContext.createBiquadFilter();
  noiseSource.buffer = noiseBuffer;
  noiseSource.loop = true;
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 180;
  noiseSource.connect(noiseFilter);
  noiseFilter.connect(ambientGain);
  noiseSource.start();

  turbineGain = audioContext.createGain();
  turbineGain.gain.value = .018;
  turbineFilter = audioContext.createBiquadFilter();
  turbineFilter.type = "lowpass";
  turbineFilter.frequency.value = 520;
  turbineOscillator = audioContext.createOscillator();
  turbineOscillator.type = "sawtooth";
  turbineOscillator.frequency.value = 55;
  turbineOscillator.connect(turbineFilter);
  turbineFilter.connect(turbineGain);
  turbineGain.connect(masterGain);
  turbineOscillator.start();
  audioReady = true;
}

function setAudioVolume(value) {
  audioVolume = clamp(value, 0, 1);
  if (masterGain) masterGain.gain.setTargetAtTime(audioMuted ? 0 : audioVolume, audioContext.currentTime, .04);
  volumeRange.value = String(Math.round(audioVolume * 100));
  settingsVolumeRange.value = volumeRange.value;
  try { localStorage.setItem("g1394-volume", String(audioVolume)); } catch (error) {
    console.warn("Sound volume could not be saved.", error);
  }
}

function toggleMute() {
  audioMuted = !audioMuted;
  if (masterGain) masterGain.gain.setTargetAtTime(audioMuted ? 0 : audioVolume, audioContext.currentTime, .04);
  muteButton.textContent = audioMuted ? "UNMUTE" : "MUTE";
  muteButton.classList.toggle("muted", audioMuted);
  settingsMuteButton.textContent = audioMuted ? "UNMUTE" : "MUTE";
  settingsMuteButton.classList.toggle("muted", audioMuted);
  try { localStorage.setItem("g1394-muted", audioMuted ? "1" : "0"); } catch (error) {
    console.warn("Mute state could not be saved.", error);
  }
}

function playTone(frequency, duration, type = "sine", volume = .12, slide = 0) {
  ensureAudio();
  if (!audioContext || audioMuted) return;
  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, frequency + slide), now + duration);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(.001, now + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(now);
  osc.stop(now + duration);
}

function playNoise(duration = .18, volume = .08, cutoff = 900) {
  ensureAudio();
  if (!audioContext || audioMuted) return;
  const buffer = audioContext.createBuffer(1, audioContext.sampleRate * duration, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = audioContext.createBufferSource();
  const filter = audioContext.createBiquadFilter();
  const gain = audioContext.createGain();
  source.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.value = cutoff;
  gain.gain.setValueAtTime(volume, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  source.start();
}

function playCollect() { playTone(620, .12, "sine", .12, 260); playTone(920, .16, "sine", .07, 120); }
function playHit() { playNoise(.25, .16, 420); playTone(95, .28, "sawtooth", .14, -45); }
function playPulse() { playTone(140, .32, "sine", .13, 420); playNoise(.12, .06, 1200); }
function playBackspinAlarm() { playTone(180, .22, "square", .12, -70); playTone(250, .18, "square", .08, -110); }
function playVictory() { playTone(520, .18, "sine", .12, 130); playTone(690, .22, "sine", .12, 180); playTone(880, .35, "sine", .12, 220); }
function playGameOver() { playTone(180, .5, "sawtooth", .13, -90); playTone(110, .65, "square", .08, -40); }
function playFail() { playTone(260, .38, "sawtooth", .12, -170); playNoise(.18, .08, 550); }

function updateAudio() {
  if (!audioReady || !turbineOscillator || !turbineGain) return;
  const rpm = currentLevel === 2 ? Math.max(assemblyARPM, assemblyBRPM) : Math.max(flywheelRPM, secondaryFlywheelRPM);
  const now = audioContext.currentTime;
  turbineOscillator.frequency.setTargetAtTime(48 + rpm * .018, now, .08);
  turbineFilter.frequency.setTargetAtTime(220 + rpm * .13, now, .08);
  turbineGain.gain.setTargetAtTime(.012 + clamp(rpm / 4000, 0, 1) * .075, now, .08);
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function resetGame() {
  syncLevelObstacles();
  Object.assign(player, {
    x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0,
    angle: 0, charge: 100, rpm: 0, pulseCooldown: 0, invulnerable: 2
  });
  nodes.length = 0;
  hazards.length = 0;
  particles.length = 0;
  playerHistory.length = 0;
  historyTimer = 0;
  shadowContactCooldown = 0;
  shadowDistance = Infinity;
  shadowWarningLevel = 0;
  shadowWarningPulse = 0;
  currentLane = "LANE A";
  laneTransitionTimer = 0;
  sceneFade = 0;
  Object.assign(shadowEnemy, {
    x: player.x, y: player.y, vx: 0, vy: 0, active: false, phase: 0
  });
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
  flywheelAngle = 0;
  flywheelRPM = 0;
  secondaryFlywheelAngle = 0;
  secondaryFlywheelRPM = 0;
  assemblyARPM = 0;
  assemblyAAngle = 0;
  assemblyATarget = 0;
  assemblyACurrent = 0;
  assemblyAOutput = 0;
  assemblyBRPM = 0;
  assemblyBAngle = 0;
  assemblyBTarget = 0;
  assemblyBCurrent = 0;
  assemblyBOutput = 0;
  assemblyBManualTarget = 0;
  assemblyBManualMode = false;
  selectedAssembly = 1;
  flywheelTargetRPM = 0;
  manualFlywheelTarget = 0;
  manualFlywheelMode = false;
  clutchEngaged = true;
  coilExcited = true;
  assemblyACoilExcited = true;
  assemblyBCoilExcited = true;
  brakeEngaged = false;
  emergencyReleaseTimer = 0;
  coilCurrent = 0;
  generatorOutput = 0;
  torqueSpikeTimer = 0;
  torqueWarningTimer = 0;
  nextTorqueSpikeTimer = currentLevel === 2 ?
    (easyMode ? random(5, 8) : random(3, 6)) :
    (easyMode ? random(6, 10) : random(4, 8));
  torqueSpikeStrength = 0;
  torqueSpikeTarget = 1;
  activeTorqueSpikeTarget = 1;
  missionDuration = currentLevel === 2 ? (easyMode ? 30 : 35) : (easyMode ? 25 : 30);
  redlineRPM = currentLevel === 2 ? (easyMode ? 3000 : 3200) : (easyMode ? 2800 : 3000);
  assemblyARedline = currentLevel === 2 ? (easyMode ? 3000 : 3200) : 3200;
  assemblyBRedline = currentLevel === 2 ? (easyMode ? 3200 : 3400) : 3400;
  missionSafeTime = 0;
  missionFailed = false;
  missionComplete = false;
  missionFailureReason = "";
  for (let i = 0; i < 5; i++) spawnNode();
  gameState = "playing";
  startOverlay.classList.add("hidden");
  restartLevelButton.hidden = true;
  updateLevelBadge();
}

function syncLevelObstacles() {
  obstacles.length = 0;
  if (currentLevel === 1) {
    obstacles.push(
      { x: 48, y: 44, radius: 34, kind: "turbine" },
      { x: 912, y: 44, radius: 34, kind: "turbine" },
      { x: 48, y: 468, radius: 42, kind: "turbine" },
      { x: 912, y: 468, radius: 42, kind: "turbine" },
      { x: 480, y: 180, radius: 78, kind: "generator" },
      { x: 680, y: 180, radius: 55, kind: "flywheel" }
    );
  } else {
    obstacles.push(
      { x: 380, y: 180, radius: 72, kind: "assembly" },
      { x: 580, y: 340, radius: 72, kind: "assembly" },
      { x: 180, y: 250, radius: 38, kind: "turbine" },
      { x: 780, y: 250, radius: 38, kind: "turbine" },
      { x: 270, y: 100, w: 42, h: 170, shape: "rect", kind: "platform" },
      { x: 270, y: 340, w: 42, h: 110, shape: "rect", kind: "platform" },
      { x: 648, y: 100, w: 42, h: 170, shape: "rect", kind: "platform" },
      { x: 648, y: 340, w: 42, h: 110, shape: "rect", kind: "platform" },
    );
  }
}

function startLevel(level) {
  if (level > unlockedLevel) return;
  currentLevel = level;
  pendingStartAction = null;
  const level2A = easyMode ? 3000 : 3200;
  const level2B = easyMode ? 3200 : 3400;
  const level1Redline = easyMode ? 2800 : 3000;
  const level2Duration = easyMode ? 30 : 35;
  const level1Duration = easyMode ? 25 : 30;
  const missionText = document.querySelector(".overlay-card p:not(.eyebrow)");
  if (missionText) {
    missionText.textContent = currentLevel === 2 ?
      `Manage Assembly A and B with 1/2 + Q/Z/C. Keep A below ${level2A} and B below ${level2B} for ${level2Duration} seconds while avoiding the three-second shadow chase. Alternating backspin spikes disturb both lanes.` :
      `Keep both flywheels below ${level1Redline} RPM for ${level1Duration} seconds. A redline violation immediately fails the mission.`;
  }
  resetGame();
}

function updateLevelBadge() {
  const badge = document.getElementById("levelBadge");
  if (badge) badge.textContent = `LEVEL ${currentLevel} / L2 ${unlockedLevel >= 2 ? "UNLOCKED" : "LOCKED"}`;
}

function unlockLevel(level) {
  unlockedLevel = Math.max(unlockedLevel, level);
  try {
    localStorage.setItem("g1394-unlocked-level", String(unlockedLevel));
  } catch (error) {
    console.warn("Level unlock could not be saved to localStorage.", error);
  }
  updateLevelBadge();
}

function spawnNode() {
  let node;
  do {
    node = { x: random(35, WIDTH - 35), y: random(35, HEIGHT - 35), radius: 9, phase: random(0, TAU) };
  } while (
    distance(node, player) < 130 ||
    obstacles.some(obstacle => distance(node, obstacle) < obstacle.radius + 24)
  );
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
  playCollect();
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
  playHit();
  if (lives <= 0) endGame(false);
}

function hitShadowEnemy() {
  if (gameState !== "playing") return;
  shadowContactCooldown = 2.2;
  player.vx *= -.55;
  player.vy *= -.55;
  combo = 1;
  comboTimer = 0;
  screenShake = 15;
  flash = .38;
  burst(player.x, player.y, "#8b5cff", 30, 230);
  endGame(false, "The shadow caught you. The turbine mission ended immediately.", true);
}

function pulse() {
  if (player.pulseCooldown > 0 || gameState !== "playing") return;
  player.pulseCooldown = 2.2;
  player.charge = Math.max(0, player.charge - 18);
  playPulse();
  burst(player.x, player.y, "#39efff", 26, 260);
  for (const hazard of hazards) {
    if (distance(player, hazard) < 145) {
      hazard.alive = false;
      score += 50;
      burst(hazard.x, hazard.y, "#ffb13b", 12, 150);
    }

  }
}

function resolveObstacleCollisions() {
  for (const obstacle of obstacles) {
    if (obstacle.shape === "rect") {
      const closestX = clamp(player.x, obstacle.x, obstacle.x + obstacle.w);
      const closestY = clamp(player.y, obstacle.y, obstacle.y + obstacle.h);
      let dx = player.x - closestX;
      let dy = player.y - closestY;
      let dist = Math.hypot(dx, dy);
      if (dist >= player.radius) continue;
      if (dist < .001) {
        const left = Math.abs(player.x - obstacle.x);
        const right = Math.abs(obstacle.x + obstacle.w - player.x);
        const top = Math.abs(player.y - obstacle.y);
        const bottom = Math.abs(obstacle.y + obstacle.h - player.y);
        const minEdge = Math.min(left, right, top, bottom);
        if (minEdge === left) { dx = -1; dy = 0; dist = 1; }
        else if (minEdge === right) { dx = 1; dy = 0; dist = 1; }
        else if (minEdge === top) { dx = 0; dy = -1; dist = 1; }
        else { dx = 0; dy = 1; dist = 1; }
      }
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = player.radius - dist;
      player.x += nx * overlap;
      player.y += ny * overlap;
      const velocityAlongNormal = player.vx * nx + player.vy * ny;
      if (velocityAlongNormal < 0) {
        player.vx -= 1.75 * velocityAlongNormal * nx;
        player.vy -= 1.75 * velocityAlongNormal * ny;
      }
      continue;
    }
    const dx = player.x - obstacle.x;
    const dy = player.y - obstacle.y;
    const dist = Math.hypot(dx, dy);
    const minDist = player.radius + obstacle.radius;
    if (dist >= minDist) continue;

    const nx = dist > .001 ? dx / dist : 1;
    const ny = dist > .001 ? dy / dist : 0;
    const overlap = minDist - dist;
    player.x += nx * overlap;
    player.y += ny * overlap;
    const velocityAlongNormal = player.vx * nx + player.vy * ny;
    if (velocityAlongNormal < 0) {
      player.vx -= 1.75 * velocityAlongNormal * nx;
      player.vy -= 1.75 * velocityAlongNormal * ny;
    }
  }
}

function toggleClutch() {
  if (emergencyReleaseTimer > 0) return;
  clutchEngaged = !clutchEngaged;
}

function toggleCoil() {
  if (currentLevel === 2) assemblyACoilExcited = !assemblyACoilExcited;
  else coilExcited = !coilExcited;
}

function toggleCoilB() {
  assemblyBCoilExcited = !assemblyBCoilExcited;
}

function toggleBrake() {
  if (emergencyReleaseTimer > 0) return;
  brakeEngaged = !brakeEngaged;
}

function emergencyRelease() {
  if (emergencyReleaseTimer > 0) return;
  emergencyReleaseTimer = 1.35;
  clutchEngaged = false;
  brakeEngaged = true;
  flywheelRPM = 0;
  playBackspinAlarm();
  burst(480, 180, "#ffb13b", 34, 280);
  screenShake = 10;
}

function endGame(won, reason = "", caught = false) {
  gameState = "ended";
  const card = startOverlay.querySelector(".overlay-card");
  const levelVictory = won && currentLevel === 1;
  card.querySelector(".eyebrow").textContent = caught ? "GAME OVER" :
    won ? `LEVEL ${currentLevel} VICTORY` : "DYNAMO FAILURE";
  card.querySelector("h2").textContent = won ?
    (levelVictory ? "Level 1 complete." : "Level 2 victory.") :
      caught ? "Caught by the shadow." : "Mission failed.";
  card.querySelector("p:not(.eyebrow)").textContent =
    reason || `Final score: ${score.toLocaleString()} · RPM peak: ${Math.round(player.rpm).toLocaleString()}`;
  if (levelVictory) {
    unlockLevel(2);
    saveCompletedMission(1);
    startButton.textContent = "PROCEED TO LEVEL 2";
    pendingStartAction = () => startLevel(2);
    restartLevelButton.hidden = false;
    restartLevelButton.textContent = "RESTART LEVEL 1";
  } else {
    if (won && currentLevel === 2) saveCompletedMission(2);
    startButton.textContent = caught ? "RESTART LEVEL 2" : won ? "REPLAY LEVEL 2" : "RESTART LEVEL";
    pendingStartAction = () => resetGame();
    restartLevelButton.hidden = true;
  }
  startOverlay.classList.remove("hidden");
  if (won) playVictory();
  else if (caught) playGameOver();
  else playFail();
}

function update(dt) {
  if (gameState !== "playing") return;

  elapsed += dt;
  if (hintTimer > 0) {
    hintTimer -= dt;
    if (hintTimer <= 0) hintPanel.hidden = true;
  }
  if (!missionFailed && !missionComplete) {
    const primaryOverRedline = currentLevel === 2 ? assemblyARPM >= assemblyARedline : flywheelRPM >= redlineRPM;
    const secondaryOverRedline = currentLevel === 2 ? assemblyBRPM >= assemblyBRedline : secondaryFlywheelRPM >= redlineRPM;
    if (primaryOverRedline || secondaryOverRedline) {
      missionFailed = true;
      missionFailureReason = primaryOverRedline && secondaryOverRedline ?
        `Both assemblies exceeded their redline limits.` :
        primaryOverRedline ? `Assembly A exceeded its ${assemblyARedline} RPM redline.` :
          `Assembly B exceeded its ${assemblyBRedline} RPM redline.`;
      endGame(false, missionFailureReason);
    } else {
      const shadowDanger = currentLevel === 2 && shadowWarningLevel >= (easyMode ? 3 : 2);
      if (!shadowDanger) missionSafeTime = Math.min(missionDuration, missionSafeTime + dt);
      if (missionSafeTime >= missionDuration) {
        missionComplete = true;
        endGame(true, currentLevel === 2 ?
          `All objectives complete: Assembly A and B remained below redline for ${missionDuration} seconds while the three-second shadow chase was managed.` :
          `Both flywheels remained below the ${redlineRPM} RPM redline for ${missionDuration} seconds.`);
      }
    }
  }
  timeLeft = Math.max(0, 60 - elapsed);
  if (timeLeft <= 0 && !missionComplete && !missionFailed) {
    missionFailed = true;
    endGame(false, "Mission time expired before safe RPM was maintained.");
  }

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
  resolveObstacleCollisions();
  if (speed > 10) player.angle = Math.atan2(player.vy, player.vx);
  player.walkPhase += dt * (4 + speed * .045);
  player.rpm += (speed * 25 - player.rpm) * dt * 2.2;
  player.rpm = clamp(player.rpm, 0, 9000);

  const previousLane = currentLane;
  if (player.x > 270 && player.x < 648 && player.y > 270 && player.y < 340) currentLane = "PASSAGE";
  else currentLane = player.x < 480 ? "LANE A" : "LANE B";
  if (previousLane !== currentLane) {
    laneTransitionTimer = .6;
    burst(player.x, player.y, currentLane === "PASSAGE" ? "#39efff" : "#ffc857", 10, 90);
  }
  laneTransitionTimer = Math.max(0, laneTransitionTimer - dt);
  sceneFade = Math.min(1, sceneFade + dt * 2.2);

  historyTimer -= dt;
  if (historyTimer <= 0) {
    playerHistory.push({ x: player.x, y: player.y, angle: player.angle, time: elapsed });
    historyTimer = 1 / 30;
  }
  const historyCutoff = elapsed - 3;
  while (playerHistory.length > 1 && playerHistory[1].time < historyCutoff) playerHistory.shift();
  shadowContactCooldown = Math.max(0, shadowContactCooldown - dt);
  shadowEnemy.phase += dt * 3.4;
  const delayedTime = elapsed - 3;
  if (delayedTime >= 0 && playerHistory.length > 1) {
    shadowEnemy.active = true;
    let before = playerHistory[0];
    let after = playerHistory[playerHistory.length - 1];
    for (let i = 0; i < playerHistory.length - 1; i++) {
      if (playerHistory[i].time <= delayedTime && playerHistory[i + 1].time >= delayedTime) {
        before = playerHistory[i];
        after = playerHistory[i + 1];
        break;
      }
    }
    const span = after.time - before.time;
    const interpolation = span > 0 ? clamp((delayedTime - before.time) / span, 0, 1) : 0;
    const previousX = shadowEnemy.x;
    const previousY = shadowEnemy.y;
    shadowEnemy.x = before.x + (after.x - before.x) * interpolation;
    shadowEnemy.y = before.y + (after.y - before.y) * interpolation;
    shadowEnemy.vx = (shadowEnemy.x - previousX) / Math.max(dt, .001);
    shadowEnemy.vy = (shadowEnemy.y - previousY) / Math.max(dt, .001);
    shadowDistance = distance(player, shadowEnemy);
    shadowWarningLevel = shadowDistance < 55 ? 3 : shadowDistance < 110 ? 2 : shadowDistance < 180 ? 1 : 0;
    shadowWarningPulse = shadowWarningLevel > 0 ? Math.min(1, shadowWarningPulse + dt * 4) : Math.max(0, shadowWarningPulse - dt * 3);
    if (shadowDistance < player.radius + shadowEnemy.radius) hitShadowEnemy();
  } else {
    shadowDistance = Infinity;
    shadowWarningLevel = 0;
    shadowWarningPulse = Math.max(0, shadowWarningPulse - dt * 3);
  }

  if (emergencyReleaseTimer > 0) {
    emergencyReleaseTimer -= dt;
    if (emergencyReleaseTimer <= 0) {
      emergencyReleaseTimer = 0;
      clutchEngaged = true;
      brakeEngaged = false;
    }
  }
  const accelerating = keys.has("KeyQ");
  const decelerating = keys.has("KeyZ");
  const selectedA = currentLevel !== 2 || selectedAssembly === 1;
  const selectedB = currentLevel === 2 && selectedAssembly === 2;
  if ((accelerating || decelerating) && selectedA) {
    manualFlywheelMode = true;
    const rampRate = accelerating ? 1100 : 900;
    const direction = accelerating ? 1 : -1;
    manualFlywheelTarget = clamp(manualFlywheelTarget + direction * rampRate * dt, 0, 4000);
  } else if (keys.has("KeyC") && selectedA) {
    manualFlywheelMode = true;
    manualFlywheelTarget += (0 - manualFlywheelTarget) * Math.min(1, dt * 3.2);
  } else if (manualFlywheelMode && manualFlywheelTarget < 1) {
    manualFlywheelMode = false;
  }

  if ((accelerating || decelerating) && selectedB) {
    assemblyBManualMode = true;
    const rampRate = accelerating ? 1050 : 850;
    const direction = accelerating ? 1 : -1;
    assemblyBManualTarget = clamp(assemblyBManualTarget + direction * rampRate * dt, 0, 4000);
  } else if (keys.has("KeyC") && selectedB) {
    assemblyBManualMode = true;
    assemblyBManualTarget += (0 - assemblyBManualTarget) * Math.min(1, dt * 3.2);
  } else if (assemblyBManualMode && assemblyBManualTarget < 1) {
    assemblyBManualMode = false;
  }

  const automaticTarget = clutchEngaged && !brakeEngaged ? 520 + player.rpm * .32 : 0;
  flywheelTargetRPM = manualFlywheelMode ? manualFlywheelTarget : automaticTarget;
  if (brakeEngaged) flywheelTargetRPM = 0;
  const flywheelResponse = brakeEngaged || emergencyReleaseTimer > 0 ? 5.8 :
    accelerating ? 2.1 : decelerating ? 2.6 : clutchEngaged ? 1.35 : .55;
  if (currentLevel === 2) {
    assemblyATarget = manualFlywheelMode ? manualFlywheelTarget : 520 + player.rpm * .28;
    assemblyAOutput = assemblyATarget;
    assemblyARPM += (assemblyATarget - assemblyARPM) * Math.min(1, dt *
      (selectedA && accelerating ? 2.1 : selectedA && decelerating ? 2.6 : 1.25));
    assemblyBTarget = assemblyBManualMode ? assemblyBManualTarget : 620 + player.rpm * .24;
    assemblyBRPM += (assemblyBTarget - assemblyBRPM) * Math.min(1, dt *
      (selectedB && accelerating ? 2.1 : selectedB && decelerating ? 2.6 : 1.18));
    assemblyAAngle += assemblyARPM / 60 * TAU * dt;
    assemblyBAngle += assemblyBRPM / 60 * TAU * dt;
    assemblyACurrent += ((assemblyACoilExcited ? clamp(assemblyARPM / 28, 0, 100) : 0) - assemblyACurrent) * dt * 3.2;
    assemblyBCurrent += ((assemblyBCoilExcited ? clamp(assemblyBRPM / 28, 0, 100) : 0) - assemblyBCurrent) * dt * 3.2;
    assemblyAOutput = assemblyACurrent * .72;
    assemblyBOutput = assemblyBCurrent * .72;
    flywheelRPM = assemblyARPM;
    secondaryFlywheelRPM = assemblyBRPM;
  } else {
    flywheelRPM += (flywheelTargetRPM - flywheelRPM) * Math.min(1, dt * flywheelResponse);
  }

  nextTorqueSpikeTimer -= dt;
  if (nextTorqueSpikeTimer <= 0 && torqueSpikeTimer <= 0) {
    torqueSpikeTimer = .82;
    torqueWarningTimer = 1.8;
    torqueSpikeStrength = currentLevel === 2 ? random(1800, 2700) : random(1600, 2400);
    activeTorqueSpikeTarget = torqueSpikeTarget;
    torqueSpikeTarget = torqueSpikeTarget === 1 ? 2 : 1;
    nextTorqueSpikeTimer = currentLevel === 2 ?
      (easyMode ? random(5, 8) : random(3, 6)) :
      (easyMode ? random(6, 10) : random(4, 8));
    playBackspinAlarm();
    screenShake = 12;
    flash = .22;
    burst(480, 180, "#ff3b55", 22, 240);
  }
  if (torqueSpikeTimer > 0) {
    const spikeCurve = Math.sin(torqueSpikeTimer / .82 * Math.PI);
    const reverseTorque = torqueSpikeStrength * spikeCurve * dt;
    const strongTarget = activeTorqueSpikeTarget === 1;
    if (currentLevel === 2) {
      assemblyARPM -= strongTarget ? reverseTorque : reverseTorque * .32;
      assemblyBRPM -= strongTarget ? reverseTorque * .32 : reverseTorque;
      flywheelRPM = assemblyARPM;
      secondaryFlywheelRPM = assemblyBRPM;
    } else {
      flywheelRPM -= strongTarget ? reverseTorque : reverseTorque * .32;
      secondaryFlywheelRPM -= strongTarget ? reverseTorque * .32 : reverseTorque;
    }
    torqueSpikeTimer -= dt;
  }
  torqueWarningTimer = Math.max(0, torqueWarningTimer - dt);

  if (currentLevel === 2) {
    flywheelAngle += assemblyARPM / 60 * TAU * dt;
    secondaryFlywheelAngle += assemblyBRPM / 60 * TAU * dt;
  } else {
  const speedDifference = flywheelRPM - secondaryFlywheelRPM;
  const torqueTransfer = speedDifference * .72;
  const primaryTorque = -torqueTransfer * .19;
  const secondaryTorque = torqueTransfer * .58;
  const secondaryLoad = secondaryFlywheelRPM > 0 ? 28 : 0;
  flywheelRPM += primaryTorque * dt;
  secondaryFlywheelRPM += (secondaryTorque - secondaryLoad) * dt;
  secondaryFlywheelRPM = clamp(secondaryFlywheelRPM, -4000, 4000);
  flywheelAngle += flywheelRPM / 60 * TAU * dt;
  secondaryFlywheelAngle += secondaryFlywheelRPM / 60 * TAU * dt;
  }
  if (currentLevel !== 2) coilCurrent += ((coilExcited && clutchEngaged ? clamp(flywheelRPM / 28, 0, 100) : 0) - coilCurrent) * dt * 3.2;
  generatorOutput = coilCurrent * .72;
  if ((currentLevel === 2 ? assemblyACoilExcited : coilExcited) && (currentLevel === 2 ? assemblyARPM > 250 : flywheelRPM > 250))
    player.charge = Math.min(100, player.charge + (currentLevel === 2 ? assemblyAOutput : generatorOutput) * dt * .018);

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

function drawWater() {
  ctx.save();
  ctx.fillStyle = "#061923";
  ctx.fillRect(0, 420, WIDTH, 120);
  ctx.fillRect(0, 90, 95, 330);
  ctx.fillRect(865, 90, 95, 330);
  const waterGradient = ctx.createLinearGradient(0, 420, 0, 540);
  waterGradient.addColorStop(0, "rgba(26,119,139,.78)");
  waterGradient.addColorStop(.45, "rgba(8,70,91,.92)");
  waterGradient.addColorStop(1, "#04131d");
  ctx.fillStyle = waterGradient;
  ctx.fillRect(0, 428, WIDTH, 112);
  ctx.fillRect(0, 98, 87, 322);
  ctx.fillRect(873, 98, 87, 322);

  ctx.strokeStyle = "rgba(95,232,255,.42)";
  ctx.lineWidth = 1.4;
  for (let row = 0; row < 5; row++) {
    const y = 438 + row * 19;
    ctx.beginPath();
    for (let x = -20; x <= WIDTH + 20; x += 12) {
      const wave = Math.sin(x * .025 + elapsed * 2.2 + row) * 3;
      x === -20 ? ctx.moveTo(x, y + wave) : ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(57,239,255,.22)";
  for (let x = 8; x < 82; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, 105);
    ctx.bezierCurveTo(x + 8, 180, x - 8, 300, x + 4, 410);
    ctx.stroke();
  }
  for (let x = 880; x < 955; x += 18) {
    ctx.beginPath();
    ctx.moveTo(x, 105);
    ctx.bezierCurveTo(x - 8, 180, x + 8, 300, x - 4, 410);
    ctx.stroke();
  }
  ctx.restore();
  drawWaterSparkles();
}

function drawWaterSparkles() {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "rgba(128,244,255,.55)";
  for (let i = 0; i < 24; i++) {
    const x = (i * 47 + elapsed * (22 + i % 4 * 5)) % WIDTH;
    const y = 430 + (i * 19) % 95;
    const shimmer = .35 + Math.sin(elapsed * 3 + i) * .25;
    ctx.globalAlpha = clamp(shimmer, .1, .7);
    ctx.fillRect(x, y, 1.5 + i % 3, 1);
  }
  ctx.restore();
}

function drawCentralGenerator() {
  ctx.save();
  ctx.translate(480, 180);
  ctx.fillStyle = "#071016";
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 82, 0, TAU); ctx.fill(); ctx.stroke();

  const warningFlash = torqueWarningTimer > 0 && Math.floor(elapsed * 7) % 2 === 0;
  const lampPositions = [-52, -28, -4];
  lampPositions.forEach((lampY, i) => {
    const active = torqueWarningTimer > 0 && (i === 0 ? torqueSpikeTimer > 0 : i === 1 ? warningFlash : !warningFlash);
    ctx.fillStyle = active ? (i === 0 ? "#ff3b55" : i === 1 ? "#ffc857" : "#39ff88") : "#1b2529";
    ctx.shadowBlur = active ? 14 : 0;
    ctx.shadowColor = ctx.fillStyle;
    ctx.beginPath(); ctx.arc(137, lampY, 5, 0, TAU); ctx.fill();
  });
  ctx.shadowBlur = 0;
  ctx.fillStyle = torqueWarningTimer > 0 ? "#ff3b55" : "#78969d";
  ctx.font = "600 8px 'Share Tech Mono', monospace";
  const activeTargetLabel = currentLevel === 2 ?
    (activeTorqueSpikeTarget === 1 ? "A" : "B") :
    (activeTorqueSpikeTarget === 1 ? "PRIMARY" : "SECONDARY");
  ctx.fillText(torqueSpikeTimer > 0 ? `${activeTargetLabel} BACKSPIN` :
    torqueWarningTimer > 0 ? "RECOVERY" : "TORQUE OK", 110, 20);

  ctx.strokeStyle = "#151f24";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(67, -11); ctx.lineTo(145, -11); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(67, 11); ctx.lineTo(145, 11); ctx.stroke();
  ctx.strokeStyle = "#71878d";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(67, -8); ctx.lineTo(145, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(67, 8); ctx.lineTo(145, 8); ctx.stroke();
  ctx.fillStyle = "#263943";
  ctx.strokeStyle = "#71878d";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(68, 0, 18, 0, TAU); ctx.fill(); ctx.stroke();

  ctx.save();
  ctx.translate(200, 0);
  ctx.rotate(secondaryFlywheelAngle);
  ctx.fillStyle = "#263943";
  ctx.strokeStyle = "#a8bec2";
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, 48, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#0b1419";
  ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
  ctx.strokeStyle = "#71878d";
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8);
    ctx.beginPath(); ctx.moveTo(19, 0); ctx.lineTo(43, 0); ctx.stroke();
  }

  function drawIndependentAssembly(x, y, angle, rpm, current, label, redline, coilExcitedForAssembly) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#071016";
    ctx.strokeStyle = "#53676d";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 67, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.save();
    ctx.rotate(angle);
    ctx.strokeStyle = "#a8bec2";
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, TAU); ctx.stroke();
    ctx.fillStyle = "#263943";
    ctx.strokeStyle = "#71878d";
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.rotate(TAU / 10);
      ctx.beginPath();
      ctx.moveTo(8, -6); ctx.lineTo(43, -4); ctx.lineTo(43, 4); ctx.lineTo(8, 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#18272d";
    ctx.strokeStyle = "#71878d";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(48, -28, 50, 56, 7); ctx.fill(); ctx.stroke();
    const coilPulse = coilExcitedForAssembly ? .75 + Math.sin(elapsed * 5 + x) * .25 : 0;
    ctx.strokeStyle = coilExcitedForAssembly ? `rgba(255,177,59,${coilPulse})` : "#4a5152";
    ctx.lineWidth = 4;
    ctx.shadowBlur = coilExcitedForAssembly ? 12 + coilPulse * 6 : 0;
    ctx.shadowColor = "#ffb13b";
    for (let i = 0; i < 5; i++) {
      ctx.beginPath(); ctx.ellipse(61 + i * 6, 0, 7, 19, 0, 0, TAU); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#39efff";
    ctx.shadowBlur = current > 5 ? 16 + Math.sin(elapsed * 6 + y) * 5 : 0;
    ctx.shadowColor = "#39efff";
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#78969d";
    ctx.font = "600 8px 'Share Tech Mono', monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, 0, 84);
    ctx.fillStyle = rpm >= redline ? "#ff3b55" : rpm >= redline * .67 ? "#ffc857" : "#39ff88";
    ctx.fillText(`${Math.round(rpm)} RPM`, 0, 96);
    ctx.restore();
  }
  ctx.fillStyle = "#39efff";
  ctx.shadowBlur = 14;
  ctx.shadowColor = "#39efff";
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#263943";
  ctx.strokeStyle = "#71878d";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(145, 0, 18, 0, TAU); ctx.fill(); ctx.stroke();

  ctx.save();
  ctx.rotate(flywheelAngle);
  ctx.strokeStyle = "#a8bec2";
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(0, 0, 68, 0, TAU); ctx.stroke();
  ctx.fillStyle = "#263943";
  ctx.strokeStyle = "#71878d";
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    ctx.beginPath();
    ctx.moveTo(10, -7);
    ctx.lineTo(58, -5);
    ctx.lineTo(58, 5);
    ctx.lineTo(10, 7);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = "#0b1419";
  ctx.beginPath(); ctx.arc(0, 0, 26, 0, TAU); ctx.fill();
  ctx.fillStyle = "#39efff";
  ctx.shadowBlur = 18;
  ctx.shadowColor = "#39efff";
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, TAU); ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#18272d";
  ctx.strokeStyle = "#71878d";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(62, -34, 58, 68, 8); ctx.fill(); ctx.stroke();
  const coilPulse = coilExcited ? .75 + Math.sin(elapsed * 5) * .25 : 0;
  ctx.strokeStyle = coilExcited ? `rgba(255,177,59,${coilPulse})` : "#4a5152";
  ctx.lineWidth = 5;
  ctx.shadowBlur = coilExcited ? 14 + coilPulse * 6 : 0;
  ctx.shadowColor = "#ffb13b";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(78 + i * 6, 0, 8, 24, 0, 0, TAU);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  if (coilExcited && coilCurrent > 5) {
    ctx.strokeStyle = `rgba(57,239,255,${.12 + coilCurrent / 600})`;
    ctx.lineWidth = 2;
    for (let r = 92; r < 132; r += 13) {
      ctx.beginPath();
      ctx.arc(0, 0, r, -1.15, 1.15);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPipe(x1, y1, x2, y2, width, color = "#263943") {
  ctx.save();
  ctx.lineCap = "round";
  ctx.strokeStyle = "#071016";
  ctx.lineWidth = width + 10;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = "rgba(160,198,205,.22)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x1, y1 - width * .25); ctx.lineTo(x2, y2 - width * .25); ctx.stroke();
  ctx.fillStyle = "#16272f";
  ctx.beginPath(); ctx.arc(x1, y1, width * .55, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x2, y2, width * .55, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawTurbine(x, y, scale, rotation) {
  ctx.save();
  ctx.translate(x, y);
  ctx.translate(Math.sin(elapsed * 2.4 + x) * .7, Math.cos(elapsed * 2.1 + y) * .5);
  ctx.scale(scale, scale);
  ctx.rotate(rotation);
  ctx.fillStyle = "#101b21";
  ctx.strokeStyle = "#415860";
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 0, 52, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#263943";
  for (let i = 0; i < 8; i++) {
    ctx.rotate(TAU / 8);
    ctx.beginPath();
    ctx.moveTo(8, -8);
    ctx.lineTo(43, -17);
    ctx.lineTo(35, 5);
    ctx.lineTo(8, 8);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#39efff";
  ctx.shadowBlur = 14;
  ctx.shadowColor = "#39efff";
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawPlatform() {
  ctx.save();
  ctx.fillStyle = "#0a141a";
  ctx.fillRect(94, 88, 772, 332);
  ctx.fillStyle = "#1a2930";
  ctx.fillRect(104, 98, 752, 312);
  ctx.fillStyle = "#111c22";
  ctx.fillRect(116, 110, 728, 288);
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 2;
  ctx.strokeRect(104, 98, 752, 312);
  ctx.strokeStyle = "rgba(126,160,166,.18)";
  ctx.lineWidth = 1;
  for (let x = 126; x < 844; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 111); ctx.lineTo(x, 397); ctx.stroke();
  }
  for (let y = 121; y < 398; y += 24) {
    ctx.beginPath(); ctx.moveTo(117, y); ctx.lineTo(843, y); ctx.stroke();
  }
  ctx.fillStyle = "#6c858a";
  for (let x = 109; x < 855; x += 45) {
    ctx.fillRect(x, 103, 4, 4);
    ctx.fillRect(x, 401, 4, 4);
  }
  for (let y = 103; y < 405; y += 45) {
    ctx.fillRect(109, y, 4, 4);
    ctx.fillRect(851, y, 4, 4);
  }
  ctx.restore();
}

function drawEnvironment() {
  if (currentLevel === 2) {
    drawLevel2Environment();
    return;
  }
  ctx.fillStyle = "#03090d";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = "#08141a";
  ctx.fillRect(0, 0, WIDTH, 82);
  ctx.fillRect(0, 0, 88, HEIGHT);
  ctx.fillRect(872, 0, 88, HEIGHT);
  ctx.fillRect(0, 0, WIDTH, 14);
  ctx.fillStyle = "#14262d";
  ctx.fillRect(0, 82, WIDTH, 8);
  ctx.fillRect(88, 0, 8, HEIGHT);
  ctx.fillRect(864, 0, 8, HEIGHT);

  drawWater();
  drawPlatform();
  drawPipe(28, 154, 126, 154, 22);
  drawPipe(126, 154, 126, 72, 22);
  drawPipe(834, 154, 932, 154, 22);
  drawPipe(834, 154, 834, 72, 22);
  drawPipe(28, 338, 110, 338, 14, "#34484f");
  drawPipe(850, 338, 932, 338, 14, "#34484f");
  drawPipe(200, 430, 200, 510, 14, "#34484f");
  drawPipe(760, 430, 760, 510, 14, "#34484f");

  drawTurbine(48, 44, .62, elapsed * .55);
  drawTurbine(912, 44, .62, -elapsed * .55);
  drawTurbine(48, 468, .72, elapsed * .38);
  drawTurbine(912, 468, .72, -elapsed * .38);
  if (currentLevel === 2) {
    drawIndependentAssembly(380, 180, assemblyAAngle, assemblyARPM, assemblyACurrent, "ASSEMBLY A", assemblyARedline, assemblyACoilExcited);
    drawIndependentAssembly(580, 340, assemblyBAngle, assemblyBRPM, assemblyBCurrent, "ASSEMBLY B", assemblyBRedline, assemblyBCoilExcited);
  } else {
    drawCentralGenerator();
  }

  ctx.save();
  ctx.fillStyle = "#263943";
  ctx.fillRect(160, 16, 112, 50);
  ctx.fillRect(688, 16, 112, 50);
  ctx.strokeStyle = "#53676d";
  ctx.strokeRect(160, 16, 112, 50);
  ctx.strokeRect(688, 16, 112, 50);
  ctx.fillStyle = "#ffb13b";
  ctx.shadowBlur = 18;
  ctx.shadowColor = "#ffb13b";
  ctx.beginPath(); ctx.arc(178, 40, 4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(706, 40, 4, 0, TAU); ctx.fill();
  ctx.restore();

  const lamp = ctx.createRadialGradient(480, 78, 2, 480, 78, 210);
  lamp.addColorStop(0, "rgba(57,239,255,.25)");
  lamp.addColorStop(.35, "rgba(57,239,255,.07)");
  lamp.addColorStop(1, "rgba(57,239,255,0)");
  ctx.fillStyle = lamp;
  ctx.fillRect(270, 0, 420, 290);
  ctx.fillStyle = "rgba(57,239,255,.65)";
  ctx.shadowBlur = 22;
  ctx.shadowColor = "#39efff";
  ctx.fillRect(404, 76, 152, 3);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,177,59,.75)";
  ctx.fillRect(112, 78, 48, 3);
  ctx.fillRect(800, 78, 48, 3);
}

function drawLevel2Water() {
  ctx.save();
  ctx.fillStyle = "#04131d";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const channelGradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  channelGradient.addColorStop(0, "#092b38");
  channelGradient.addColorStop(.5, "#0a687e");
  channelGradient.addColorStop(1, "#04131d");
  ctx.fillStyle = channelGradient;
  ctx.fillRect(0, 88, 225, 75);
  ctx.fillRect(735, 88, 225, 75);
  ctx.fillRect(0, 377, 225, 75);
  ctx.fillRect(735, 377, 225, 75);
  ctx.fillRect(290, 0, 44, HEIGHT);
  ctx.fillRect(626, 0, 44, HEIGHT);
  ctx.strokeStyle = "rgba(95,232,255,.48)";
  ctx.lineWidth = 1.5;
  for (let channel = 0; channel < 4; channel++) {
    const y = channel < 2 ? 108 + channel * 28 : 397 + (channel - 2) * 28;
    const xStart = channel % 2 === 0 ? 0 : 735;
    ctx.beginPath();
    for (let x = xStart; x <= xStart + 225; x += 10) {
      const wave = Math.sin(x * .05 + elapsed * 2.6 + channel) * 3;
      x === xStart ? ctx.moveTo(x, y + wave) : ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  for (let x = 300; x < 332; x += 10) {
    ctx.beginPath();
    for (let y = 0; y < HEIGHT; y += 12) {
      const wave = Math.sin(y * .04 + elapsed * 2.2) * 2;
      y === 0 ? ctx.moveTo(x + wave, y) : ctx.lineTo(x + wave, y);
    }
    ctx.stroke();
  }
  for (let x = 636; x < 668; x += 10) {
    ctx.beginPath();
    for (let y = 0; y < HEIGHT; y += 12) {
      const wave = Math.sin(y * .04 + elapsed * 2.2 + 2) * 2;
      y === 0 ? ctx.moveTo(x + wave, y) : ctx.lineTo(x + wave, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  drawLevel2WaterSparkles();
}

function drawLevel2WaterSparkles() {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "rgba(128,244,255,.5)";
  for (let i = 0; i < 18; i++) {
    const x = i % 2 === 0 ? (i * 61 + elapsed * 30) % 225 : 735 + (i * 53 + elapsed * 26) % 225;
    const y = 88 + (i * 37) % 355;
    ctx.globalAlpha = .25 + Math.sin(elapsed * 2.7 + i) * .18;
    ctx.fillRect(x, y, 2, 1);
  }
  ctx.restore();
}

function drawLevel2Platform() {
  ctx.save();
  ctx.fillStyle = "#101c22";
  ctx.fillRect(225, 88, 510, 364);
  ctx.fillStyle = "#1a2930";
  ctx.fillRect(235, 98, 490, 344);
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 3;
  ctx.strokeRect(235, 98, 490, 344);
  ctx.strokeStyle = "rgba(126,160,166,.2)";
  ctx.lineWidth = 1;
  for (let x = 245; x < 725; x += 24) {
    ctx.beginPath(); ctx.moveTo(x, 104); ctx.lineTo(x, 436); ctx.stroke();
  }
  for (let y = 110; y < 438; y += 24) {
    ctx.beginPath(); ctx.moveTo(240, y); ctx.lineTo(720, y); ctx.stroke();
  }
  ctx.fillStyle = "#6c858a";
  for (let x = 242; x < 726; x += 48) {
    ctx.fillRect(x, 104, 4, 4);
    ctx.fillRect(x, 432, 4, 4);
  }
  ctx.restore();
}

function drawLevel2Environment() {
  ctx.fillStyle = "#02070a";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawLevel2Water();
  drawLevel2Platform();
  ctx.fillStyle = "#0b171d";
  ctx.fillRect(0, 0, WIDTH, 82);
  ctx.fillRect(0, 0, 225, HEIGHT);
  ctx.fillRect(735, 0, 225, HEIGHT);
  ctx.fillRect(0, 452, WIDTH, 88);
  ctx.fillStyle = "#14262d";
  ctx.fillRect(0, 82, WIDTH, 8);
  ctx.fillRect(225, 0, 8, HEIGHT);
  ctx.fillRect(727, 0, 8, HEIGHT);
  ctx.fillRect(0, 452, WIDTH, 8);

  drawPipe(20, 125, 225, 125, 18);
  drawPipe(735, 125, 940, 125, 18);
  drawPipe(20, 415, 225, 415, 18);
  drawPipe(735, 415, 940, 415, 18);
  drawPipe(312, 65, 312, 125, 14);
  drawPipe(648, 65, 648, 125, 14);
  drawPipe(312, 415, 312, 485, 14);
  drawPipe(648, 415, 648, 485, 14);
  drawPipe(380, 495, 580, 495, 16, "#34484f");

  ctx.fillStyle = "#263943";
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 3;
  for (const [x, y, w, h] of [[270, 100, 42, 170], [270, 340, 42, 110], [648, 100, 42, 170], [648, 340, 42, 110]]) {
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "#6c858a";
    ctx.fillRect(x + 7, y + 8, 5, 5);
    ctx.fillRect(x + w - 12, y + h - 13, 5, 5);
    ctx.fillStyle = "#263943";
  }
  ctx.fillStyle = "#16262d";
  ctx.fillRect(270, 270, 378, 70);
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 3;
  ctx.strokeRect(270, 270, 378, 70);
  ctx.fillStyle = "rgba(57,239,255,.08)";
  ctx.fillRect(276, 276, 366, 58);
  ctx.strokeStyle = "rgba(57,239,255,.42)";
  ctx.lineWidth = 2;
  for (let x = 292; x < 640; x += 58) {
    ctx.beginPath();
    ctx.moveTo(x, 291); ctx.lineTo(x + 14, 305); ctx.lineTo(x, 319);
    ctx.stroke();
  }
  ctx.fillStyle = "#39efff";
  ctx.shadowBlur = 12;
  ctx.shadowColor = "#39efff";
  for (let x = 285; x < 645; x += 60) {
    ctx.beginPath(); ctx.arc(x, 275, 2.5, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(x, 335, 2.5, 0, TAU); ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#78969d";
  ctx.font = "600 8px 'Share Tech Mono', monospace";
  ctx.textAlign = "center";
  ctx.fillText("SPLIT-LANE PASSAGE", 459, 309);

  drawTurbine(180, 250, .68, elapsed * .72);
  drawTurbine(780, 250, .68, -elapsed * .72);
  drawTurbine(48, 44, .62, elapsed * .55);
  drawTurbine(912, 44, .62, -elapsed * .55);
  drawTurbine(48, 468, .72, elapsed * .38);
  drawTurbine(912, 468, .72, -elapsed * .38);
  drawCentralGenerator();

  const lamp = ctx.createRadialGradient(480, 85, 2, 480, 85, 230);
  lamp.addColorStop(0, "rgba(57,239,255,.28)");
  lamp.addColorStop(.35, "rgba(57,239,255,.08)");
  lamp.addColorStop(1, "rgba(57,239,255,0)");
  ctx.fillStyle = lamp;
  ctx.fillRect(250, 0, 460, 320);
  ctx.fillStyle = "rgba(57,239,255,.75)";
  ctx.shadowBlur = 22;
  ctx.shadowColor = "#39efff";
  ctx.fillRect(380, 82, 200, 3);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255,177,59,.85)";
  ctx.fillRect(230, 82, 45, 3);
  ctx.fillRect(685, 82, 45, 3);
  ctx.fillRect(230, 442, 45, 3);
  ctx.fillRect(685, 442, 45, 3);
}

function drawHud() {
  ctx.save();
  const primaryRPM = currentLevel === 2 ? assemblyARPM : flywheelRPM;
  const secondaryRPM = currentLevel === 2 ? assemblyBRPM : secondaryFlywheelRPM;
  const primaryRedline = currentLevel === 2 ? assemblyARedline : redlineRPM;
  const secondaryRedline = currentLevel === 2 ? assemblyBRedline : redlineRPM;
  const primaryColor = primaryRPM >= primaryRedline ? "#ff3b55" : primaryRPM >= primaryRedline * .67 ? "#ffc857" : "#39ff88";
  const secondaryColor = secondaryRPM >= secondaryRedline ? "#ff3b55" : secondaryRPM >= secondaryRedline * .67 ? "#ffc857" : "#39ff88";
  const shadowState = shadowWarningLevel === 3 ? "CONTACT" : shadowWarningLevel === 2 ? "DANGER" :
    shadowWarningLevel === 1 ? "APPROACHING" : "CLEAR";
  const shadowColor = shadowWarningLevel === 3 ? "#ff3b55" : shadowWarningLevel === 2 ? "#ff7b45" :
    shadowWarningLevel === 1 ? "#ffc857" : "#39ff88";

  function panel(x, y, w, h) {
    ctx.fillStyle = "rgba(7,16,22,.94)";
    ctx.strokeStyle = "rgba(83,103,109,.9)";
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
  }
  function label(text, x, y, color = "#78969d") {
    ctx.fillStyle = color;
    ctx.font = "600 8px 'Share Tech Mono', monospace";
    ctx.fillText(text, x, y);
  }
  function miniGauge(x, y, rpm, redline, color, labelText) {
    const start = 135 * Math.PI / 180;
    const sweep = 270 * Math.PI / 180;
    const value = clamp(rpm, 0, 4000);
    ctx.strokeStyle = "#263943";
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y, 34, start, start + sweep); ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y, 34, start, start + value / 4000 * sweep); ctx.stroke();
    ctx.fillStyle = "#d9fbff";
    ctx.textAlign = "center";
    ctx.font = "700 13px 'Share Tech Mono', monospace";
    ctx.fillText(Math.round(rpm).toString().padStart(4, "0"), x, y + 4);
    ctx.fillStyle = color;
    ctx.font = "700 8px 'Share Tech Mono', monospace";
    ctx.fillText(labelText, x, y + 17);
    ctx.fillStyle = "#78969d";
    ctx.font = "600 7px 'Share Tech Mono', monospace";
    ctx.fillText(`REDLINE ${redline}`, x, y + 29);
  }

  panel(18, 18, 230, 70);
  label("G1394 / DYNAMO CORE", 30, 34, "#39efff");
  label("SCORE", 30, 52);
  ctx.fillStyle = "#d9fbff";
  ctx.font = "700 15px 'Share Tech Mono', monospace";
  ctx.fillText(score.toString().padStart(6, "0"), 30, 70);
  label("TIME", 155, 52);
  ctx.fillStyle = timeLeft < 10 ? "#ff3b55" : "#d9fbff";
  ctx.font = "700 15px 'Share Tech Mono', monospace";
  ctx.fillText(timeLeft.toFixed(1), 155, 70);

  panel(712, 18, 230, 70);
  label(`LEVEL ${currentLevel} / SELECTED ASSEMBLY ${selectedAssembly}`, 724, 34, "#39efff");
  label("PLAYER X/Y", 724, 52);
  ctx.fillStyle = "#d9fbff";
  ctx.font = "600 10px 'Share Tech Mono', monospace";
  ctx.fillText(`${Math.round(player.x)} / ${Math.round(player.y)}`, 724, 69);
  label("LANE", 850, 52);
  ctx.fillStyle = currentLane === "PASSAGE" ? "#39efff" : currentLane === "LANE A" ? "#ffc857" : "#8b5cff";
  ctx.fillText(currentLane, 850, 69);

  panel(18, 95, 125, 112);
  label("ASSEMBLY A RPM", 30, 110, "#39efff");
  miniGauge(80, 153, primaryRPM, primaryRedline, primaryColor, "A");
  panel(817, 95, 125, 112);
  label("ASSEMBLY B RPM", 829, 110, "#39efff");
  miniGauge(879, 153, secondaryRPM, secondaryRedline, secondaryColor, "B");

  panel(18, 455, 250, 70);
  label("PLAYER POSITION", 30, 470, "#39efff");
  ctx.fillStyle = "#d9fbff";
  ctx.font = "700 11px 'Share Tech Mono', monospace";
  ctx.fillText(`X ${Math.round(player.x)}  Y ${Math.round(player.y)}`, 30, 489);
  label(`LANE ${currentLane}`, 30, 509, currentLane === "PASSAGE" ? "#39efff" : "#78969d");
  label(`SHADOW ${shadowState}`, 145, 470, shadowColor);
  ctx.fillStyle = shadowColor;
  ctx.font = "700 11px 'Share Tech Mono', monospace";
  ctx.fillText(shadowEnemy.active ? `${Math.round(shadowDistance)} PX` : "-- PX", 145, 489);
  label("3 SEC DELAY", 145, 509, "#78969d");

  panel(692, 455, 250, 70);
  label("MISSION PROGRESS", 704, 470, "#39efff");
  const progress = clamp(missionSafeTime / missionDuration, 0, 1);
  ctx.fillStyle = "#1b2529";
  ctx.fillRect(704, 480, 226, 9);
  ctx.fillStyle = missionFailed ? "#ff3b55" : missionComplete ? "#39ff88" : shadowWarningLevel >= 2 ? "#ff7b45" : "#39efff";
  ctx.fillRect(704, 480, 226 * progress, 9);
  ctx.fillStyle = "#d9fbff";
  ctx.font = "700 11px 'Share Tech Mono', monospace";
  ctx.fillText(`${Math.round(progress * 100)}%`, 704, 507);
  label(`SAFE ${missionSafeTime.toFixed(1)} / ${missionDuration} SEC`, 790, 507, "#78969d");
  label(`SEL ${selectedAssembly}  A FIELD ${assemblyACoilExcited ? "ON" : "OFF"}  B FIELD ${assemblyBCoilExcited ? "ON" : "OFF"}`, 704, 518, "#78969d");
  ctx.restore();
}

function drawShadowWarning() {
  if (shadowWarningLevel <= 0 || !shadowEnemy.active) return;
  const urgent = shadowWarningLevel === 3;
  const warningText = urgent ? "SHADOW CONTACT" :
    shadowWarningLevel === 2 ? "SHADOW DANGER" : "SHADOW APPROACHING";
  const warningColor = urgent ? "#ff3b55" : shadowWarningLevel === 2 ? "#ff7b45" : "#ffc857";
  const flashVisible = !urgent || Math.floor(elapsed * 8) % 2 === 0;
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "700 13px 'Share Tech Mono', monospace";
  ctx.fillStyle = warningColor;
  ctx.shadowBlur = 18 + shadowWarningPulse * 14;
  ctx.shadowColor = warningColor;
  ctx.globalAlpha = .65 + shadowWarningPulse * .35;
  if (flashVisible) ctx.fillText(warningText, WIDTH / 2, 105);
  ctx.font = "600 9px 'Share Tech Mono', monospace";
  ctx.fillStyle = "#d9fbff";
  ctx.fillText(`DISTANCE ${Math.round(shadowDistance)} PX`, WIDTH / 2, 121);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
  ctx.strokeStyle = warningColor;
  ctx.lineWidth = urgent ? 3 : 2;
  ctx.globalAlpha = .35 + shadowWarningPulse * .45;
  ctx.strokeRect(22, 82, WIDTH - 44, HEIGHT - 104);
  ctx.restore();
}

function drawMissionProgress() {
  const progress = clamp(missionSafeTime / missionDuration, 0, 1);
  const primaryDanger = currentLevel === 2 ? assemblyARPM >= assemblyARedline : flywheelRPM >= redlineRPM;
  const secondaryDanger = currentLevel === 2 ? assemblyBRPM >= assemblyBRedline : secondaryFlywheelRPM >= redlineRPM;
  const shadowDanger = currentLevel === 2 && shadowWarningLevel >= 2;
  const status = missionFailed ? "MISSION FAILED" : missionComplete ? "MISSION COMPLETE" :
    primaryDanger || secondaryDanger ? "REDLINE VIOLATION" :
      shadowDanger ? "SHADOW DANGER / TIMER PAUSED" :
        currentLevel === 2 ? "MANAGE A/B + SHADOW" : `STAY BELOW ${redlineRPM} RPM`;
  const statusColor = missionFailed || primaryDanger || secondaryDanger ? "#ff3b55" :
    shadowDanger ? "#ff7b45" : missionComplete ? "#39ff88" : "#ffc857";
  ctx.save();
  ctx.fillStyle = "#071016";
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 2;
  ctx.fillRect(115, 86, 250, 50);
  ctx.strokeRect(115, 86, 250, 50);
  ctx.fillStyle = "#78969d";
  ctx.font = "600 9px 'Share Tech Mono', monospace";
  ctx.fillText(`LEVEL ${currentLevel} / REDLINE CONTROL`, 127, 102);
  ctx.fillStyle = statusColor;
  ctx.font = "700 9px 'Share Tech Mono', monospace";
  ctx.fillText(status, 127, 117);
  ctx.fillStyle = "#1b2529";
  ctx.fillRect(127, 122, 226, 7);
  ctx.fillStyle = missionFailed ? "#ff3b55" : missionComplete ? "#39ff88" :
    shadowDanger ? "#ff7b45" : "#39efff";
  ctx.fillRect(127, 122, 226 * progress, 7);
  ctx.fillStyle = "#d9fbff";
  ctx.textAlign = "right";
  ctx.fillText(`${Math.round(progress * 100)}%`, 353, 117);
  ctx.restore();
}

function drawLaneIndicator() {
  if (currentLevel !== 2) return;
  const passageActive = currentLane === "PASSAGE";
  ctx.save();
  ctx.fillStyle = "#071016";
  ctx.strokeStyle = passageActive ? "#39efff" : "#53676d";
  ctx.lineWidth = 2;
  ctx.fillRect(115, 145, 250, 42);
  ctx.strokeRect(115, 145, 250, 42);
  ctx.fillStyle = "#78969d";
  ctx.font = "600 9px 'Share Tech Mono', monospace";
  ctx.fillText("SPLIT-LANE NAVIGATION", 127, 160);
  ctx.fillStyle = passageActive ? "#39efff" : currentLane === "LANE A" ? "#ffc857" : "#8b5cff";
  ctx.font = "700 10px 'Share Tech Mono', monospace";
  ctx.fillText(passageActive ? "PASSAGE / CROSSING" : `${currentLane} ACTIVE`, 127, 178);
  ctx.fillStyle = "#78969d";
  ctx.textAlign = "right";
  ctx.fillText(passageActive ? "OPEN" : "CONNECTED", 353, 178);
  ctx.restore();
}

function drawControlPanel() {
  controlHitboxes.length = 0;
  const x = 320;
  const y = 300;
  const w = 320;
  const h = 82;
  ctx.save();
  ctx.fillStyle = "#09141a";
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 2;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = "#78969d";
  ctx.font = "600 10px 'Share Tech Mono', monospace";
  ctx.fillText("G1394 ELECTROMAGNETIC CONTROL", x + 12, y + 16);
  const buttons = [
    { label: "CLUTCH", key: "E", active: clutchEngaged, action: toggleClutch },
    { label: "FIELD", key: "R", active: currentLevel === 2 ? assemblyACoilExcited : coilExcited, action: toggleCoil },
    { label: "BRAKE", key: "B", active: brakeEngaged, action: toggleBrake },
    { label: "RELEASE", key: "X", active: emergencyReleaseTimer > 0, action: emergencyRelease }
  ];
  buttons.forEach((button, i) => {
    const bx = x + 12 + i * 76;
    const by = y + 28;
    const bw = 68;
    const bh = 42;
    controlHitboxes.push({ x: bx, y: by, w: bw, h: bh, action: button.action });
    ctx.fillStyle = button.active ? "#12363b" : "#111b20";
    ctx.strokeStyle = button.active ? "#39efff" : "#53676d";
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.fillStyle = button.active ? "#39efff" : "#78969d";
    ctx.font = "700 9px 'Share Tech Mono', monospace";
    ctx.fillText(button.label, bx + 7, by + 15);
    ctx.fillStyle = "#ffc857";
    ctx.fillText(`[${button.key}]`, bx + 7, by + 31);
  });
  ctx.restore();
}

function drawFlywheelControlStatus() {
  const accelerating = keys.has("KeyQ");
  const decelerating = keys.has("KeyZ");
  const selectedManualMode = currentLevel === 2 ?
    (selectedAssembly === 1 ? manualFlywheelMode : assemblyBManualMode) : manualFlywheelMode;
  const status = accelerating ? `ASSEMBLY ${selectedAssembly} ACCELERATING` :
    decelerating ? `ASSEMBLY ${selectedAssembly} DECELERATING` :
    keys.has("KeyC") ? `ASSEMBLY ${selectedAssembly} NEUTRAL` :
      selectedManualMode ? "MANUAL HOLD" : "AUTO CLUTCH";
  const color = accelerating ? "#39ff88" : decelerating ? "#ffc857" : "#78969d";
  ctx.save();
  ctx.fillStyle = "#071016";
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 2;
  ctx.fillRect(640, 300, 170, 132);
  ctx.strokeRect(640, 300, 170, 132);
  ctx.fillStyle = "#78969d";
  ctx.font = "600 9px 'Share Tech Mono', monospace";
  ctx.fillText("FLYWHEEL DRIVE", 652, 316);
  ctx.fillStyle = color;
  ctx.font = "700 10px 'Share Tech Mono', monospace";
  ctx.fillText(status, 652, 334);
  ctx.fillStyle = "#78969d";
  ctx.font = "600 9px 'Share Tech Mono', monospace";
  ctx.fillText("[Q] ACCEL  [Z] DECEL", 652, 354);
  ctx.fillText("[C] NEUTRAL", 652, 369);
  ctx.fillStyle = "#39efff";
  ctx.fillText(`COUPLED: ${Math.round(secondaryFlywheelRPM)} RPM`, 652, 382);
  if (currentLevel === 2) {
    ctx.fillStyle = "#39efff";
    ctx.fillText(`SELECTED: ASSEMBLY ${selectedAssembly}`, 652, 382);
    ctx.fillStyle = "#39efff";
    ctx.fillText("[1] A  [2] B  [Q/Z/C]", 652, 396);
    ctx.fillStyle = "#ffc857";
    ctx.fillText(`A FIELD [R]  B FIELD [T]`, 652, 408);
  }
  ctx.fillStyle = torqueSpikeTimer > 0 ? "#ff3b55" : torqueWarningTimer > 0 ? "#ffc857" : "#39ff88";
  const activeTargetLabel = currentLevel === 2 ?
    (activeTorqueSpikeTarget === 1 ? "A" : "B") :
    (activeTorqueSpikeTarget === 1 ? "PRIMARY" : "SECONDARY");
  ctx.fillText(torqueSpikeTimer > 0 ? `${activeTargetLabel} BACKSPIN SPIKE` :
    torqueWarningTimer > 0 ? "TORQUE RECOVERY" : "TORQUE STABLE", 652, 420);
  ctx.restore();
}

function drawAssemblyGauge(cx, cy, rpm, redline, label) {
  const maxRPM = 4000;
  const startAngle = 135 * Math.PI / 180;
  const sweepAngle = 270 * Math.PI / 180;
  const warningRPM = redline * .67;
  const value = clamp(rpm, 0, maxRPM);
  ctx.save();
  ctx.fillStyle = "#071016";
  const selected = currentLevel === 2 &&
    ((cx < 500 && selectedAssembly === 1) || (cx > 500 && selectedAssembly === 2));
  ctx.strokeStyle = selected ? "#39efff" : "#53676d";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 62, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#39ff88";
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, 52, startAngle, startAngle + warningRPM / maxRPM * sweepAngle); ctx.stroke();
  ctx.strokeStyle = "#ffc857";
  ctx.beginPath(); ctx.arc(cx, cy, 52, startAngle + warningRPM / maxRPM * sweepAngle, startAngle + redline / maxRPM * sweepAngle); ctx.stroke();
  ctx.strokeStyle = "#ff3b55";
  ctx.beginPath(); ctx.arc(cx, cy, 52, startAngle + redline / maxRPM * sweepAngle, startAngle + sweepAngle); ctx.stroke();
  const needleAngle = startAngle + value / maxRPM * sweepAngle;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(needleAngle);
  ctx.fillStyle = "#ff3b55";
  ctx.beginPath(); ctx.moveTo(-4, -2); ctx.lineTo(43, 0); ctx.lineTo(-4, 2); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#d9fbff";
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#78969d";
  ctx.font = "600 8px 'Share Tech Mono', monospace";
  ctx.fillText(label, cx, cy + 22);
  ctx.fillStyle = "#d9fbff";
  ctx.font = "700 12px 'Share Tech Mono', monospace";
  ctx.fillText(`${Math.round(rpm)} RPM`, cx, cy + 36);
  ctx.fillStyle = rpm >= redline ? "#ff3b55" : rpm >= warningRPM ? "#ffc857" : "#39ff88";
  ctx.font = "700 8px 'Share Tech Mono', monospace";
  ctx.fillText(`REDLINE ${redline}`, cx, cy + 48);
  ctx.restore();
}

function drawTachometer() {
  const cx = 770;
  const cy = 338;
  const radius = 75;
  const startAngle = 135 * Math.PI / 180;
  const sweepAngle = 270 * Math.PI / 180;
  const maxRPM = 4000;
  const rpm = clamp(flywheelRPM, 0, maxRPM);
  const warningRPM = redlineRPM * .67;
  const status = flywheelRPM < 0 ? "BACKSPIN" : rpm >= redlineRPM ? "DANGER" :
    rpm >= warningRPM ? "WARNING" : "SAFE";
  const statusColor = status === "BACKSPIN" || status === "DANGER" ? "#ff3b55" :
    status === "WARNING" ? "#ffc857" : "#39ff88";

  ctx.save();
  ctx.fillStyle = "#071016";
  ctx.strokeStyle = "#53676d";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, radius + 12, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#0d1c23";
  ctx.beginPath(); ctx.arc(cx, cy, radius + 5, 0, TAU); ctx.fill();

  function zoneArc(fromRPM, toRPM, color) {
    const from = startAngle + fromRPM / maxRPM * sweepAngle;
    const to = startAngle + toRPM / maxRPM * sweepAngle;
    ctx.strokeStyle = color;
    ctx.lineWidth = 9;
    ctx.beginPath(); ctx.arc(cx, cy, radius - 8, from, to); ctx.stroke();
  }

  zoneArc(0, warningRPM, "#39ff88");
  zoneArc(warningRPM, redlineRPM, "#ffc857");
  zoneArc(redlineRPM, 4000, "#ff3b55");

  ctx.fillStyle = "#78969d";
  ctx.font = "600 8px 'Share Tech Mono', monospace";
  ctx.textAlign = "center";
  for (let i = 0; i <= 4; i++) {
    const angle = startAngle + i / 4 * sweepAngle;
    const tickX = cx + Math.cos(angle) * (radius - 23);
    const tickY = cy + Math.sin(angle) * (radius - 23);
    ctx.fillText(String(i), tickX, tickY + 3);
    ctx.strokeStyle = "#78969d";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * (radius - 14), cy + Math.sin(angle) * (radius - 14));
    ctx.lineTo(cx + Math.cos(angle) * (radius - 4), cy + Math.sin(angle) * (radius - 4));
    ctx.stroke();
  }

  const needleAngle = startAngle + rpm / maxRPM * sweepAngle;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(needleAngle);
  ctx.fillStyle = "#ff3b55";
  ctx.shadowBlur = 10;
  ctx.shadowColor = "#ff3b55";
  ctx.beginPath();
  ctx.moveTo(-5, -3); ctx.lineTo(radius - 28, 0); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#d9fbff";
  ctx.beginPath(); ctx.arc(cx, cy, 7, 0, TAU); ctx.fill();
  ctx.fillStyle = "#071016";
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, TAU); ctx.fill();

  ctx.textAlign = "center";
  ctx.fillStyle = "#78969d";
  ctx.font = "600 8px 'Share Tech Mono', monospace";
  ctx.fillText("FLYWHEEL RPM x1000", cx, cy + 27);
  ctx.fillStyle = "#d9fbff";
  ctx.font = "700 16px 'Share Tech Mono', monospace";
  const rpmText = flywheelRPM < 0 ?
    `-${Math.abs(Math.round(flywheelRPM)).toString().padStart(3, "0")}` :
    Math.round(flywheelRPM).toString().padStart(4, "0");
  ctx.fillText(rpmText, cx, cy + 45);
  ctx.fillStyle = statusColor;
  ctx.font = "700 9px 'Share Tech Mono', monospace";
  ctx.fillText(status, cx, cy + 58);
  ctx.beginPath();
  ctx.arc(cx + 37, cy + 55, 4, 0, TAU);
  ctx.fill();
  if (status === "DANGER" && Math.floor(elapsed * 4) % 2 === 0) {
    ctx.shadowBlur = 18;
    ctx.shadowColor = "#ff3b55";
    ctx.fillStyle = "#ff3b55";
    ctx.fillText("OVERSPEED", cx, cy - 43);
  }
  if (status === "BACKSPIN" && Math.floor(elapsed * 6) % 2 === 0) {
    ctx.shadowBlur = 18;
    ctx.shadowColor = "#ff3b55";
    ctx.fillStyle = "#ff3b55";
    ctx.fillText("BACKSPIN", cx, cy - 43);
  }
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
  ctx.rotate(Math.sin(player.walkPhase) * Math.min(.08, Math.hypot(player.vx, player.vy) / 3500));
  if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2) ctx.globalAlpha = .35;
  const moving = Math.hypot(player.vx, player.vy) > 12;
  const stride = moving ? Math.sin(player.walkPhase) * 7 : 0;
  const bob = moving ? Math.abs(Math.sin(player.walkPhase)) * 1.5 : 0;
  ctx.translate(0, -bob);
  ctx.shadowBlur = 18;
  ctx.shadowColor = "#39efff";

  ctx.strokeStyle = "#1b4149";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-5, 8); ctx.lineTo(-9 + stride, 20);
  ctx.moveTo(5, 8); ctx.lineTo(9 - stride, 20);
  ctx.stroke();
  ctx.strokeStyle = "#39efff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9 + stride, 20); ctx.lineTo(-14 + stride, 22);
  ctx.moveTo(9 - stride, 20); ctx.lineTo(14 - stride, 22);
  ctx.stroke();

  ctx.fillStyle = "#18343c";
  ctx.strokeStyle = "#39efff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-9, -8, 18, 19, 4);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#39efff";
  ctx.fillRect(-5, -2, 10, 3);

  ctx.strokeStyle = "#39efff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-7, -4); ctx.lineTo(-15 - stride * .35, 5);
  ctx.moveTo(7, -4); ctx.lineTo(15 + stride * .35, 5);
  ctx.stroke();

  ctx.fillStyle = "#07121d";
  ctx.strokeStyle = "#8bf8ff";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(7, -12, 8, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#39efff";
  ctx.fillRect(10, -15, 5, 3);
  ctx.fillRect(10, -10, 5, 3);

  ctx.strokeStyle = "rgba(57,239,255,.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 25 + Math.sin(elapsed * 8) * 2, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawShadowEnemy() {
  if (!shadowEnemy.active) return;
  ctx.save();
  ctx.translate(shadowEnemy.x, shadowEnemy.y);
  const pulse = 1 + Math.sin(shadowEnemy.phase) * .08;
  const breath = 1 + Math.sin(shadowEnemy.phase * .55) * .045;
  ctx.scale(breath, breath);
  const trailLength = Math.min(10, playerHistory.length);
  for (let i = trailLength - 1; i >= 0; i--) {
    const history = playerHistory[Math.max(0, playerHistory.length - 1 - i * 3)];
    if (!history) continue;
    const alpha = (trailLength - i) / trailLength * .055;
    ctx.fillStyle = `rgba(78,52,130,${alpha})`;
    ctx.beginPath();
    ctx.arc(history.x - shadowEnemy.x, history.y - shadowEnemy.y, 14 + i * 2, 0, TAU);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "rgba(68,38,105,.30)";
  ctx.beginPath();
  ctx.moveTo(-18 * pulse, 18);
  ctx.bezierCurveTo(-28, -8, -15, -27, 0, -25 * pulse);
  ctx.bezierCurveTo(18, -25, 25, -5, 17 * pulse, 19);
  ctx.bezierCurveTo(8, 28, -8, 28, -18 * pulse, 18);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "rgba(8,5,16,.92)";
  ctx.beginPath();
  ctx.moveTo(-15 * pulse, 16);
  ctx.bezierCurveTo(-22, -4, -13, -21, 0, -20 * pulse);
  ctx.bezierCurveTo(15, -20, 21, -3, 14 * pulse, 17);
  ctx.bezierCurveTo(7, 23, -7, 23, -15 * pulse, 16);
  ctx.fill();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = "rgba(139,92,255,.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 31 + Math.sin(shadowEnemy.phase) * 4, 0, TAU);
  ctx.stroke();
  ctx.globalCompositeOperation = "source-over";
  ctx.shadowBlur = 15;
  ctx.shadowColor = "#8b5cff";
  ctx.fillStyle = "#b99cff";
  ctx.beginPath(); ctx.ellipse(-7, -8, 4.5, 2.5, -.15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7, -8, 4.5, 2.5, .15, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.arc(-7, -8, 1.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(7, -8, 1.2, 0, TAU); ctx.fill();
  ctx.strokeStyle = "rgba(139,92,255,.38)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -2, 25 + Math.sin(shadowEnemy.phase * .7) * 4, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function draw() {
  ctx.save();
  if (screenShake > 0) ctx.translate(random(-screenShake, screenShake), random(-screenShake, screenShake));
  drawEnvironment();
  for (const node of nodes) drawNode(node);
  for (const hazard of hazards) drawHazard(hazard);
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.shadowBlur = 8;
    ctx.shadowColor = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  drawShadowEnemy();
  drawPlayer();
  drawHud();
  drawShadowWarning();
  drawLaneIndicator();
  drawControlPanel();
  if (currentLevel === 2) {
    drawAssemblyGauge(350, 430, assemblyARPM, assemblyARedline, "ASSEMBLY A");
    drawAssemblyGauge(610, 430, assemblyBRPM, assemblyBRedline, "ASSEMBLY B");
  } else {
    drawTachometer();
  }
  drawFlywheelControlStatus();
  ctx.restore();
  if (flash > 0) {
    ctx.fillStyle = `rgba(57,239,255,${flash * .35})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
  if (sceneFade < 1) {
    ctx.fillStyle = `rgba(3,7,12,${1 - sceneFade})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
}

function loop(timestamp) {
  const dt = Math.min(.033, (timestamp - lastTime) / 1000 || 0);
  lastTime = timestamp;
  update(dt);
  updateAudio();
  draw();
  requestAnimationFrame(loop);
}

function onKeyDown(event) {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  ensureAudio();
  if (!event.repeat && (event.code === "Escape" || event.code === "KeyP")) {
    if (event.code === "Escape" && !settingsOverlay.classList.contains("hidden")) closeSettings();
    else if (gameState === "playing" || gameState === "paused") togglePause();
  }
  if (event.code === "Space" && !event.repeat) pulse();
  if (!event.repeat && event.code === "KeyE") toggleClutch();
  if (!event.repeat && event.code === "KeyR") toggleCoil();
  if (!event.repeat && event.code === "KeyT" && currentLevel === 2) toggleCoilB();
  if (!event.repeat && event.code === "Digit1" && currentLevel === 2) selectedAssembly = 1;
  if (!event.repeat && event.code === "Digit2" && currentLevel === 2) selectedAssembly = 2;
  if (!event.repeat && event.code === "KeyM") toggleMute();
  if (!event.repeat && event.code === "KeyH") toggleHint();
  if (!event.repeat && event.code === "KeyB") toggleBrake();
  if (!event.repeat && event.code === "KeyX") emergencyRelease();
}
function onKeyUp(event) { keys.delete(event.code); }

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", onKeyUp);
window.addEventListener("blur", () => keys.clear());
startButton.addEventListener("click", () => {
  ensureAudio();
  if (pendingStartAction) {
    const action = pendingStartAction;
    pendingStartAction = null;
    action();
  } else {
    resetGame();
  }
});
playButton.addEventListener("click", () => {
  ensureAudio();
  menuOverlay.classList.add("hidden");
  resetGame();
});
levelSelectButton.addEventListener("click", showLevelSelect);
levelBackButton.addEventListener("click", () => {
  mainMenuPanel.hidden = false;
  levelSelectPanel.hidden = true;
});
level1Button.addEventListener("click", () => {
  menuOverlay.classList.add("hidden");
  startLevel(1);
});
level2Button.addEventListener("click", () => {
  if (unlockedLevel < 2) return;
  menuOverlay.classList.add("hidden");
  startLevel(2);
});
menuSettingsButton.addEventListener("click", () => openSettings("menu"));
resumeButton.addEventListener("click", togglePause);
pauseRestartButton.addEventListener("click", () => {
  pauseOverlay.classList.add("hidden");
  resetGame();
});
pauseSettingsButton.addEventListener("click", () => openSettings("pause"));
pauseMenuButton.addEventListener("click", showMainMenu);
settingsBackButton.addEventListener("click", closeSettings);
settingsVolumeRange.addEventListener("input", () => {
  ensureAudio();
  setAudioVolume(Number(settingsVolumeRange.value) / 100);
});
settingsMuteButton.addEventListener("click", () => {
  ensureAudio();
  toggleMute();
});
easyModeCheckbox.addEventListener("change", () => {
  easyMode = easyModeCheckbox.checked;
  try { localStorage.setItem("g1394-easy-mode", easyMode ? "1" : "0"); } catch (error) {
    console.warn("Easy mode setting could not be saved.", error);
  }
});
hintEnabledCheckbox.addEventListener("change", () => {
  hintEnabled = hintEnabledCheckbox.checked;
  if (!hintEnabled) hintPanel.hidden = true;
  try { localStorage.setItem("g1394-hints", hintEnabled ? "1" : "0"); } catch (error) {
    console.warn("Hint setting could not be saved.", error);
  }
});
hintButton.addEventListener("click", toggleHint);
restartLevelButton.addEventListener("click", () => {
  ensureAudio();
  pendingStartAction = null;
  resetGame();
});
volumeRange.addEventListener("input", () => {
  ensureAudio();
  setAudioVolume(Number(volumeRange.value) / 100);
});
muteButton.addEventListener("click", () => {
  ensureAudio();
  toggleMute();
});
canvas.addEventListener("pointerdown", event => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * WIDTH / rect.width;
  const y = (event.clientY - rect.top) * HEIGHT / rect.height;
  for (const hitbox of controlHitboxes) {
    if (x >= hitbox.x && x <= hitbox.x + hitbox.w && y >= hitbox.y && y <= hitbox.y + hitbox.h) {
      hitbox.action();
      break;
    }
  }
});

for (let i = 0; i < 70; i++) {
  stars.push({ x: random(0, WIDTH), y: random(0, HEIGHT), size: random(.5, 1.7) });
}

try {
  unlockedLevel = Math.max(1, Number(localStorage.getItem("g1394-unlocked-level")) || 1);
} catch (error) {
  console.warn("Saved level unlock could not be read.", error);
}
try {
  const savedCompleted = JSON.parse(localStorage.getItem("g1394-completed-missions") || "[]");
  if (Array.isArray(savedCompleted)) savedCompleted.forEach(level => completedMissions.add(Number(level)));
} catch (error) {
  console.warn("Completed missions could not be read.", error);
}
try {
  const savedVolume = Number(localStorage.getItem("g1394-volume"));
  audioVolume = Number.isFinite(savedVolume) ? clamp(savedVolume, 0, 1) : .35;
  audioMuted = localStorage.getItem("g1394-muted") === "1";
} catch (error) {
  console.warn("Saved sound settings could not be read.", error);
}
try {
  easyMode = localStorage.getItem("g1394-easy-mode") !== "0";
  hintEnabled = localStorage.getItem("g1394-hints") !== "0";
} catch (error) {
  console.warn("Saved gameplay settings could not be read.", error);
}
easyModeCheckbox.checked = easyMode;
hintEnabledCheckbox.checked = hintEnabled;
volumeRange.value = String(Math.round(audioVolume * 100));
muteButton.textContent = audioMuted ? "UNMUTE" : "MUTE";
muteButton.classList.toggle("muted", audioMuted);
resetGame();
gameState = "menu";
startOverlay.classList.add("hidden");
menuOverlay.classList.remove("hidden");
mainMenuPanel.hidden = false;
levelSelectPanel.hidden = true;
updateLevelSelection();
restartLevelButton.hidden = true;
requestAnimationFrame(loop);
