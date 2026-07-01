// ===== Y2K SNAKE GAME - ULTIMATE EDITION =====
// Features: Particles, Neon Glow, Smooth Controls

// ===== DOM References =====
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const particleCanvas = document.getElementById('particleCanvas');
const pCtx = particleCanvas.getContext('2d');
const container = document.getElementById('gameContainer');
const scoreDisplay = document.getElementById('scoreDisplay');
const highScoreDisplay = document.getElementById('highScoreDisplay');
const finalScore = document.getElementById('finalScore');
const gameOverlay = document.getElementById('gameOverlay');
const restartBtn = document.getElementById('restartBtn');
const swipeHint = document.getElementById('swipeHint');

// ===== Game Constants =====
const GRID_SIZE = 20;
const TILE_SIZE = canvas.width / GRID_SIZE;

// ===== Game State =====
let snake = [];
let food = {};
let particles = [];
let direction = 'right';
let nextDirection = 'right';
let score = 0;
let highScore = parseInt(localStorage.getItem('y2kSnakeHigh')) || 0;
let gameRunning = false;
let gameLoop = null;
let gameSpeed = 130;
let isPaused = false;
let frameCount = 0;

// ===== Touch/Swipe State =====
let touchStartX = 0;
let touchStartY = 0;
let touchEndX = 0;
let touchEndY = 0;
let isSwiping = false;
let swipeThreshold = 20;

// ===== Y2K Color Palette =====
const COLORS = {
    snakeHead: '#FF2D95',
    snakeBody: ['#B026FF', '#00D4FF', '#39FF14', '#FFE600', '#FF6B00'],
    food: '#FF2D95',
    foodGlow: 'rgba(255, 45, 149, 0.6)',
    grid: 'rgba(176, 38, 255, 0.06)',
    bg: '#050510'
};

// ===== Sound Effects =====
class SoundFX {
    constructor() {
        this.ctx = null;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            this.ctx = null;
        }
    }

    play(type) {
        if (!this.ctx) return;
        try {
            const now = this.ctx.currentTime;
            
            switch(type) {
                case 'move': {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.type = 'sine';
                    osc.frequency.value = 400 + Math.random() * 200;
                    gain.gain.setValueAtTime(0.04, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
                    osc.start(now);
                    osc.stop(now + 0.03);
                    break;
                }
                case 'eat': {
                    const notes = [523, 659, 784];
                    notes.forEach((freq, i) => {
                        const osc = this.ctx.createOscillator();
                        const gain = this.ctx.createGain();
                        osc.connect(gain);
                        gain.connect(this.ctx.destination);
                        osc.type = 'sine';
                        osc.frequency.value = freq;
                        gain.gain.setValueAtTime(0.05, now + i * 0.06);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.08);
                        osc.start(now + i * 0.06);
                        osc.stop(now + i * 0.06 + 0.08);
                    });
                    break;
                }
                case 'gameover': {
                    [400, 300, 200].forEach((freq, i) => {
                        const osc = this.ctx.createOscillator();
                        const gain = this.ctx.createGain();
                        osc.connect(gain);
                        gain.connect(this.ctx.destination);
                        osc.type = 'sawtooth';
                        osc.frequency.value = freq;
                        gain.gain.setValueAtTime(0.04, now + i * 0.1);
                        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.15);
                        osc.start(now + i * 0.1);
                        osc.stop(now + i * 0.1 + 0.15);
                    });
                    break;
                }
            }
        } catch (e) { /* silent fail */ }
    }
}

const sound = new SoundFX();

// ===== High Score =====
highScoreDisplay.textContent = highScore;

// ===== Particle System =====
function createParticles(x, y, count, color, speed) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const velocity = 1 + Math.random() * speed;
        particles.push({
            x: x,
            y: y,
            vx: Math.cos(angle) * velocity,
            vy: Math.sin(angle) * velocity,
            life: 1,
            decay: 0.01 + Math.random() * 0.02,
            size: 2 + Math.random() * 4,
            color: color
        });
    }
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.98;
        p.vy *= 0.98;
        p.life -= p.decay;
        if (p.life <= 0) {
            particles.splice(i, 1);
        }
    }
}

function drawParticles() {
    pCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
    for (const p of particles) {
        pCtx.globalAlpha = p.life;
        pCtx.shadowColor = p.color;
        pCtx.shadowBlur = 15;
        pCtx.fillStyle = p.color;
        pCtx.fillRect(p.x - p.size/2, p.y - p.size/2, p.size, p.size);
    }
    pCtx.globalAlpha = 1;
    pCtx.shadowBlur = 0;
}

// ===== Initialization =====
function initGame() {
    const startX = Math.floor(GRID_SIZE / 2);
    const startY = Math.floor(GRID_SIZE / 2);
    snake = [
        {x: startX, y: startY},
        {x: startX - 1, y: startY},
        {x: startX - 2, y: startY}
    ];
    direction = 'right';
    nextDirection = 'right';
    score = 0;
    gameSpeed = 130;
    particles = [];
    updateScore();
    generateFood();
    gameRunning = true;
    isPaused = false;
    gameOverlay.classList.remove('show');
    swipeHint.style.opacity = '0.7';
}

function generateFood() {
    let newFood;
    let attempts = 0;
    do {
        newFood = {
            x: Math.floor(Math.random() * GRID_SIZE),
            y: Math.floor(Math.random() * GRID_SIZE)
        };
        attempts++;
    } while (isOnSnake(newFood.x, newFood.y) && attempts < 100);
    food = newFood;
    // Spawn particles at food position
    const fx = food.x * TILE_SIZE + TILE_SIZE/2;
    const fy = food.y * TILE_SIZE + TILE_SIZE/2;
    createParticles(fx, fy, 15, '#FF2D95', 3);
}

function isOnSnake(x, y) {
    return snake.some(segment => segment.x === x && segment.y === y);
}

function updateScore() {
    scoreDisplay.textContent = score;
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('y2kSnakeHigh', String(highScore));
        highScoreDisplay.textContent = highScore;
    }
}

// ===== Game Logic =====
function moveSnake() {
    if (!gameRunning || isPaused) return;

    frameCount++;
    direction = nextDirection;

    const head = {...snake[0]};
    switch(direction) {
        case 'up': head.y--; break;
        case 'down': head.y++; break;
        case 'left': head.x--; break;
        case 'right': head.x++; break;
    }

    // Wall wrapping with particle effect
    let wrapped = false;
    if (head.x < 0) { head.x = GRID_SIZE - 1; wrapped = true; }
    if (head.x >= GRID_SIZE) { head.x = 0; wrapped = true; }
    if (head.y < 0) { head.y = GRID_SIZE - 1; wrapped = true; }
    if (head.y >= GRID_SIZE) { head.y = 0; wrapped = true; }
    
    if (wrapped) {
        createParticles(
            head.x * TILE_SIZE + TILE_SIZE/2,
            head.y * TILE_SIZE + TILE_SIZE/2,
            8, '#00D4FF', 2
        );
    }

    const isEating = head.x === food.x && head.y === food.y;

    let newSnake = [head, ...snake];
    if (!isEating) {
        newSnake.pop();
    }

    const headCollision = newSnake.slice(1).some(seg => seg.x === head.x && seg.y === head.y);
    if (headCollision) {
        // Explosion particles
        for (const seg of snake) {
            const sx = seg.x * TILE_SIZE + TILE_SIZE/2;
            const sy = seg.y * TILE_SIZE + TILE_SIZE/2;
            createParticles(sx, sy, 5, '#FF2D95', 4);
        }
        gameOver();
        return;
    }

    snake = newSnake;

    if (isEating) {
        sound.play('eat');
        score++;
        updateScore();
        // Food particles
        const fx = food.x * TILE_SIZE + TILE_SIZE/2;
        const fy = food.y * TILE_SIZE + TILE_SIZE/2;
        createParticles(fx, fy, 30, '#FFE600', 5);
        createParticles(fx, fy, 20, '#FF2D95', 4);
        
        generateFood();
        if (gameSpeed > 70) {
            gameSpeed -= 2;
            resetGameLoop();
        }
        swipeHint.style.opacity = '0.1';
        setTimeout(() => { swipeHint.style.opacity = '0.6'; }, 300);
    } else if (frameCount % 2 === 0) {
        // Trail particles
        const tail = snake[snake.length - 1];
        if (tail) {
            const tx = tail.x * TILE_SIZE + TILE_SIZE/2;
            const ty = tail.y * TILE_SIZE + TILE_SIZE/2;
            const colors = ['#B026FF', '#00D4FF', '#39FF14', '#FFE600'];
            createParticles(tx, ty, 1, colors[Math.floor(Math.random() * colors.length)], 1);
        }
    }

    drawCanvas();
}

// ===== Game Loop =====
function resetGameLoop() {
    if (gameLoop) {
        clearInterval(gameLoop);
        gameLoop = null;
    }
    if (gameRunning) {
        gameLoop = setInterval(moveSnake, gameSpeed);
    }
}

// ===== Drawing =====
function drawCanvas() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw background with subtle gradient
    const grad = ctx.createRadialGradient(200, 200, 0, 200, 200, 250);
    grad.addColorStop(0, '#0A0A1A');
    grad.addColorStop(1, '#050510');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    drawGrid();
    drawFood();
    drawSnake();
    updateParticles();
    drawParticles();
}

function drawGrid() {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID_SIZE; i++) {
        ctx.beginPath();
        ctx.moveTo(i * TILE_SIZE, 0);
        ctx.lineTo(i * TILE_SIZE, canvas.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i * TILE_SIZE);
        ctx.lineTo(canvas.width, i * TILE_SIZE);
        ctx.stroke();
    }
}

function drawSnake() {
    snake.forEach((segment, index) => {
        const x = segment.x * TILE_SIZE;
        const y = segment.y * TILE_SIZE;
        const padding = index === 0 ? 1 : 2;
        const radius = 4;

        // Glow for head
        if (index === 0) {
            ctx.shadowColor = COLORS.snakeHead;
            ctx.shadowBlur = 30;
            // Outer glow ring
            ctx.beginPath();
            ctx.arc(x + TILE_SIZE/2, y + TILE_SIZE/2, TILE_SIZE/2 + 4, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 45, 149, 0.05)';
            ctx.fill();
        } else {
            ctx.shadowColor = 'transparent';
            ctx.shadowBlur = 0;
        }

        let color;
        if (index === 0) {
            color = COLORS.snakeHead;
        } else {
            const colorIndex = (index - 1) % COLORS.snakeBody.length;
            color = COLORS.snakeBody[colorIndex];
        }

        const rx = x + padding;
        const ry = y + padding;
        const rw = TILE_SIZE - padding * 2;
        const rh = TILE_SIZE - padding * 2;

        // Rounded rect
        ctx.beginPath();
        ctx.moveTo(rx + radius, ry);
        ctx.lineTo(rx + rw - radius, ry);
        ctx.quadraticCurveTo(rx + rw, ry, rx + rw, ry + radius);
        ctx.lineTo(rx + rw, ry + rh - radius);
        ctx.quadraticCurveTo(rx + rw, ry + rh, rx + rw - radius, ry + rh);
        ctx.lineTo(rx + radius, ry + rh);
        ctx.quadraticCurveTo(rx, ry + rh, rx, ry + rh - radius);
        ctx.lineTo(rx, ry + radius);
        ctx.quadraticCurveTo(rx, ry, rx + radius, ry);
        ctx.closePath();

        ctx.fillStyle = color;
        ctx.fill();

        // Inner highlight
        if (index !== 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.05)';
            ctx.fillRect(rx + 3, ry + 2, rw - 6, 3);
        }

        // Eyes on head
        if (index === 0) {
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#FFFFFF';
            let ex1, ey1, ex2, ey2;
            const es = 3.5;
            const eyeOff = 4;
            switch(direction) {
                case 'up':
                    ex1 = x + 5; ey1 = y + 5; ex2 = x + 12; ey2 = y + 5; break;
                case 'down':
                    ex1 = x + 5; ey1 = y + 12; ex2 = x + 12; ey2 = y + 12; break;
                case 'left':
                    ex1 = x + 5; ey1 = y + 5; ex2 = x + 5; ey2 = y + 12; break;
                case 'right':
                    ex1 = x + 12; ey1 = y + 5; ex2 = x + 12; ey2 = y + 12; break;
            }
            // Eye whites
            ctx.beginPath();
            ctx.arc(ex1, ey1, es, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(ex2, ey2, es, 0, Math.PI * 2);
            ctx.fill();
            // Pupils
            ctx.fillStyle = '#0A0A1A';
            const pOff = 2;
            let dx1 = 0, dy1 = 0, dx2 = 0, dy2 = 0;
            switch(direction) {
                case 'up': dy1 = -pOff; dy2 = -pOff; break;
                case 'down': dy1 = pOff; dy2 = pOff; break;
                case 'left': dx1 = -pOff; dx2 = -pOff; break;
                case 'right': dx1 = pOff; dx2 = pOff; break;
            }
            ctx.beginPath();
            ctx.arc(ex1 + dx1, ey1 + dy1, 1.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(ex2 + dx2, ey2 + dy2, 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    ctx.shadowBlur = 0;
}

function drawFood() {
    const x = food.x * TILE_SIZE;
    const y = food.y * TILE_SIZE;
    const centerX = x + TILE_SIZE / 2;
    const centerY = y + TILE_SIZE / 2;
    const radius = TILE_SIZE / 2 - 3;

    // Glow
    const glow = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius * 3);
    glow.addColorStop(0, 'rgba(255, 45, 149, 0.2)');
    glow.addColorStop(0.5, 'rgba(255, 45, 149, 0.05)');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 3, 0, Math.PI * 2);
    ctx.fill();

    // Food body (glowing diamond/heart)
    ctx.shadowColor = COLORS.food;
    ctx.shadowBlur = 35;
    ctx.fillStyle = COLORS.food;
    ctx.beginPath();
    // Diamond shape
    ctx.moveTo(centerX, centerY - radius);
    ctx.lineTo(centerX + radius, centerY);
    ctx.lineTo(centerX, centerY + radius);
    ctx.lineTo(centerX - radius, centerY);
    ctx.closePath();
    ctx.fill();

    // Inner glow
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.beginPath();
    ctx.moveTo(centerX, centerY - radius * 0.4);
    ctx.lineTo(centerX + radius * 0.4, centerY);
    ctx.lineTo(centerX, centerY + radius * 0.4);
    ctx.lineTo(centerX - radius * 0.4, centerY);
    ctx.closePath();
    ctx.fill();

    // Pulse animation
    const pulse = 0.8 + 0.2 * Math.sin(Date.now() / 300);
    ctx.shadowColor = COLORS.food;
    ctx.shadowBlur = 20 * pulse;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius * 1.3 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;
}

// ===== Game Over =====
function gameOver() {
    gameRunning = false;
    if (gameLoop) {
        clearInterval(gameLoop);
        gameLoop = null;
    }
    sound.play('gameover');
    finalScore.textContent = score;
    gameOverlay.classList.add('show');
    swipeHint.style.opacity = '0';
    
    // Final burst of particles
    for (let i = 0; i < 5; i++) {
        setTimeout(() => {
            const x = Math.random() * canvas.width;
            const y = Math.random() * canvas.height;
            const colors = ['#FF2D95', '#B026FF', '#00D4FF', '#FFE600', '#39FF14'];
            createParticles(x, y, 10, colors[i % colors.length], 5);
        }, i * 100);
    }
    
    drawCanvas();
}

// ===== Direction Control =====
function setDirection(newDir) {
    if (!gameRunning) return;
    const opposites = {up: 'down', down: 'up', left: 'right', right: 'left'};
    if (newDir !== opposites[direction]) {
        nextDirection = newDir;
        // Small particle burst on direction change
        if (snake.length > 0) {
            const head = snake[0];
            const hx = head.x * TILE_SIZE + TILE_SIZE/2;
            const hy = head.y * TILE_SIZE + TILE_SIZE/2;
            createParticles(hx, hy, 2, '#00D4FF', 1.5);
        }
    }
}

// =============================================
// ===== EVENT LISTENERS =====
// =============================================

// ===== 1. KEYBOARD =====
document.addEventListener('keydown', (e) => {
    const keyMap = {
        'ArrowUp': 'up', 'ArrowDown': 'down', 'ArrowLeft': 'left', 'ArrowRight': 'right',
        'w': 'up', 'W': 'up', 's': 'down', 'S': 'down',
        'a': 'left', 'A': 'left', 'd': 'right', 'D': 'right'
    };
    if (keyMap[e.key]) {
        e.preventDefault();
        setDirection(keyMap[e.key]);
        swipeHint.style.opacity = '0.1';
        setTimeout(() => { swipeHint.style.opacity = '0.5'; }, 2000);
    }
    if (e.key === ' ' || e.key === 'Space') {
        e.preventDefault();
        if (!gameRunning && gameOverlay.classList.contains('show')) {
            restartGame();
        }
    }
});

// ===== 2. TOUCH (Swipe) =====
container.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    isSwiping = true;
    swipeHint.style.opacity = '0.1';
    setTimeout(() => { swipeHint.style.opacity = '0.5'; }, 2000);
}, { passive: false });

container.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (!isSwiping) return;
    const touch = e.touches[0];
    touchEndX = touch.clientX;
    touchEndY = touch.clientY;
}, { passive: false });

container.addEventListener('touchend', (e) => {
    e.preventDefault();
    if (!isSwiping) return;
    isSwiping = false;

    const deltaX = touchEndX - touchStartX;
    const deltaY = touchEndY - touchStartY;

    if (Math.abs(deltaX) < swipeThreshold && Math.abs(deltaY) < swipeThreshold) {
        return;
    }

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
        setDirection(deltaX > 0 ? 'right' : 'left');
    } else {
        setDirection(deltaY > 0 ? 'down' : 'up');
    }

    if (navigator.vibrate) navigator.vibrate(8);
    
    touchStartX = 0; touchStartY = 0; touchEndX = 0; touchEndY = 0;
}, { passive: false });

// ===== 3. MOUSE (Drag) =====
let mouseDownX = 0, mouseDownY = 0, isMouseDown = false;

container.addEventListener('mousedown', (e) => {
    e.preventDefault();
    mouseDownX = e.clientX;
    mouseDownY = e.clientY;
    isMouseDown = true;
});

container.addEventListener('mouseup', (e) => {
    e.preventDefault();
    if (!isMouseDown) return;
    isMouseDown = false;
    
    const deltaX = e.clientX - mouseDownX;
    const deltaY = e.clientY - mouseDownY;
    
    if (Math.abs(deltaX) < 10 && Math.abs(deltaY) < 10) return;
    
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
        setDirection(deltaX > 0 ? 'right' : 'left');
    } else {
        setDirection(deltaY > 0 ? 'down' : 'up');
    }
});

// ===== 4. RESTART =====
function restartGame() {
    if (gameLoop) {
        clearInterval(gameLoop);
        gameLoop = null;
    }
    initGame();
    resetGameLoop();
    drawCanvas();
    swipeHint.style.opacity = '0.6';
}

restartBtn.addEventListener('click', restartGame);
restartBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    restartGame();
});

// ===== 5. PAUSE ON TAB BLUR =====
document.addEventListener('visibilitychange', () => {
    if (document.hidden && gameRunning) {
        isPaused = true;
    } else if (!document.hidden && gameRunning) {
        isPaused = false;
    }
});

// ===== 6. PREVENT SCROLLING =====
document.addEventListener('touchmove', (e) => {
    if (e.target.closest('.game-wrapper')) {
        e.preventDefault();
    }
}, { passive: false });

// ===== 7. WINDOW RESIZE =====
let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        if (gameRunning) drawCanvas();
    }, 100);
});

// =============================================
// ===== START THE GAME! =====
// =============================================

initGame();
resetGameLoop();
drawCanvas();

console.log('🐍 Y2K SNAKE • ULTIMATE EDITION');
console.log('🎮 Controls:');
console.log('   ⌨️  Arrow Keys / WASD');
console.log('   🖱️  Click & drag on game area');
console.log('   📱  Swipe on game area');
console.log('   🔄  Spacebar to restart');
console.log('✨ Featuring: Particles, Glow, and Neon!');