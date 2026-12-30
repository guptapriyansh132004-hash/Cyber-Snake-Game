const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const CELL = 20;
const GRID = canvas.width / CELL;

let snake = [];
let food = {};
let direction = "right";
let nextDirection = "right";

let score = 0;
let highScore = Number(localStorage.getItem("cyberSnakeHighScore")) || 0;
let foodCount = 0;
let level = 1;

let gameRunning = false;
let paused = false;
let gameStarted = false;

let gameLoop = null;
let soundEnabled = true;
let audioContext = null;

const speedSettings = {
  easy: 180,
  medium: 130,
  hard: 85
};

let gameSpeed = speedSettings.medium;

const scoreElement = document.getElementById("score");
const highScoreElement = document.getElementById("highScore");
const levelElement = document.getElementById("level");
const statusElement = document.getElementById("status");

const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const overlayIcon = document.getElementById("overlayIcon");
const startBtn = document.getElementById("startBtn");

highScoreElement.textContent = String(highScore).padStart(4, "0");

// ===== DRAW BACKGROUND =====

function drawBackground() {
  ctx.fillStyle = "#030811";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Neon grid
  ctx.strokeStyle = "#102033";
  ctx.lineWidth = 1;

  for (let x = 0; x <= canvas.width; x += CELL) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }

  for (let y = 0; y <= canvas.height; y += CELL) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Arena border
  ctx.strokeStyle = "#00f5d4";
  ctx.lineWidth = 3;
  ctx.shadowColor = "#00f5d4";
  ctx.shadowBlur = 12;
  ctx.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
  ctx.shadowBlur = 0;
}

// ===== DRAW SNAKE =====

function drawSnake() {
  snake.forEach((part, index) => {
    const x = part.x * CELL;
    const y = part.y * CELL;

    if (index === 0) {
      // Snake head
      ctx.fillStyle = "#b7fff5";
      ctx.shadowColor = "#00f5d4";
      ctx.shadowBlur = 20;

      ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);

      ctx.shadowBlur = 0;

      // Eyes
      ctx.fillStyle = "#07111b";

      if (direction === "right" || direction === "left") {
        ctx.fillRect(x + 6, y + 5, 3, 3);
        ctx.fillRect(x + 6, y + 12, 3, 3);
      } else {
        ctx.fillRect(x + 5, y + 6, 3, 3);
        ctx.fillRect(x + 12, y + 6, 3, 3);
      }

    } else {
      // Snake body
      const shade = Math.max(0.35, 1 - index * 0.015);

      ctx.fillStyle = `rgba(0,245,212,${shade})`;
      ctx.shadowColor = "#00f5d4";
      ctx.shadowBlur = 8;

      ctx.fillRect(x + 2, y + 2, CELL - 4, CELL - 4);
      ctx.shadowBlur = 0;
    }
  });
}

// ===== DRAW FOOD =====

function drawFood() {
  const x = food.x * CELL + CELL / 2;
  const y = food.y * CELL + CELL / 2;

  ctx.fillStyle = "#ff3df2";
  ctx.shadowColor = "#ff3df2";
  ctx.shadowBlur = 20;

  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x - 2, y - 2, 2, 0, Math.PI * 2);
  ctx.fill();
}

// ===== INITIALIZE GAME =====

function initializeGame() {
  snake = [
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 }
  ];

  direction = "right";
  nextDirection = "right";

  score = 0;
  foodCount = 0;
  level = 1;

  gameSpeed = speedSettings[document.getElementById("difficulty").value];

  createFood();
  updateStats();
  drawGame();
}

// ===== FOOD GENERATION =====

function createFood() {
  let newFood;

  do {
    newFood = {
      x: Math.floor(Math.random() * GRID),
      y: Math.floor(Math.random() * GRID)
    };
  } while (
    snake.some(part => part.x === newFood.x && part.y === newFood.y)
  );

  food = newFood;
}

// ===== UPDATE GAME =====

function updateGame() {
  direction = nextDirection;

  const head = { ...snake[0] };

  if (direction === "up") head.y--;
  if (direction === "down") head.y++;
  if (direction === "left") head.x--;
  if (direction === "right") head.x++;

  // Wall collision
  if (
    head.x < 0 ||
    head.y < 0 ||
    head.x >= GRID ||
    head.y >= GRID
  ) {
    gameOver();
    return;
  }

  const eating = head.x === food.x && head.y === food.y;

  // Tail moves away if not eating, so allow entering its old position.
  const bodyToCheck = eating ? snake : snake.slice(0, -1);

  // Self collision
  if (bodyToCheck.some(part => part.x === head.x && part.y === head.y)) {
    gameOver();
    return;
  }

  snake.unshift(head);

  if (eating) {
    score += 10;
    foodCount++;

    playSound(650, 0.08);

    createFood();

    // Every 10 food items: level up
    if (foodCount % 10 === 0) {
      level++;
      gameSpeed = Math.max(45, gameSpeed - 12);
      playSound(900, 0.15);
      restartLoop();
    }

    updateStats();

  } else {
    snake.pop();
  }

  drawGame();
}

// ===== GAME RENDER =====

function drawGame() {
  drawBackground();
  drawFood();
  drawSnake();
}

// ===== START GAME =====

function startGame() {
  clearInterval(gameLoop);

  initializeGame();

  gameRunning = true;
  paused = false;
  gameStarted = true;

  overlay.classList.add("hidden");

  statusElement.textContent = "SYSTEM ACTIVE";

  document.getElementById("pauseBtn").textContent = "⏸ PAUSE GAME";

  runLoop();
}

// ===== GAME LOOP =====

function runLoop() {
  clearInterval(gameLoop);

  gameLoop = setInterval(() => {
    if (gameRunning && !paused) {
      updateGame();
    }
  }, gameSpeed);
}

function restartLoop() {
  clearInterval(gameLoop);
  runLoop();
}

// ===== GAME OVER =====

function gameOver() {
  gameRunning = false;
  paused = false;

  clearInterval(gameLoop);

  statusElement.textContent = "GAME OVER";

  if (score > highScore) {
    highScore = score;

    localStorage.setItem("cyberSnakeHighScore", highScore);

    highScoreElement.textContent = String(highScore).padStart(4, "0");
  }

  overlay.classList.remove("hidden");

  overlayIcon.textContent = "💀";
  overlayTitle.textContent = "GAME OVER";
  overlayText.textContent = `Final Score: ${score} | Level: ${level}`;

  startBtn.textContent = "🔄 PLAY AGAIN";
}

// ===== PAUSE / RESUME =====

function togglePause() {
  if (!gameStarted || !gameRunning) return;

  paused = !paused;

  if (paused) {
    statusElement.textContent = "GAME PAUSED";
    document.getElementById("pauseBtn").textContent = "▶ RESUME GAME";

    overlay.classList.remove("hidden");
    overlayIcon.textContent = "⏸";
    overlayTitle.textContent = "GAME PAUSED";
    overlayText.textContent = "Take a break. Your snake is waiting.";
    startBtn.textContent = "▶ RESUME";

  } else {
    statusElement.textContent = "SYSTEM ACTIVE";
    document.getElementById("pauseBtn").textContent = "⏸ PAUSE GAME";

    overlay.classList.add("hidden");
  }
}

// ===== STATS =====

function updateStats() {
  scoreElement.textContent = String(score).padStart(4, "0");
  levelElement.textContent = String(level).padStart(2, "0");

  const progress = (foodCount % 10) * 10;

  document.getElementById("missionBar").style.width = progress + "%";

  document.getElementById("missionText").textContent =
    `${foodCount % 10} / 10 food collected • Level ${level}`;
}

// ===== DIRECTION CONTROL =====

function changeDirection(newDirection) {
  if (!gameRunning || paused) return;

  // Prevent 180-degree reversal
  if (newDirection === "up" && direction !== "down") {
    nextDirection = "up";
  }

  if (newDirection === "down" && direction !== "up") {
    nextDirection = "down";
  }

  if (newDirection === "left" && direction !== "right") {
    nextDirection = "left";
  }

  if (newDirection === "right" && direction !== "left") {
    nextDirection = "right";
  }
}

// ===== KEYBOARD CONTROLS =====

document.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();

  if (
    ["arrowup", "arrowdown", "arrowleft", "arrowright", " "]
    .includes(key)
  ) {
    event.preventDefault();
  }

  if (key === "arrowup" || key === "w") changeDirection("up");
  if (key === "arrowdown" || key === "s") changeDirection("down");
  if (key === "arrowleft" || key === "a") changeDirection("left");
  if (key === "arrowright" || key === "d") changeDirection("right");

  if (key === " ") {
    togglePause();
  }
});

// ===== MOBILE CONTROLS =====

document.querySelectorAll(".mobile-controls button").forEach(button => {
  button.addEventListener("click", () => {
    changeDirection(button.dataset.dir);
  });
});

// Mobile swipe
let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener("touchstart", event => {
  touchStartX = event.changedTouches[0].screenX;
  touchStartY = event.changedTouches[0].screenY;
}, { passive: true });

canvas.addEventListener("touchend", event => {
  const dx = event.changedTouches[0].screenX - touchStartX;
  const dy = event.changedTouches[0].screenY - touchStartY;

  if (Math.abs(dx) > Math.abs(dy)) {
    changeDirection(dx > 0 ? "right" : "left");
  } else {
    changeDirection(dy > 0 ? "down" : "up");
  }
}, { passive: true });

// ===== BUTTON EVENTS =====

startBtn.addEventListener("click", () => {
  if (paused) {
    togglePause();
  } else {
    startGame();
  }
});

document.getElementById("pauseBtn").addEventListener("click", togglePause);

document.getElementById("restartBtn").addEventListener("click", startGame);

document.getElementById("difficulty").addEventListener("change", () => {
  gameSpeed = speedSettings[document.getElementById("difficulty").value];

  if (gameRunning && !paused) {
    restartLoop();
  }
});

// ===== SOUND EFFECT =====

function playSound(frequency, duration) {
  if (!soundEnabled) return;

  try {
    audioContext = audioContext || new (window.AudioContext || window.webkitAudioContext)();

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = frequency;

    gain.gain.setValueAtTime(0.08, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);

  } catch (error) {
    console.log("Audio not supported.");
  }
}

document.getElementById("soundBtn").addEventListener("click", () => {
  soundEnabled = !soundEnabled;

  document.getElementById("soundBtn").textContent =
    soundEnabled ? "🔊 SOUND ON" : "🔇 SOUND OFF";
});

// ===== INITIAL SCREEN =====

initializeGame();