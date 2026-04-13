const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const bestScoreEl = document.getElementById("best-score");
const heartsEl = document.getElementById("hearts");
const statusTextEl = document.getElementById("status-text");
const startBtn = document.getElementById("start-btn");
const restartBtn = document.getElementById("restart-btn");
const gameOverOverlay = document.getElementById("game-over-overlay");
const finalScoreEl = document.getElementById("final-score");
const overlayBestScoreEl = document.getElementById("overlay-best-score");
const overlayRestartBtn = document.getElementById("overlay-restart-btn");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const player = {
  w: 42,
  h: 42,
  x: WIDTH / 2 - 21,
  y: HEIGHT - 62,
  speed: 5.6,
};

const keys = { left: false, right: false };
const raindrops = [];
const lightning = {
  warning: false,
  active: false,
  checkedHit: false,
  timer: 0,
  nextAt: 2.6,
  x: 0,
  w: 90,
};
const decor = {
  stars: Array.from({ length: 34 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * (HEIGHT * 0.58),
    r: 0.7 + Math.random() * 1.8,
    p: Math.random() * Math.PI * 2,
  })),
  clouds: Array.from({ length: 5 }, (_, i) => ({
    x: (i * WIDTH) / 5 + Math.random() * 40 - 20,
    y: 45 + i * 35 + Math.random() * 18,
    w: 96 + Math.random() * 40,
    h: 30 + Math.random() * 12,
    speed: 6 + Math.random() * 10,
  })),
};

let score = 0;
let bestScore = Number(localStorage.getItem("rainfallBestScore") || 0);
let lives = 3;
let gameActive = false;
let spawnTimer = 0;
let nextSpawnAt = randomSpawnGap();
let animationId = null;
let worldTime = 0;

bestScoreEl.textContent = bestScore;

function randomSpawnGap() {
  const scoreFactor = Math.min(score / 180, 1.0);
  const minGap = 0.2 - scoreFactor * 0.08;
  const maxGap = 0.55 - scoreFactor * 0.2;
  return Math.random() * (maxGap - minGap) + minGap;
}

function createDrop() {
  const scoreFactor = Math.min(score / 150, 1.8);
  const dangerChance = Math.min(0.1 + score / 260, 0.32);
  const isDanger = Math.random() < dangerChance;
  const w = 10 + Math.random() * 8;
  const speedBase = 4.6 + Math.random() * 3.6 + scoreFactor * 2.9;
  const speed = isDanger ? speedBase + 0.8 : speedBase;
  raindrops.push({
    x: Math.random() * (WIDTH - w),
    y: -20,
    w,
    h: 22 + Math.random() * 16,
    speed,
    hit: false,
    isDanger,
  });
}

function drawPlayer() {
  const bob = Math.sin(worldTime * 8) * 1.6;
  const x = player.x;
  const y = player.y + bob;

  // shadow
  ctx.fillStyle = "rgba(2, 6, 23, 0.35)";
  ctx.beginPath();
  ctx.ellipse(x + player.w / 2, y + player.h + 6, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // boots
  ctx.fillStyle = "#0b1220";
  ctx.fillRect(x + 8, y + 34, 10, 8);
  ctx.fillRect(x + 24, y + 34, 10, 8);

  // raincoat body
  const coatGrad = ctx.createLinearGradient(x, y + 6, x + player.w, y + player.h);
  coatGrad.addColorStop(0, "#facc15");
  coatGrad.addColorStop(1, "#f59e0b");
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(x + 7, y + 38);
  ctx.lineTo(x + 35, y + 38);
  ctx.lineTo(x + 31, y + 16);
  ctx.lineTo(x + 11, y + 16);
  ctx.closePath();
  ctx.fill();

  // hood
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(x + 21, y + 12, 12, 0, Math.PI * 2);
  ctx.fill();

  // face
  ctx.fillStyle = "#fde68a";
  ctx.beginPath();
  ctx.arc(x + 21, y + 14, 7.2, 0, Math.PI * 2);
  ctx.fill();

  // eyes
  ctx.fillStyle = "#111827";
  ctx.fillRect(x + 17, y + 12, 2, 2);
  ctx.fillRect(x + 23, y + 12, 2, 2);

  // smile
  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(x + 21, y + 16, 3, 0.2, Math.PI - 0.2);
  ctx.stroke();
}

function drawRaindrops() {
  for (const d of raindrops) {
    if (d.isDanger) {
      ctx.fillStyle = d.hit ? "#fda4af" : "#ef4444";
    } else {
      ctx.fillStyle = d.hit ? "#f43f5e" : "#93c5fd";
    }
    ctx.fillRect(d.x, d.y, d.w, d.h);
  }
}

function drawLightning() {
  if (lightning.warning) {
    ctx.fillStyle = "rgba(244, 63, 94, 0.22)";
    ctx.fillRect(lightning.x, 0, lightning.w, HEIGHT);
    ctx.strokeStyle = "rgba(251, 113, 133, 0.95)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(lightning.x + 2, 0, lightning.w - 4, HEIGHT);
    ctx.setLineDash([]);
  }

  if (lightning.active) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    const centerX = lightning.x + lightning.w / 2;
    ctx.moveTo(centerX, 0);
    for (let y = 20; y <= HEIGHT; y += 45) {
      const offset = (Math.random() - 0.5) * (lightning.w * 0.8);
      ctx.lineTo(centerX + offset, y);
    }
    ctx.stroke();
  }
}

function drawBackground() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, "#1d4ed8");
  sky.addColorStop(0.48, "#1e3a8a");
  sky.addColorStop(1, "#0f172a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // distant stars
  for (const s of decor.stars) {
    const twinkle = 0.3 + (Math.sin(worldTime * 2.2 + s.p) + 1) * 0.35;
    ctx.fillStyle = `rgba(255,255,255,${twinkle})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // moving clouds
  for (const c of decor.clouds) {
    c.x -= c.speed * 0.015;
    if (c.x + c.w < -20) {
      c.x = WIDTH + 20;
    }
    ctx.fillStyle = "rgba(226, 232, 240, 0.16)";
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.w * 0.22, c.h * 0.42, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + c.w * 0.18, c.y - 4, c.w * 0.25, c.h * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + c.w * 0.39, c.y, c.w * 0.2, c.h * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // city silhouettes
  ctx.fillStyle = "rgba(15, 23, 42, 0.65)";
  const buildingW = 42;
  for (let i = 0; i < Math.ceil(WIDTH / buildingW) + 1; i += 1) {
    const h = 80 + ((i * 37) % 80);
    ctx.fillRect(i * buildingW, HEIGHT - h, buildingW - 4, h);
  }

  // rain puddle glow
  const glow = ctx.createRadialGradient(
    WIDTH / 2,
    HEIGHT - 20,
    10,
    WIDTH / 2,
    HEIGHT - 20,
    WIDTH * 0.42
  );
  glow.addColorStop(0, "rgba(125, 211, 252, 0.16)");
  glow.addColorStop(1, "rgba(125, 211, 252, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, HEIGHT - 80, WIDTH, 80);

  // subtle rain streaks in background
  ctx.strokeStyle = "rgba(191, 219, 254, 0.16)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 34; i += 1) {
    const x = ((i * 29 + worldTime * 180) % (WIDTH + 40)) - 20;
    const y = (i * 53) % HEIGHT;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 8, y + 15);
    ctx.stroke();
  }
}

function isColliding(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

function updatePlayer() {
  if (keys.left) {
    player.x -= player.speed;
  }
  if (keys.right) {
    player.x += player.speed;
  }
  if (player.x < 0) player.x = 0;
  if (player.x + player.w > WIDTH) player.x = WIDTH - player.w;
}

function updateRaindrops(deltaSec) {
  spawnTimer += deltaSec;
  if (spawnTimer >= nextSpawnAt) {
    spawnTimer = 0;
    nextSpawnAt = randomSpawnGap();
    createDrop();
    const burstChance = Math.min(0.15 + score / 220, 0.55);
    if (Math.random() < burstChance) createDrop();
    if (Math.random() < burstChance * 0.45) createDrop();
  }

  for (let i = raindrops.length - 1; i >= 0; i -= 1) {
    const drop = raindrops[i];
    drop.y += drop.speed;

    if (!drop.hit && isColliding(player, drop)) {
      drop.hit = true;
      if (drop.isDanger) {
        lives = 0;
        updateHearts();
        gameOver("빨간 비에 맞아 즉시 게임 오버!");
        return;
      } else {
        lives -= 1;
        updateHearts();
        if (lives <= 0) {
          gameOver("하트를 모두 잃었습니다.");
          return;
        }
      }
    }

    if (drop.y > HEIGHT + drop.h) {
      if (!drop.hit) {
        score += 1;
        scoreEl.textContent = score;
      }
      raindrops.splice(i, 1);
    }
  }
}

function randomLightningDelay() {
  const scoreFactor = Math.min(score / 170, 1.2);
  const minDelay = 1.8 - scoreFactor * 0.8;
  const maxDelay = 3.4 - scoreFactor * 1.2;
  return Math.random() * (maxDelay - minDelay) + minDelay;
}

function updateLightning(deltaSec) {
  lightning.timer += deltaSec;

  if (!lightning.warning && !lightning.active && lightning.timer >= lightning.nextAt) {
    lightning.warning = true;
    lightning.timer = 0;
    lightning.w = 70 + Math.random() * 80;
    lightning.x = Math.random() * (WIDTH - lightning.w);
  }

  if (lightning.warning && lightning.timer >= 0.55) {
    lightning.warning = false;
    lightning.active = true;
    lightning.checkedHit = false;
    lightning.timer = 0;
  }

  if (lightning.active) {
    if (!lightning.checkedHit) {
      lightning.checkedHit = true;
      const playerInStrikeZone =
        player.x < lightning.x + lightning.w && player.x + player.w > lightning.x;
      if (playerInStrikeZone) {
        lives = 0;
        updateHearts();
        gameOver("번개 직격! 즉시 게임 오버!");
        return;
      }
    }

    if (lightning.timer >= 0.16) {
      lightning.active = false;
      lightning.timer = 0;
      lightning.nextAt = randomLightningDelay();
    }
  }
}

function updateHearts() {
  heartsEl.textContent = "♥".repeat(Math.max(lives, 0));
}

function gameOver(reasonText = "빗방울에 맞아 게임 오버!") {
  gameActive = false;
  if (animationId) cancelAnimationFrame(animationId);
  animationId = null;

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("rainfallBestScore", String(bestScore));
    bestScoreEl.textContent = bestScore;
  }

  finalScoreEl.textContent = String(score);
  overlayBestScoreEl.textContent = String(bestScore);
  gameOverOverlay.classList.remove("hidden");
  statusTextEl.textContent = `${reasonText} 최종 점수: ${score}`;
  restartBtn.disabled = false;
  startBtn.disabled = true;
}

function resetGame() {
  score = 0;
  lives = 3;
  scoreEl.textContent = "0";
  updateHearts();
  gameOverOverlay.classList.add("hidden");

  raindrops.length = 0;
  player.x = WIDTH / 2 - player.w / 2;
  spawnTimer = 0;
  nextSpawnAt = randomSpawnGap();
  lightning.warning = false;
  lightning.active = false;
  lightning.checkedHit = false;
  lightning.timer = 0;
  lightning.nextAt = randomLightningDelay();
}

function loop(timestamp) {
  if (!gameActive) return;
  if (!loop.lastTime) loop.lastTime = timestamp;

  const deltaSec = Math.min((timestamp - loop.lastTime) / 1000, 0.05);
  loop.lastTime = timestamp;
  worldTime += deltaSec;

  drawBackground();
  updatePlayer();
  updateRaindrops(deltaSec);
  updateLightning(deltaSec);
  drawLightning();
  drawRaindrops();
  drawPlayer();

  animationId = requestAnimationFrame(loop);
}

function startGame() {
  resetGame();
  gameActive = true;
  loop.lastTime = 0;
  statusTextEl.textContent =
    "점수 상승 시 비가 더 빨라지고 몰려옵니다. 빨간 비/번개에 맞으면 즉시 게임 오버!";
  startBtn.disabled = true;
  restartBtn.disabled = true;
  animationId = requestAnimationFrame(loop);
}

function onKey(event, down) {
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") {
    keys.left = down;
  }
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") {
    keys.right = down;
  }
}

window.addEventListener("keydown", (e) => onKey(e, true));
window.addEventListener("keyup", (e) => onKey(e, false));
startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);
overlayRestartBtn.addEventListener("click", startGame);

drawBackground();
drawPlayer();
