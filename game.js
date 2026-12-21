const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const waveEl = document.getElementById('wave');
const healthEl = document.getElementById('health');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOver');
const finalScoreEl = document.getElementById('finalScore');

let width = 0;
let height = 0;
let dpr = 1;
let running = false;
let lastTime = 0;
let score = 0;
let wave = 1;
let waveKills = 0;
let waveTarget = 8;
let shake = 0;

const keys = new Set();
const mouse = { x: 0, y: 0, down: false };
let player;
let bullets = [];
let enemies = [];
let particles = [];
let pickups = [];

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function resetGame() {
  score = 0;
  wave = 1;
  waveKills = 0;
  waveTarget = 8;
  bullets = [];
  enemies = [];
  particles = [];
  pickups = [];
  player = {
    x: width / 2,
    y: height / 2,
    radius: 16,
    speed: 270,
    health: 100,
    angle: 0,
    fireCooldown: 0,
    invincible: 0
  };
  mouse.x = width / 2 + 100;
  mouse.y = height / 2;
  updateHud();
}

function startGame() {
  resetGame();
  running = true;
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

function endGame() {
  running = false;
  finalScoreEl.textContent = score.toLocaleString('ja-JP');
  gameOverScreen.classList.remove('hidden');
}

function spawnEnemy() {
  const side = Math.floor(Math.random() * 4);
  const margin = 40;
  let x, y;
  if (side === 0) { x = Math.random() * width; y = -margin; }
  if (side === 1) { x = width + margin; y = Math.random() * height; }
  if (side === 2) { x = Math.random() * width; y = height + margin; }
  if (side === 3) { x = -margin; y = Math.random() * height; }

  const brute = wave >= 3 && Math.random() < 0.16;
  enemies.push({
    x, y,
    radius: brute ? 22 : 13,
    speed: (brute ? 55 : 85 + Math.random() * 35) + wave * 4,
    health: brute ? 4 : 2,
    maxHealth: brute ? 4 : 2,
    angle: 0,
    brute,
    phase: Math.random() * Math.PI * 2
  });
}

function updateHud() {
  scoreEl.textContent = String(score).padStart(6, '0');
  waveEl.textContent = String(wave).padStart(2, '0');
  healthEl.style.width = `${Math.max(0, player ? player.health : 0)}%`;
}

function addParticles(x, y, color, count = 12, speed = 180) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = speed * (0.25 + Math.random() * 0.75);
    particles.push({
      x, y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: 0.25 + Math.random() * 0.45,
      maxLife: 0.7,
      size: 1 + Math.random() * 3,
      color
    });
  }
}

function shoot() {
  if (player.fireCooldown > 0) return;
  const angle = player.angle;
  bullets.push({
    x: player.x + Math.cos(angle) * 22,
    y: player.y + Math.sin(angle) * 22,
    vx: Math.cos(angle) * 680,
    vy: Math.sin(angle) * 680,
    radius: 3,
    life: 1.1
  });
  player.fireCooldown = 0.12;
  addParticles(
    player.x + Math.cos(angle) * 24,
    player.y + Math.sin(angle) * 24,
    '#35f5ff', 3, 70
  );
}

function update(dt) {
  let dx = 0;
  let dy = 0;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (dx || dy) {
    const length = Math.hypot(dx, dy);
    dx /= length;
    dy /= length;
  }
  player.x = Math.max(player.radius + 10, Math.min(width - player.radius - 10, player.x + dx * player.speed * dt));
  player.y = Math.max(player.radius + 10, Math.min(height - player.radius - 10, player.y + dy * player.speed * dt));
  player.angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
  player.fireCooldown -= dt;
  player.invincible -= dt;
  if (mouse.down) shoot();

  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.life <= 0 || bullet.x < -30 || bullet.x > width + 30 || bullet.y < -30 || bullet.y > height + 30) {
      bullets.splice(i, 1);
    }
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    enemy.angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    enemy.phase += dt * 3;
    const wobble = enemy.brute ? 0 : Math.sin(enemy.phase) * 18;
    enemy.x += (Math.cos(enemy.angle) * enemy.speed - Math.sin(enemy.angle) * wobble) * dt;
    enemy.y += (Math.sin(enemy.angle) * enemy.speed + Math.cos(enemy.angle) * wobble) * dt;

    for (let j = bullets.length - 1; j >= 0; j--) {
      const bullet = bullets[j];
      if (Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y) < enemy.radius + bullet.radius) {
        bullets.splice(j, 1);
        enemy.health--;
        addParticles(bullet.x, bullet.y, enemy.brute ? '#ffe66d' : '#ff2a83', 5, 100);
        if (enemy.health <= 0) {
          addParticles(enemy.x, enemy.y, enemy.brute ? '#ffe66d' : '#ff2a83', enemy.brute ? 24 : 14, enemy.brute ? 230 : 180);
          score += enemy.brute ? 250 : 100;
          waveKills++;
          if (Math.random() < 0.08) {
            pickups.push({ x: enemy.x, y: enemy.y, radius: 8, life: 8, pulse: 0 });
          }
          enemies.splice(i, 1);
          shake = enemy.brute ? 8 : 4;
          updateHud();
          break;
        }
      }
    }

    if (!enemies[i]) continue;
    if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.radius + player.radius) {
      if (player.invincible <= 0) {
        player.health -= enemy.brute ? 24 : 14;
        player.invincible = 0.75;
        addParticles(player.x, player.y, '#35f5ff', 18, 220);
        shake = 12;
        enemies.splice(i, 1);
        updateHud();
        if (player.health <= 0) endGame();
      }
    }
  }

  for (let i = pickups.length - 1; i >= 0; i--) {
    const pickup = pickups[i];
    pickup.life -= dt;
    pickup.pulse += dt * 5;
    if (Math.hypot(pickup.x - player.x, pickup.y - player.y) < pickup.radius + player.radius) {
      player.health = Math.min(100, player.health + 20);
      addParticles(pickup.x, pickup.y, '#35f5ff', 16, 140);
      pickups.splice(i, 1);
      updateHud();
    } else if (pickup.life <= 0) {
      pickups.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.96;
    particle.vy *= 0.96;
    particle.life -= dt;
    if (particle.life <= 0) particles.splice(i, 1);
  }

  if (waveKills >= waveTarget) {
    wave++;
    waveKills = 0;
    waveTarget = 8 + wave * 3;
    player.health = Math.min(100, player.health + 12);
    updateHud();
  }

  while (enemies.length < Math.min(3 + wave, 12) && Math.random() < 0.025 + wave * 0.008) {
    spawnEnemy();
  }

  shake *= 0.88;
}

function drawGrid() {
  ctx.save();
  ctx.strokeStyle = 'rgba(58, 79, 144, 0.13)';
  ctx.lineWidth = 1;
  const grid = 64;
  const offsetX = (player.x * 0.08) % grid;
  const offsetY = (player.y * 0.08) % grid;
  for (let x = -grid + offsetX; x < width + grid; x += grid) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
  }
  for (let y = -grid + offsetY; y < height + grid; y += grid) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(53, 245, 255, 0.025)';
  ctx.lineWidth = 12;
  ctx.strokeRect(120, 100, width - 240, height - 200);
  ctx.restore();
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  if (player.invincible > 0 && Math.floor(player.invincible * 12) % 2 === 0) ctx.globalAlpha = 0.35;

  ctx.shadowBlur = 18;
  ctx.shadowColor = '#35f5ff';
  ctx.fillStyle = '#bffcff';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-11, -12);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#182655';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-8, -8);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#35f5ff';
  ctx.fillRect(-17, -4, 8, 8);
  ctx.restore();
}

function drawEnemies() {
  for (const enemy of enemies) {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(enemy.angle);
    ctx.shadowBlur = 16;
    ctx.shadowColor = enemy.brute ? '#ffe66d' : '#ff2a83';
    ctx.strokeStyle = enemy.brute ? '#ffe66d' : '#ff4d96';
    ctx.fillStyle = enemy.brute ? 'rgba(255,230,109,.18)' : 'rgba(255,42,131,.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (enemy.brute) {
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        const r = enemy.radius;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath();
    } else {
      ctx.moveTo(enemy.radius, 0);
      ctx.lineTo(-enemy.radius * .8, enemy.radius * .75);
      ctx.lineTo(-enemy.radius * .35, 0);
      ctx.lineTo(-enemy.radius * .8, -enemy.radius * .75);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function draw() {
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  if (shake > 0.2) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);

  drawGrid();

  for (const bullet of bullets) {
    ctx.save();
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#35f5ff';
    ctx.strokeStyle = '#dfffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bullet.x, bullet.y);
    ctx.lineTo(bullet.x - bullet.vx * .018, bullet.y - bullet.vy * .018);
    ctx.stroke();
    ctx.restore();
  }

  for (const pickup of pickups) {
    ctx.save();
    ctx.translate(pickup.x, pickup.y);
    ctx.rotate(pickup.pulse);
    ctx.shadowBlur = 18;
    ctx.shadowColor = '#35f5ff';
    ctx.strokeStyle = '#35f5ff';
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.restore();
  }

  drawEnemies();
  if (player) drawPlayer();

  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function loop(time) {
  if (!running) {
    draw();
    return;
  }
  const dt = Math.min((time - lastTime) / 1000, 0.033);
  lastTime = time;
  update(dt);
  draw();
  if (running) requestAnimationFrame(loop);
}

window.addEventListener('resize', () => {
  resize();
  if (player) {
    player.x = Math.max(player.radius, Math.min(width - player.radius, player.x));
    player.y = Math.max(player.radius, Math.min(height - player.radius, player.y));
  }
  draw();
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if ((key === 'enter') && !running) startGame();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('mousemove', (event) => {
  mouse.x = event.clientX;
  mouse.y = event.clientY;
});
window.addEventListener('mousedown', () => { mouse.down = true; });
window.addEventListener('mouseup', () => { mouse.down = false; });
window.addEventListener('contextmenu', (event) => event.preventDefault());

document.getElementById('startButton').addEventListener('click', startGame);
document.getElementById('restartButton').addEventListener('click', startGame);

resize();
resetGame();
draw();
