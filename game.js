"use strict";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const fighters = [
  { name: "KRATOS", prefix: "kratos", color: "#55b7ff" },
  { name: "SUB-ZERO", prefix: "Sub_Zero", color: "#67e4d8" }
];

const keys = new Set();
let state = "menu";
let menuIndex = 0;
let p1Selection = 0;
let p2Selection = 1;
let winner = 0;
let paused = false;
let lastTime = performance.now();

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
    hit: `${prefix}_get_hit_${frame % 4}`,
    jump: `${prefix}_jump_${frame % 2}`,
    win: `${prefix}_wins`
  };
  return loadImage(`web-assets/sprites/${names[action]}.png`);
}

class Fighter {
  constructor(player, fighterIndex) {
    this.player = player;
    this.info = fighters[fighterIndex];
    this.x = player === 1 ? 250 : 930;
    this.y = 480;
    this.health = 100;
    this.velocityY = 0;
    this.grounded = true;
    this.facing = player === 1 ? 1 : -1;
    this.action = "idle";
    this.attackTime = 0;
    this.hitTime = 0;
    this.cooldown = 0;
    this.frameTime = 0;
  }

  get bounds() {
    return { x: this.x - 55, y: this.y - 170, w: 110, h: 180 };
  }

  get attackBounds() {
    if (this.action !== "attack") return null;
    return {
      x: this.facing > 0 ? this.x + 20 : this.x - 130,
      y: this.y - 145,
      w: 110,
      h: 95
    };
  }

  update(dt) {
    this.frameTime += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.hitTime = Math.max(0, this.hitTime - dt);
    this.attackTime = Math.max(0, this.attackTime - dt);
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
      const left = this.player === 1 ? keys.has("KeyA") : keys.has("ArrowLeft");
      const right = this.player === 1 ? keys.has("KeyD") : keys.has("ArrowRight");
      const jump = this.player === 1 ? keys.has("KeyW") : keys.has("ArrowUp");
      const attack = this.player === 1 ? keys.has("KeyF") : keys.has("Slash");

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
      }
      if (attack && this.cooldown <= 0) {
        this.action = "attack";
        this.attackTime = 0.42;
        this.cooldown = 0.65;
      }
    }
  }

  takeHit(fromLeft) {
    if (this.hitTime > 0) return;
    this.health = Math.max(0, this.health - 12);
    this.hitTime = 0.28;
    this.action = "hit";
    this.x += fromLeft ? 22 : -22;
  }

  reset() {
    this.x = this.player === 1 ? 250 : 930;
    this.y = 480;
    this.health = 100;
    this.velocityY = 0;
    this.grounded = true;
    this.action = "idle";
  }

  draw() {
    const frame = Math.floor(this.frameTime * 8);
    let image = fighterSprite(this.info, this.action, frame);
    if (!image.complete || image.naturalWidth === 0) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    if (this.facing < 0) ctx.scale(-1, 1);
    const scale = 2.5;
    ctx.drawImage(image, -image.width * scale / 2, -image.height * scale, image.width * scale, image.height * scale);
    ctx.restore();
  }
}

let p1 = null;
let p2 = null;

function intersects(a, b) {
  return a && b &&
    a.x < b.x + b.w && a.x + a.w > b.x &&
    a.y < b.y + b.h && a.y + a.h > b.y;
}

function text(str, x, y, size = 30, color = "#fff", align = "left") {
  ctx.save();
  ctx.font = `700 ${size}px Arial`;
  ctx.textAlign = align;
  ctx.fillStyle = "rgba(0,0,0,.55)";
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

const menuBg = loadImage("web-assets/backgrounds/menu_background.jpg");
const arenaBg = loadImage("web-assets/backgrounds/mkbattleground.png");

function drawMenu() {
  if (menuBg.complete) ctx.drawImage(menuBg, 0, 0, 1280, 720);
  ctx.fillStyle = "rgba(5,7,12,.72)";
  ctx.fillRect(0, 0, 1280, 720);
  text("FIGHTER ARENA", 640, 150, 72, "#ffb83e", "center");
  const items = ["LOCAL 2-PLAYER", "QUICK MATCH", "QUIT"];
  items.forEach((item, i) => {
    const active = i === menuIndex;
    if (active) roundRect(430, 280 + i * 78, 420, 58, 12, "rgba(255,184,62,.18)", "#ffb83e");
    text(item, 640, 320 + i * 78, 30, active ? "#ffd267" : "#d8d8d8", "center");
  });
  text("W / S OR ARROW KEYS  •  ENTER", 640, 655, 20, "#aaa", "center");
}

function drawSelect() {
  ctx.fillStyle = "#10131d";
  ctx.fillRect(0, 0, 1280, 720);
  text("CHOOSE YOUR FIGHTER", 640, 80, 46, "#ffb83e", "center");

  fighters.forEach((fighter, i) => {
    const x = i === 0 ? 180 : 700;
    roundRect(x, 170, 400, 430, 18,
      i === p1Selection ? "rgba(65,155,245,.22)" : "rgba(255,255,255,.06)",
      i === p1Selection ? "#55b7ff" : i === p2Selection ? "#67e4d8" : "#555");

    const preview = fighterSprite(fighter, "idle", 0);
    if (preview.complete) ctx.drawImage(preview, x + 65, 220, preview.width * 3.2, preview.height * 3.2);
    text(fighter.name, x + 200, 530, 34, fighter.color, "center");
  });

  text(`P1: ${fighters[p1Selection].name}`, 260, 130, 22, "#55b7ff", "center");
  text(`P2: ${fighters[p2Selection].name}`, 1020, 130, 22, "#67e4d8", "center");
  text("P1: A / D  •  P2: ← / →  •  ENTER TO FIGHT", 640, 670, 22, "#ddd", "center");
}

let p1Wins = 0;
let p2Wins = 0;

function startMatch() {
  p1 = new Fighter(1, p1Selection);
  p2 = new Fighter(2, p2Selection);
  p1Wins = 0;
  p2Wins = 0;
  winner = 0;
  state = "fight";
}

function drawHealth() {
  for (const [player, fighter, x, color] of [[1, p1, 40, "#55b7ff"], [2, p2, 860, "#ff7070"]]) {
    roundRect(x, 44, 380, 28, 8, "rgba(0,0,0,.72)");
    roundRect(x + 4, 48, 372 * fighter.health / 100, 20, 5, color);
    text(`P${player}`, x, 96, 20, color);
  }
  text(`${p1Wins}  -  ${p2Wins}`, 640, 74, 30, "#fff", "center");
}

function drawFight() {
  if (arenaBg.complete) ctx.drawImage(arenaBg, 0, 0, 1280, 720);
  ctx.fillStyle = "rgba(0,0,0,.12)";
  ctx.fillRect(0, 0, 1280, 720);
  drawHealth();
  p1.draw();
  p2.draw();

  if (paused) {
    ctx.fillStyle = "rgba(0,0,0,.78)";
    ctx.fillRect(0, 0, 1280, 720);
    text("PAUSED", 640, 250, 62, "#ffb83e", "center");
    text("ESC - RESUME", 640, 330, 28, "#fff", "center");
    text("P1: A D MOVE • W JUMP • F ATTACK", 640, 420, 22, "#ccc", "center");
    text("P2: ← → MOVE • ↑ JUMP • / ATTACK", 640, 460, 22, "#ccc", "center");
  }
}

function drawGameOver() {
  ctx.fillStyle = "#0b0d14";
  ctx.fillRect(0, 0, 1280, 720);
  text("MATCH COMPLETE", 640, 180, 52, "#ffb83e", "center");
  text(`PLAYER ${winner} WINS`, 640, 310, 48, "#fff", "center");
  text("ENTER - REMATCH", 640, 430, 26, "#ffd267", "center");
  text("ESC - MAIN MENU", 640, 480, 24, "#bbb", "center");
}

function saveMatch() {
  const history = JSON.parse(localStorage.getItem("fighterArenaHistory") || "[]");
  history.unshift({ winner, date: new Date().toISOString() });
  localStorage.setItem("fighterArenaHistory", JSON.stringify(history.slice(0, 20)));
}

function update(dt) {
  if (state === "fight" && p1 && p2 && !paused) {
    p1.update(dt);
    p2.update(dt);

    if (intersects(p1.attackBounds, p2.bounds) && p1.cooldown > 0.58)
      p2.takeHit(p1.x < p2.x);
    if (intersects(p2.attackBounds, p1.bounds) && p2.cooldown > 0.58)
      p1.takeHit(p2.x < p1.x);

    if (p1.health <= 0 || p2.health <= 0) {
      winner = p1.health <= 0 ? 2 : 1;
      if (winner === 1) p1Wins++; else p2Wins++;

      if (p1Wins >= 2 || p2Wins >= 2) {
        saveMatch();
        state = "gameover";
      } else {
        setTimeout(() => {
          p1.reset();
          p2.reset();
        }, 700);
      }
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, 1280, 720);
  if (state === "menu") drawMenu();
  else if (state === "select") drawSelect();
  else if (state === "fight") drawFight();
  else if (state === "gameover") drawGameOver();
}

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  keys.add(event.code);
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code))
    event.preventDefault();

  if (state === "menu") {
    if (event.code === "ArrowUp" || event.code === "KeyW") menuIndex = (menuIndex + 2) % 3;
    if (event.code === "ArrowDown" || event.code === "KeyS") menuIndex = (menuIndex + 1) % 3;
    if (event.code === "Enter") {
      if (menuIndex === 0 || menuIndex === 1) state = "select";
      if (menuIndex === 2) window.close();
    }
  } else if (state === "select") {
    if (event.code === "KeyA") p1Selection = (p1Selection + 1) % 2;
    if (event.code === "KeyD") p1Selection = (p1Selection + 1) % 2;
    if (event.code === "ArrowLeft") p2Selection = (p2Selection + 1) % 2;
    if (event.code === "ArrowRight") p2Selection = (p2Selection + 1) % 2;
    if (event.code === "Enter") startMatch();
    if (event.code === "Escape") state = "menu";
  } else if (state === "fight") {
    if (event.code === "Escape") paused = !paused;
  } else if (state === "gameover") {
    if (event.code === "Enter") startMatch();
    if (event.code === "Escape") state = "menu";
  }
});

window.addEventListener("keyup", (event) => keys.delete(event.code));
requestAnimationFrame(loop);
