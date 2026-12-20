"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const fighters = [
  { name: "KRATOS", prefix: "kratos", color: "#55b7ff" },
  { name: "SUB-ZERO", prefix: "Sub_Zero", color: "#67e4d8" }
];

const modes = [
  { name: "ARCADE DUEL", detail: "Best of 3 rounds", type: "arcade" },
  { name: "TIME ATTACK", detail: "60 seconds - highest health wins", type: "time" },
  { name: "TRAINING", detail: "Unlimited practice - no knockout", type: "training" },
  { name: "SOLO VS CPU", detail: "Fight an adaptive computer opponent", type: "solo" }
];

const menuItems = [...modes.map((mode) => mode.name), "SETTINGS", "EXIT GAME"];

const keys = new Set();
let state = "menu";
let menuIndex = 0;
let modeIndex = 0;
let p1Selection = 0;
let p2Selection = 1;
let winner = 0;
let paused = false;
let lastTime = performance.now();
let p1Wins = 0;
let p2Wins = 0;
let roundOver = false;
let roundOverTimer = 0;
let roundTime = 60;
let mute = false;
let volume = 70;
let soloMode = false;
let pauseIndex = 0;
let exitReturnState = "menu";
const FIXED_STEP = 1 / 60;
const MAX_FRAME_DELTA = 0.1;
let p1 = null;
let p2 = null;
let hitEffects = [];
let combatNotice = null;
let accumulator = 0;

const imageCache = new Map();
function loadImage(path) {
  if (!imageCache.has(path)) {
    const image = new Image();
    image.src = path;
    imageCache.set(path, image);
  }
  return imageCache.get(path);
}

function fighterSprite(fighter, action, frame = 0) {
  const prefix = fighter.prefix;
  const names = {
    idle: `${prefix}_standing_${frame % 2}`,
    walk: `${prefix}_walk_${frame % 4}`,
    attack: `${prefix}_attack_${frame % 4}`,
    heavy: `${prefix}_attack_${(frame + 1) % 4}`,
    special: `${prefix}_attack_${(frame + 2) % 4}`,
    hit: `${prefix}_get_hit_${frame % 4}`,
    jump: `${prefix}_jump_${frame % 2}`,
    win: `${prefix}_wins`
  };
  return loadImage(`web-assets/sprites/${names[action]}.png`);
}

const menuBg = loadImage("web-assets/backgrounds/menu_background.jpg");
const arenaBg = loadImage("web-assets/backgrounds/mkbattleground.png");

const audio = {
  menu: new Audio("web-assets/audio/Menu_moving_effect.wav"),
  hit: new Audio("web-assets/audio/Kratos_get_hit_sound_effect.wav"),
  kratosAttack: new Audio("web-assets/audio/Kratos_attack_sound_effect.wav"),
  subAttack: new Audio("web-assets/audio/Sub_Zero_attack_sound_effect.wav"),
  jump: new Audio("web-assets/audio/Kratos_jumping_sound_effect.wav"),
  round: new Audio("web-assets/audio/Round_1_sound_effect.wav"),
  win: new Audio("web-assets/audio/Kratos_wins_sound_effect.wav"),
  music: new Audio("web-assets/audio/menu-music.mp3"),
  battleMusic: new Audio("web-assets/audio/battle-music.mp3")
};

audio.music.loop = true;
audio.battleMusic.loop = true;

function applyMusicVolume() {
  const level = mute ? 0 : volume / 100;
  audio.music.volume = level * 0.55;
  audio.battleMusic.volume = level * 0.5;
}

function startMenuMusic() {
  applyMusicVolume();
  audio.battleMusic.pause();
  audio.music.play().catch(() => {});
}

function startBattleMusic() {
  applyMusicVolume();
  audio.music.pause();
  audio.battleMusic.play().catch(() => {});
}

function playSound(name, level = 0.6) {
  if (mute) return;
  const source = audio[name];
  if (!source) return;
  source.pause();
  source.currentTime = 0;
  source.volume = mute ? 0 : level * (volume / 100);
  source.play().catch(() => {});
}

class Fighter {
  constructor(player, fighterIndex) {
    this.player = player;
    this.info = fighters[fighterIndex];
    this.x = player === 1 ? 250 : 930;
    this.y = 480;
    this.health = 100;
    this.energy = 50;
    this.velocityY = 0;
    this.grounded = true;
    this.facing = player === 1 ? 1 : -1;
    this.action = "idle";
    this.attackTime = 0;
    this.hitTime = 0;
    this.cooldown = 0;
    this.frameTime = 0;
    this.attackDuration = 0;
    this.attackHasHit = false;
    this.cpuMove = 0;
    this.cpuNextDecision = 0;
    this.cpuQueuedAttack = "";
    this.cpuQueuedJump = false;
  }

  get bounds() {
    return { x: this.x - 55, y: this.y - 170, w: 110, h: 180 };
  }

  get attackBounds() {
    if (!["attack", "heavy", "special"].includes(this.action) || this.attackHasHit) return null;
    if (this.attackTime > this.attackDuration * 0.78 || this.attackTime < this.attackDuration * 0.18) return null;
    const range = this.action === "special" ? 190 : this.action === "heavy" ? 145 : 110;
    return {
      x: this.facing > 0 ? this.x + 10 : this.x - range,
      y: this.y - 155,
      w: range,
      h: 105
    };
  }

  update(dt) {
    this.frameTime += dt;
    if (soloMode && this.opponent && this.attackTime <= 0)
      this.facing = this.opponent.x >= this.x ? 1 : -1;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hitTime = Math.max(0, this.hitTime - dt);
    this.attackTime = Math.max(0, this.attackTime - dt);
    this.energy = Math.min(100, this.energy + dt * 8);
    if (this.attackTime <= 0) this.action = this.hitTime > 0 ? "hit" : "idle";

    if (!this.grounded) {
      this.velocityY += 1700 * dt;
      this.y += this.velocityY * dt;
      if (this.y >= 480) {
        this.y = 480;
        this.velocityY = 0;
        this.grounded = true;
      }
    }

    if (this.hitTime <= 0 && this.attackTime <= 0) {
      let left = this.player === 1 ? keys.has("KeyA") : keys.has("ArrowLeft");
      let right = this.player === 1 ? keys.has("KeyD") : keys.has("ArrowRight");
      let jump = this.player === 1 ? keys.has("KeyW") : keys.has("ArrowUp");
      let light = this.player === 1 ? keys.has("KeyF") : keys.has("Slash");
      let heavy = this.player === 1 ? keys.has("KeyG") : keys.has("KeyK");
      let special = this.player === 1 ? keys.has("KeyH") : keys.has("KeyL");

      if (soloMode && this.player === 2 && this.opponent) {
        this.updateCpu(dt);
        left = this.cpuMove < 0;
        right = this.cpuMove > 0;
        jump = this.cpuQueuedJump;
        light = this.cpuQueuedAttack === "attack";
        heavy = this.cpuQueuedAttack === "heavy";
        special = this.cpuQueuedAttack === "special";
      }

      this.action = "idle";
      if (left) {
        this.x -= 360 * dt;
        this.facing = -1;
        this.action = "walk";
      }
      if (right) {
        this.x += 360 * dt;
        this.facing = 1;
        this.action = "walk";
      }
      this.x = Math.max(100, Math.min(1180, this.x));

      if (jump && this.grounded) {
        this.grounded = false;
        this.velocityY = -650;
        this.action = "jump";
        playSound("jump", 0.45);
        if (soloMode && this.player === 2) this.cpuQueuedJump = false;
      }
      if (light && this.cooldown <= 0) {
        this.startAttack("attack", 0.42, 0.65);
        this.cpuQueuedAttack = "";
      }
      if (heavy && this.cooldown <= 0) {
        this.startAttack("heavy", 0.58, 0.95);
        this.cpuQueuedAttack = "";
      }
      if (special && this.cooldown <= 0 && this.energy >= 50) {
        this.energy -= 50;
        this.startAttack("special", 0.72, 1.05);
        this.cpuQueuedAttack = "";
      }
    }
  }

  startAttack(action, duration, cooldown) {
    this.action = action;
    this.attackTime = duration;
    this.attackDuration = duration;
    this.attackHasHit = false;
    this.cooldown = cooldown;
    playSound(this.info.prefix === "kratos" ? "kratosAttack" : "subAttack", action === "special" ? 0.85 : 0.65);
  }

  updateCpu(dt) {
    const distanceToOpponent = this.opponent.x - this.x;
    const distance = Math.abs(distanceToOpponent);
    this.facing = distanceToOpponent >= 0 ? 1 : -1;
    this.cpuNextDecision -= dt;

    if (this.cpuNextDecision > 0) return;
    this.cpuNextDecision = 0.16;
    this.cpuQueuedAttack = "";
    this.cpuQueuedJump = false;

    if (distance > 155) {
      this.cpuMove = distanceToOpponent > 0 ? 1 : -1;
      return;
    }

    this.cpuMove = 0;
    const opponentIsAttacking = ["attack", "heavy", "special"].includes(this.opponent.action);
    if (opponentIsAttacking && distance < 145 && this.grounded && Math.random() < 0.28) {
      this.cpuQueuedJump = true;
      return;
    }

    if (this.cooldown > 0) {
      if (distance < 85 && Math.random() < 0.3) this.cpuMove = distanceToOpponent > 0 ? -1 : 1;
      return;
    }

    if (this.energy >= 50 && distance < 185 && Math.random() < 0.3) {
      this.cpuQueuedAttack = "special";
    } else if (distance < 130 && Math.random() < 0.58) {
      this.cpuQueuedAttack = "heavy";
    } else {
      this.cpuQueuedAttack = "attack";
    }
  }

  takeHit(fromLeft, damage) {
    if (this.hitTime > 0) return false;
    if (modes[modeIndex].type === "training") {
      this.hitTime = 0.18;
      this.action = "hit";
      playSound("hit", 0.7);
      return true;
    }

    this.health = Math.max(0, this.health - damage);
    this.energy = Math.min(100, this.energy + 12);
    this.hitTime = 0.28;
    this.action = "hit";
    this.x = Math.max(100, Math.min(1180, this.x + (fromLeft ? 22 : -22)));
    playSound("hit", 0.7);
    return true;
  }

  confirmAttackHit() {
    this.attackHasHit = true;
  }

  reset() {
    this.x = this.player === 1 ? 250 : 930;
    this.y = 480;
    this.health = 100;
    this.energy = 50;
    this.velocityY = 0;
    this.grounded = true;
    this.action = "idle";
    this.attackTime = 0;
    this.attackDuration = 0;
    this.cooldown = 0;
    this.hitTime = 0;
    this.attackHasHit = false;
    this.facing = this.player === 1 ? 1 : -1;
    this.cpuMove = 0;
    this.cpuNextDecision = 0;
    this.cpuQueuedAttack = "";
    this.cpuQueuedJump = false;
  }

  draw() {
    const frame = Math.floor(this.frameTime * 8);
    const image = fighterSprite(this.info, this.action, frame);
    if (!image.complete || image.naturalWidth === 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.facing < 0) ctx.scale(-1, 1);
    if (this.action === "hit") {
      ctx.shadowColor = "#fff";
      ctx.shadowBlur = 20;
    } else if (["attack", "heavy", "special"].includes(this.action)) {
      ctx.shadowColor = this.info.color;
      ctx.shadowBlur = 14;
    }
    const bob = this.action === "idle" ? Math.sin(this.frameTime * 3) * 3 : 0;
    const scale = this.action === "hit" ? 2.35 : 2.5;
    ctx.drawImage(image, -image.width * scale / 2, -image.height * scale + bob, image.width * scale, image.height * scale);
    ctx.restore();
  }
}

function intersects(a, b) {
  return a && b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function text(str, x, y, size = 30, color = "#fff", align = "left") {
  ctx.save();
  ctx.font = `800 ${size}px Arial`;
  ctx.textAlign = align;
  ctx.fillStyle = "rgba(0,0,0,.6)";
  ctx.fillText(str, x + 3, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function roundRect(x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
}

function drawMenu() {
  if (menuBg.complete) ctx.drawImage(menuBg, 0, 0, 1280, 720);
  ctx.fillStyle = "rgba(5,7,12,.72)";
  ctx.fillRect(0, 0, 1280, 720);

  const glow = 0.78 + Math.sin(performance.now() / 500) * 0.12;
  ctx.save();
  ctx.shadowColor = "#ffb83e";
  ctx.shadowBlur = 28 * glow;
  text("FIGHTER ARENA", 640, 132, 68, "#ffb83e", "center");
  ctx.restore();
  text("COMBAT LEGENDS", 640, 176, 16, "#77d0ff", "center");

  menuItems.forEach((item, i) => {
    const y = 220 + i * 55;
    const active = i === menuIndex;
    if (active) roundRect(390, y - 46, 500, 74, 14, "rgba(255,184,62,.16)", "#ffb83e");
    text(item, 640, y - 12, item === "SETTINGS" || item === "EXIT GAME" ? 24 : 27, active ? "#ffd267" : "#e1e1e1", "center");
    if (i < modes.length) text(modes[i].detail, 640, y + 20, 13, active ? "#fff" : "#999", "center");
  });
  text("W / S OR ↑ / ↓  •  ENTER", 640, 620, 20, "#aaa", "center");
  text(mute ? "SOUND: OFF  [M]" : "SOUND: ON  [M]", 1180, 680, 16, "#777", "right");
}

function drawSelect() {
  ctx.fillStyle = "#10131d";
  ctx.fillRect(0, 0, 1280, 720);
  const gradient = ctx.createLinearGradient(0, 0, 1280, 720);
  gradient.addColorStop(0, "rgba(55,112,170,.12)");
  gradient.addColorStop(0.5, "rgba(0,0,0,0)");
  gradient.addColorStop(1, "rgba(40,170,150,.10)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1280, 720);
  text("CHOOSE YOUR FIGHTER", 640, 64, 42, "#ffb83e", "center");
  text(modes[modeIndex].name, 640, 98, 17, "#8bbbd8", "center");

  fighters.forEach((fighter, i) => {
    const x = i === 0 ? 180 : 700;
    const p1Active = i === p1Selection;
    const p2Active = i === p2Selection;
    const bothActive = p1Active && p2Active && !soloMode;
    roundRect(x, 150, 400, 460, 18,
      p1Active ? "rgba(65,155,245,.18)" : p2Active ? "rgba(55,210,190,.16)" : "rgba(255,255,255,.04)",
      bothActive ? "#f5cf76" : p1Active ? "#55b7ff" : p2Active ? "#67e4d8" : "#555");
    const preview = fighterSprite(fighter, "idle", Math.floor(performance.now() / 350));
    if (preview.complete && preview.naturalWidth > 0) {
      ctx.save();
      ctx.shadowColor = fighter.color;
      ctx.shadowBlur = (p1Active || p2Active ? 22 : 0);
      ctx.drawImage(preview, x + 90, 185, preview.width * 2.8, preview.height * 2.8);
      ctx.restore();
    }
    text(fighter.name, x + 200, 520, 32, fighter.color, "center");
    text(fighter.name === fighters[p1Selection].name ? "PLAYER 1 PICK" : "AVAILABLE", x + 200, 550, 14,
      p1Active ? "#55b7ff" : "#777", "center");
    if (p2Active && soloMode)
      text("CPU OPPONENT", x + 200, 574, 14, "#ff9d67", "center");
    else if (!soloMode)
      text(fighter.name === fighters[p2Selection].name ? "PLAYER 2 PICK" : "AVAILABLE", x + 200, 574, 14,
        p2Active ? "#67e4d8" : "#777", "center");
  });
  text(soloMode ? `YOU: ${fighters[p1Selection].name}     CPU: ${fighters[p2Selection].name}` :
    `P1: ${fighters[p1Selection].name}     P2: ${fighters[p2Selection].name}`, 640, 628, 20, "#fff", "center");
  text(soloMode ? "A / D SELECT YOU  •  ← / → SELECT CPU  •  ENTER TO FIGHT" :
    "A / D SELECT P1  •  ← / → SELECT P2  •  ENTER TO FIGHT", 640, 672, 17, "#bbb", "center");
}

function startMatch() {
  p1 = new Fighter(1, p1Selection);
  p2 = new Fighter(2, p2Selection);
  p2.opponent = p1;
  p1.opponent = p2;
  p1Wins = 0;
  p2Wins = 0;
  winner = 0;
  roundOver = false;
  roundOverTimer = 0;
  roundTime = 60;
  paused = false;
  hitEffects = [];
  combatNotice = null;
  state = "fight";
  startBattleMusic();
  playSound("round", 0.7);
}

function drawHealth() {
  for (const [label, fighter, x, color] of [["P1", p1, 40, "#55b7ff"], [soloMode ? "CPU" : "P2", p2, 860, "#ff7070"]]) {
    roundRect(x, 44, 380, 28, 8, "rgba(0,0,0,.72)");
    roundRect(x + 4, 48, 372 * fighter.health / 100, 20, 5, color);
    roundRect(x, 82, 180, 8, 4, "rgba(0,0,0,.65)");
    roundRect(x, 82, 180 * fighter.energy / 100, 8, 4, "#ffd267");
    text(label, x, 118, 19, color);
  }
  text(`${p1Wins}  -  ${p2Wins}`, 640, 74, 30, "#fff", "center");
  if (modes[modeIndex].type === "time")
    text(String(Math.ceil(roundTime)).padStart(2, "0"), 640, 118, 28, "#ffd267", "center");
}

function drawFight() {
  if (arenaBg.complete) ctx.drawImage(arenaBg, 0, 0, 1280, 720);
  ctx.fillStyle = "rgba(0,0,0,.12)";
  ctx.fillRect(0, 0, 1280, 720);
  for (const fighter of [p1, p2]) {
    const height = Math.max(0, 480 - fighter.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0.18, 0.42 - height / 1500);
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(fighter.x, 491, Math.max(20, 52 - height / 12), 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  drawHealth();
  p1.draw();
  p2.draw();

  for (const fighter of [p1, p2]) {
    const label = fighter.player === 1 ? "P1" : soloMode ? "CPU" : "P2";
    const color = fighter.info.color;
    if (["attack", "heavy", "special"].includes(fighter.action) && fighter.attackBounds) {
      const bounds = fighter.attackBounds;
      ctx.save();
      ctx.fillStyle = `${color}33`;
      ctx.strokeStyle = `${color}bb`;
      ctx.lineWidth = 2;
      ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      ctx.strokeRect(bounds.x, bounds.y, bounds.w, bounds.h);
      ctx.restore();
    }
    roundRect(fighter.x - 31, fighter.y - 205, 62, 26, 8, "rgba(0,0,0,.7)", color);
    text(label, fighter.x, fighter.y - 186, 16, color, "center");
  }

  hitEffects.forEach((effect) => {
    const progress = 1 - effect.time / 0.72;
    ctx.save();
    ctx.globalAlpha = Math.max(0, effect.time / 0.72);
    text(effect.label, effect.x, effect.y - progress * 35, 22, effect.color, "center");
    ctx.restore();
  });
  if (combatNotice) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, combatNotice.time / 0.15);
    roundRect(455, 135, 370, 45, 10, "rgba(0,0,0,.72)", combatNotice.color);
    text(combatNotice.label, 640, 165, 20, combatNotice.color, "center");
    ctx.restore();
  }

  if (roundOver) {
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.fillRect(0, 0, 1280, 720);
    const result = winner === -1 ? "DRAW!" :
      `${winner === 1 ? "P1" : soloMode ? "CPU" : "P2"} WINS THE ROUND!`;
    text(result, 640, 350, 42, "#ffd267", "center");
  }
  if (paused) {
    ctx.fillStyle = "rgba(0,0,0,.82)";
    ctx.fillRect(0, 0, 1280, 720);
    text("PAUSED", 640, 165, 58, "#ffb83e", "center");
    ["RESUME", "RESTART MATCH", "MAIN MENU", "EXIT GAME"].forEach((item, index) => {
      const y = 235 + index * 52;
      if (index === pauseIndex)
        roundRect(450, y - 32, 380, 42, 10, "rgba(255,184,62,.16)", "#ffb83e");
      text(item, 640, y, 22, index === pauseIndex ? "#ffd267" : "#ddd", "center");
    });
    text("↑ / ↓ SELECT  •  ENTER CONFIRM  •  ESC RESUME", 640, 475, 17, "#aaa", "center");
    text("P1: A D MOVE • W JUMP • F LIGHT • G HEAVY • H SPECIAL", 640, 535, 16, "#ccc", "center");
    text(soloMode ? "CPU FIGHTER" : "P2: ← → MOVE • ↑ JUMP • / LIGHT • K HEAVY • L SPECIAL", 640, 568, 16, "#ccc", "center");
  }
}

function drawGameOver() {
  ctx.fillStyle = "#0b0d14";
  ctx.fillRect(0, 0, 1280, 720);
  text("MATCH COMPLETE", 640, 180, 52, "#ffb83e", "center");
  const result = winner === -1 ? "DRAW" :
    `${soloMode && winner === 2 ? "CPU" : `PLAYER ${winner}`} WINS`;
  text(result, 640, 310, 48, "#fff", "center");
  text("ENTER - REMATCH", 640, 430, 26, "#ffd267", "center");
  text("ESC - MAIN MENU", 640, 480, 24, "#bbb", "center");
}

let settingsIndex = 0;

function drawSettings() {
  ctx.fillStyle = "#0d1018";
  ctx.fillRect(0, 0, 1280, 720);
  text("SETTINGS", 640, 100, 52, "#ffb83e", "center");

  const settings = [
    `MASTER VOLUME: ${mute ? "MUTED" : volume + "%"}`,
    "CONTROLS GUIDE",
    "BACK"
  ];
  settings.forEach((item, i) => {
    const y = 220 + i * 90;
    if (i === settingsIndex) roundRect(390, y - 42, 500, 62, 12, "rgba(255,184,62,.16)", "#ffb83e");
    text(item, 640, y, 27, i === settingsIndex ? "#ffd267" : "#ddd", "center");
  });

  text("W/S OR ARROWS: SELECT  •  A/D OR ←/→: CHANGE VOLUME  •  ENTER", 640, 560, 17, "#aaa", "center");
  text("P1  A/D MOVE  W JUMP  F LIGHT  G HEAVY  H SPECIAL", 640, 620, 18, "#55b7ff", "center");
  text("P2  ←/→ MOVE  ↑ JUMP  / LIGHT  K HEAVY  L SPECIAL", 640, 655, 18, "#67e4d8", "center");
}

function saveMatch() {
  try {
    const history = JSON.parse(localStorage.getItem("fighterArenaHistory") || "[]");
    if (!Array.isArray(history)) throw new TypeError("Match history must be an array");
    history.unshift({ winner: winner > 0 ? winner : "DRAW", mode: modes[modeIndex].name, date: new Date().toISOString() });
    localStorage.setItem("fighterArenaHistory", JSON.stringify(history.slice(0, 20)));
  } catch (error) {
    console.error("Could not save match history:", error);
  }
}

function update(dt) {
  hitEffects.forEach((effect) => { effect.time -= dt; });
  hitEffects = hitEffects.filter((effect) => effect.time > 0);
  if (combatNotice) {
    combatNotice.time -= dt;
    if (combatNotice.time <= 0) combatNotice = null;
  }
  if (state !== "fight" || !p1 || !p2 || paused) return;

  if (roundOver) {
    roundOverTimer -= dt;
    if (roundOverTimer > 0) return;
    if (modes[modeIndex].type === "arcade" || modes[modeIndex].type === "solo") {
      if (p1Wins >= 2 || p2Wins >= 2) {
        saveMatch();
        playSound("win", 0.8);
        state = "gameover";
      } else {
        p1.reset();
        p2.reset();
        roundOver = false;
        roundTime = 60;
      }
    } else {
      saveMatch();
      playSound("win", 0.8);
      state = "gameover";
    }
    return;
  }

  p1.update(dt);
  p2.update(dt);

  if (modes[modeIndex].type === "time") roundTime = Math.max(0, roundTime - dt);

  const hit = (attacker, defender) => {
    if (!intersects(attacker.attackBounds, defender.bounds)) return;
    const damage = attacker.action === "special" ? 22 : attacker.action === "heavy" ? 16 : 12;
    if (!defender.takeHit(attacker.x < defender.x, damage)) return;
    attacker.confirmAttackHit();
    const attackerName = attacker.player === 1 ? "P1" : soloMode ? "CPU" : "P2";
    const defenderName = defender.player === 1 ? "P1" : soloMode ? "CPU" : "P2";
    const training = modes[modeIndex].type === "training";
    combatNotice = {
      label: `${attackerName} HIT ${defenderName}`,
      color: attacker.info.color,
      time: 0.75
    };
    hitEffects.push({
      x: defender.x,
      y: defender.y - 135,
      label: training ? "NO DAMAGE" : `-${damage}`,
      color: training ? "#ffd267" : "#fff",
      time: 0.72
    });
  };
  hit(p1, p2);
  hit(p2, p1);

  let winnerNow = 0;
  if (modes[modeIndex].type !== "training") {
    if (p1.health <= 0) winnerNow = 2;
    if (p2.health <= 0) winnerNow = 1;
    if (modes[modeIndex].type === "time" && roundTime <= 0)
      winnerNow = p1.health === p2.health ? -1 : p1.health > p2.health ? 1 : 2;
  }

  if (winnerNow) {
    roundOver = true;
    winner = winnerNow;
    if (modes[modeIndex].type === "arcade" || modes[modeIndex].type === "solo") {
      if (winner === 1) p1Wins++;
      else if (winner === 2) p2Wins++;
    }
    roundOverTimer = modes[modeIndex].type === "arcade" || modes[modeIndex].type === "solo" ? 1 : 0.9;
  }
}

function draw() {
  ctx.clearRect(0, 0, 1280, 720);
  if (state === "menu") drawMenu();
  else if (state === "select") drawSelect();
  else if (state === "fight") drawFight();
  else if (state === "gameover") drawGameOver();
  else if (state === "settings") drawSettings();
  else if (state === "exit") {
    ctx.fillStyle = "#0b0d14";
    ctx.fillRect(0, 0, 1280, 720);
    text("EXIT FIGHTER ARENA?", 640, 280, 48, "#ffb83e", "center");
    text("ENTER - EXIT  •  ESC - CANCEL", 640, 360, 24, "#ddd", "center");
  }
}

function loop(now) {
  accumulator += Math.min((now - lastTime) / 1000, MAX_FRAME_DELTA);
  lastTime = now;
  while (accumulator >= FIXED_STEP) {
    update(FIXED_STEP);
    accumulator -= FIXED_STEP;
  }
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code))
    event.preventDefault();
  if (event.repeat) return;
  if (event.code === "KeyM") {
    mute = !mute;
    applyMusicVolume();
  }

  if (state === "menu") {
    if (event.code === "ArrowUp" || event.code === "KeyW") menuIndex = (menuIndex + menuItems.length - 1) % menuItems.length;
    if (event.code === "ArrowDown" || event.code === "KeyS") menuIndex = (menuIndex + 1) % menuItems.length;
    if (event.code === "Enter") {
      if (menuIndex < modes.length) {
        modeIndex = menuIndex;
        soloMode = modes[modeIndex].type === "solo";
        state = "select";
        playSound("menu", 0.55);
      } else if (menuItems[menuIndex] === "SETTINGS") {
        state = "settings";
        playSound("menu", 0.55);
      } else {
        state = "exit";
      }
    }
  } else if (state === "settings") {
    if (event.code === "ArrowUp" || event.code === "KeyW") settingsIndex = (settingsIndex + 2) % 3;
    if (event.code === "ArrowDown" || event.code === "KeyS") settingsIndex = (settingsIndex + 1) % 3;
    if (settingsIndex === 0 && (event.code === "KeyA" || event.code === "ArrowLeft")) volume = Math.max(0, volume - 5);
    if (settingsIndex === 0 && (event.code === "KeyD" || event.code === "ArrowRight")) volume = Math.min(100, volume + 5);
    applyMusicVolume();
    if (event.code === "Enter" && settingsIndex === 2) {
      state = "menu";
      startMenuMusic();
    }
    if (event.code === "Escape") {
      state = "menu";
      startMenuMusic();
    }
  } else if (state === "exit") {
    if (event.code === "Enter") {
      window.close();
      Object.values(audio).forEach((source) => source.pause());
      document.body.innerHTML = '<main style="height:100vh;display:grid;place-items:center;background:#08090d;color:#fff;font:24px Arial">Fighter Arena closed</main>';
    }
    if (event.code === "Escape") {
      state = exitReturnState;
      if (state === "fight") paused = true;
      else startMenuMusic();
    }
  } else if (state === "select") {
    if (event.code === "KeyA") p1Selection = (p1Selection + 1) % 2;
    if (event.code === "KeyD") p1Selection = (p1Selection + 1) % 2;
    if (event.code === "ArrowLeft") p2Selection = (p2Selection + 1) % 2;
    if (event.code === "ArrowRight") p2Selection = (p2Selection + 1) % 2;
    if (event.code === "Enter") startMatch();
    if (event.code === "Escape") {
      state = "menu";
      startMenuMusic();
    }
  } else if (state === "fight") {
    if (paused) {
      if (event.code === "Escape") paused = false;
      if (event.code === "ArrowUp" || event.code === "KeyW")
        pauseIndex = (pauseIndex + 3) % 4;
      if (event.code === "ArrowDown" || event.code === "KeyS")
        pauseIndex = (pauseIndex + 1) % 4;
      if (event.code === "Enter") {
        if (pauseIndex === 0) paused = false;
        if (pauseIndex === 1) {
          paused = false;
          startMatch();
        }
        if (pauseIndex === 2) {
          paused = false;
          soloMode = false;
          state = "menu";
          startMenuMusic();
        }
        if (pauseIndex === 3) {
          exitReturnState = "fight";
          Object.values(audio).forEach((source) => source.pause());
          state = "exit";
        }
      }
    } else if (event.code === "Escape") {
      paused = true;
      pauseIndex = 0;
    }
  } else if (state === "gameover") {
    if (event.code === "Enter") startMatch();
    if (event.code === "Escape") {
      state = "menu";
      startMenuMusic();
    }
  }
});

window.addEventListener("keyup", (event) => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());
startMenuMusic();
requestAnimationFrame(loop);
