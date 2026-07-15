/**
 * Neon Runner - A fast-paced endless runner game
 * Pure vanilla JavaScript, no dependencies
 */

// ============================================
// AUDIO SYSTEM - Web Audio API
// ============================================
class AudioSystem {
    constructor() {
        this.audioContext = null;
        this.initialized = false;
    }

    init() {
        if (this.initialized) return;
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not supported');
        }
    }

    playTone(frequency, duration, type = 'sine', volume = 0.3) {
        if (!this.initialized || !this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = type;
        
        gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    playJump() {
        this.playTone(400, 0.15, 'square', 0.2);
        setTimeout(() => this.playTone(600, 0.1, 'square', 0.15), 50);
    }

    playFastFall() {
        this.playTone(300, 0.1, 'sawtooth', 0.15);
    }

    playCollision() {
        this.playTone(150, 0.3, 'sawtooth', 0.4);
        setTimeout(() => this.playTone(100, 0.4, 'sawtooth', 0.3), 100);
    }

    playScore() {
        this.playTone(800, 0.1, 'sine', 0.15);
        setTimeout(() => this.playTone(1200, 0.15, 'sine', 0.1), 80);
    }

    playNewRecord() {
        const notes = [523, 659, 784, 1047];
        notes.forEach((freq, i) => {
            setTimeout(() => this.playTone(freq, 0.2, 'sine', 0.2), i * 100);
        });
    }

    playButtonClick() {
        this.playTone(600, 0.05, 'sine', 0.1);
    }
}

// ============================================
// PARTICLE SYSTEM
// ============================================
class Particle {
    constructor(x, y, color, velocityX, velocityY, size, life) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.velocityX = velocityX;
        this.velocityY = velocityY;
        this.size = size;
        this.life = life;
        this.maxLife = life;
        this.alpha = 1;
    }

    update(deltaTime) {
        this.x += this.velocityX;
        this.y += this.velocityY;
        this.velocityY += 0.1; // gravity
        this.life -= deltaTime;
        this.alpha = this.life / this.maxLife;
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    isDead() {
        return this.life <= 0;
    }
}

class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, color, count = 10, spread = 5) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 3 + 2;
            const velocityX = Math.cos(angle) * speed;
            const velocityY = Math.sin(angle) * speed;
            const size = Math.random() * 4 + 2;
            const life = Math.random() * 500 + 500;
            this.particles.push(new Particle(x, y, color, velocityX, velocityY, size, life));
        }
    }

    emitTrail(x, y, color) {
        const velocityX = (Math.random() - 0.5) * 2;
        const velocityY = Math.random() * 2;
        const size = Math.random() * 3 + 1;
        const life = 300;
        this.particles.push(new Particle(x, y, color, velocityX, velocityY, size, life));
    }

    update(deltaTime) {
        this.particles = this.particles.filter(p => {
            p.update(deltaTime);
            return !p.isDead();
        });
    }

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
    }

    clear() {
        this.particles = [];
    }
}

// ============================================
// OBSTACLE CLASS
// ============================================
class Obstacle {
    constructor(canvasWidth, canvasHeight, difficulty) {
        this.width = 30 + Math.random() * 30;
        this.height = 40 + Math.random() * 60;
        this.x = canvasWidth;
        
        // Randomly choose ground or air obstacle
        if (Math.random() > 0.7 && difficulty > 0.5) {
            // Air obstacle
            this.y = canvasHeight - 150 - Math.random() * 100;
            this.isAir = true;
        } else {
            // Ground obstacle
            this.y = canvasHeight - this.height - 50;
            this.isAir = false;
        }
        
        this.speed = 200 + difficulty * 150;
        this.color = '#ff0044';
        this.passed = false;
        this.rotation = 0;
        this.rotationSpeed = (Math.random() - 0.5) * 4;
    }

    update(deltaTime) {
        this.x -= this.speed * deltaTime;
        this.rotation += this.rotationSpeed * deltaTime;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.rotate(this.rotation);
        
        // Glow effect
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 20;
        
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
        
        // Inner highlight
        ctx.fillStyle = '#ff4466';
        ctx.fillRect(-this.width / 4, -this.height / 4, this.width / 2, this.height / 2);
        
        ctx.restore();
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }

    collidesWith(player) {
        return (
            player.x < this.x + this.width &&
            player.x + player.width > this.x &&
            player.y < this.y + this.height &&
            player.y + player.height > this.y
        );
    }
}

// ============================================
// PLAYER CLASS
// ============================================
class Player {
    constructor(canvasWidth, canvasHeight) {
        this.width = 40;
        this.height = 40;
        this.x = 100;
        this.y = canvasHeight - 150;
        this.velocityY = 0;
        this.gravity = 800;
        this.jumpForce = -450;
        this.fastFallMultiplier = 3;
        this.groundY = canvasHeight - 50 - this.height;
        this.isGrounded = true;
        this.color = '#00ffff';
        this.trailTimer = 0;
        this.squash = 1;
        this.stretch = 1;
    }

    jump() {
        if (this.isGrounded) {
            this.velocityY = this.jumpForce;
            this.isGrounded = false;
            this.stretch = 1.3;
            this.squash = 0.8;
        }
    }

    fastFall() {
        if (!this.isGrounded) {
            this.velocityY *= this.fastFallMultiplier;
        }
    }

    update(deltaTime, canvasHeight) {
        this.groundY = canvasHeight - 50 - this.height;
        
        // Apply gravity
        this.velocityY += this.gravity * deltaTime;
        this.y += this.velocityY * deltaTime;
        
        // Ground collision
        if (this.y >= this.groundY) {
            if (!this.isGrounded) {
                // Just landed
                this.squash = 1.3;
                this.stretch = 0.8;
            }
            this.y = this.groundY;
            this.velocityY = 0;
            this.isGrounded = true;
        } else {
            this.isGrounded = false;
        }
        
        // Restore shape
        this.squash += (1 - this.squash) * 10 * deltaTime;
        this.stretch += (1 - this.stretch) * 10 * deltaTime;
        
        // Emit trail particles
        this.trailTimer += deltaTime;
        if (this.trailTimer > 0.03) {
            this.trailTimer = 0;
        }
    }

    draw(ctx, particleSystem) {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
        ctx.scale(this.squash, this.stretch);
        
        // Glow effect
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 20;
        
        // Main body
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
        
        // Inner highlight
        ctx.fillStyle = '#66ffff';
        ctx.fillRect(-this.width / 4, -this.height / 4, this.width / 2, this.height / 2);
        
        // Eye
        ctx.fillStyle = '#fff';
        ctx.shadowBlur = 0;
        const eyeOffset = this.isGrounded ? 0 : -5;
        ctx.fillRect(this.width / 6, -this.height / 6 + eyeOffset, 10, 10);
        
        ctx.restore();
        
        // Emit trail
        if (!this.isGrounded) {
            particleSystem.emitTrail(this.x, this.y + this.height / 2, this.color);
        }
    }

    reset(canvasHeight) {
        this.y = canvasHeight - 150;
        this.velocityY = 0;
        this.isGrounded = false;
        this.squash = 1;
        this.stretch = 1;
    }
}

// ============================================
// BACKGROUND MANAGER
// ============================================
class BackgroundManager {
    constructor() {
        this.stars = [];
        this.gridOffset = 0;
        this.initializeStars();
    }

    initializeStars() {
        for (let i = 0; i < 100; i++) {
            this.stars.push({
                x: Math.random(),
                y: Math.random(),
                size: Math.random() * 2 + 0.5,
                brightness: Math.random()
            });
        }
    }

    update(deltaTime, speed) {
        this.gridOffset += speed * deltaTime * 0.5;
        if (this.gridOffset > 40) {
            this.gridOffset = 0;
        }
    }

    draw(ctx, canvasWidth, canvasHeight) {
        // Draw gradient background
        const gradient = ctx.createLinearGradient(0, 0, 0, canvasHeight);
        gradient.addColorStop(0, '#0a0a1f');
        gradient.addColorStop(1, '#1a0a2f');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        
        // Draw stars
        ctx.fillStyle = '#fff';
        this.stars.forEach(star => {
            ctx.globalAlpha = 0.5 + star.brightness * 0.5;
            ctx.beginPath();
            ctx.arc(star.x * canvasWidth, star.y * canvasHeight * 0.7, star.size, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;
        
        // Draw retro grid
        ctx.strokeStyle = 'rgba(0, 255, 255, 0.2)';
        ctx.lineWidth = 1;
        
        // Vertical lines
        const verticalSpacing = 40;
        const offsetVertical = this.gridOffset % verticalSpacing;
        for (let x = -offsetVertical; x < canvasWidth; x += verticalSpacing) {
            ctx.beginPath();
            ctx.moveTo(x, canvasHeight * 0.3);
            ctx.lineTo(x - (canvasWidth / 2 - x) * 2, canvasHeight);
            ctx.stroke();
        }
        
        // Horizontal lines
        for (let y = canvasHeight * 0.3; y < canvasHeight; y += 20) {
            const progress = (y - canvasHeight * 0.3) / (canvasHeight * 0.7);
            ctx.globalAlpha = progress * 0.3;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvasWidth, y);
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
        
        // Draw ground line
        ctx.strokeStyle = '#ff00ff';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#ff00ff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(0, canvasHeight - 50);
        ctx.lineTo(canvasWidth, canvasHeight - 50);
        ctx.stroke();
        ctx.shadowBlur = 0;
    }
}

// ============================================
// SCREEN SHAKE EFFECT
// ============================================
class ScreenShake {
    constructor() {
        this.intensity = 0;
        this.decay = 0.9;
    }

    trigger(intensity) {
        this.intensity = intensity;
    }

    update() {
        this.intensity *= this.decay;
        if (this.intensity < 0.5) {
            this.intensity = 0;
        }
    }

    apply(ctx) {
        if (this.intensity > 0) {
            const dx = (Math.random() - 0.5) * this.intensity;
            const dy = (Math.random() - 0.5) * this.intensity;
            ctx.translate(dx, dy);
        }
    }
}

// ============================================
// MAIN GAME CLASS
// ============================================
class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        
        this.audio = new AudioSystem();
        this.particleSystem = new ParticleSystem();
        this.background = new BackgroundManager();
        this.screenShake = new ScreenShake();
        
        this.player = null;
        this.obstacles = [];
        
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('neonRunnerHighScore')) || 0;
        this.gameSpeed = 200;
        this.difficulty = 0;
        this.obstacleTimer = 0;
        this.obstacleInterval = 1.5;
        
        this.gameState = 'title'; // title, playing, paused, gameover
        this.lastTime = 0;
        this.deltaTime = 0;
        
        this.isNewRecord = false;
        
        this.resizeCanvas();
        this.setupEventListeners();
        this.updateHighScoreDisplay();
        
        // Start the game loop
        requestAnimationFrame(t => this.gameLoop(t));
    }

    resizeCanvas() {
        this.canvas.width = window.innerWidth;
        this.canvas.height = window.innerHeight;
        
        if (this.player) {
            this.player.groundY = this.canvas.height - 50 - this.player.height;
        }
    }

    setupEventListeners() {
        // Window resize
        window.addEventListener('resize', () => this.resizeCanvas());
        
        // Keyboard controls
        document.addEventListener('keydown', e => this.handleKeyDown(e));
        document.addEventListener('keyup', e => this.handleKeyUp(e));
        
        // Touch controls
        this.canvas.addEventListener('touchstart', e => this.handleTouchStart(e), { passive: false });
        this.canvas.addEventListener('touchend', e => this.handleTouchEnd(e), { passive: false });
        
        // UI buttons
        document.getElementById('start-btn').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.startGame();
        });
        
        document.getElementById('instructions-btn').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.showScreen('instructions-screen');
        });
        
        document.getElementById('back-btn').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.showScreen('title-screen');
        });
        
        document.getElementById('pause-btn').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.pauseGame();
        });
        
        document.getElementById('resume-btn').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.resumeGame();
        });
        
        document.getElementById('restart-btn-pause').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.restartGame();
        });
        
        document.getElementById('quit-btn').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.quitToMenu();
        });
        
        document.getElementById('restart-btn').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.restartGame();
        });
        
        document.getElementById('menu-btn').addEventListener('click', () => {
            this.audio.playButtonClick();
            this.quitToMenu();
        });
    }

    handleKeyDown(e) {
        if (this.gameState !== 'playing') return;
        
        switch(e.code) {
            case 'ArrowUp':
            case 'KeyW':
            case 'Space':
                e.preventDefault();
                this.player.jump();
                this.audio.playJump();
                break;
            case 'ArrowDown':
            case 'KeyS':
                e.preventDefault();
                this.player.fastFall();
                this.audio.playFastFall();
                break;
            case 'KeyP':
            case 'Escape':
                e.preventDefault();
                this.pauseGame();
                break;
        }
    }

    handleKeyUp(e) {
        // Handle key release if needed
    }

    handleTouchStart(e) {
        e.preventDefault();
        if (this.gameState !== 'playing') return;
        
        const touch = e.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        const y = touch.clientY - rect.top;
        
        if (y < this.canvas.height / 2) {
            this.player.jump();
            this.audio.playJump();
        } else {
            this.player.fastFall();
            this.audio.playFastFall();
        }
    }

    handleTouchEnd(e) {
        e.preventDefault();
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
        
        if (screenId === 'title-screen' || screenId === 'instructions-screen') {
            document.getElementById('hud').classList.add('hidden');
        }
    }

    hideScreens() {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    }

    startGame() {
        this.audio.init();
        this.hideScreens();
        document.getElementById('hud').classList.remove('hidden');
        
        this.player = new Player(this.canvas.width, this.canvas.height);
        this.obstacles = [];
        this.particleSystem.clear();
        this.score = 0;
        this.gameSpeed = 200;
        this.difficulty = 0;
        this.obstacleTimer = 0;
        this.obstacleInterval = 1.5;
        this.isNewRecord = false;
        
        this.gameState = 'playing';
        this.updateScoreDisplay();
    }

    pauseGame() {
        if (this.gameState !== 'playing') return;
        this.gameState = 'paused';
        this.showScreen('pause-screen');
    }

    resumeGame() {
        if (this.gameState !== 'paused') return;
        this.hideScreens();
        this.gameState = 'playing';
        this.lastTime = performance.now();
    }

    restartGame() {
        this.startGame();
    }

    quitToMenu() {
        this.gameState = 'title';
        this.showScreen('title-screen');
        this.updateHighScoreDisplay();
    }

    gameOver() {
        this.gameState = 'gameover';
        this.audio.playCollision();
        this.screenShake.trigger(20);
        
        // Create explosion particles
        this.particleSystem.emit(
            this.player.x + this.player.width / 2,
            this.player.y + this.player.height / 2,
            this.player.color,
            30,
            10
        );
        
        // Check for new record
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('neonRunnerHighScore', this.highScore);
            this.isNewRecord = true;
            setTimeout(() => this.audio.playNewRecord(), 500);
        }
        
        // Update game over screen
        document.getElementById('final-score').textContent = Math.floor(this.score);
        document.getElementById('best-score').textContent = this.highScore;
        
        const newRecordEl = document.getElementById('new-record');
        if (this.isNewRecord) {
            newRecordEl.classList.remove('hidden');
        } else {
            newRecordEl.classList.add('hidden');
        }
        
        setTimeout(() => {
            this.showScreen('gameover-screen');
        }, 1000);
    }

    spawnObstacle() {
        this.obstacles.push(new Obstacle(this.canvas.width, this.canvas.height, this.difficulty));
    }

    update(deltaTime) {
        if (this.gameState !== 'playing') return;
        
        // Update difficulty and speed
        this.difficulty += deltaTime * 0.05;
        this.gameSpeed = 200 + this.difficulty * 100;
        
        // Update score
        this.score += deltaTime * 10;
        this.updateScoreDisplay();
        
        // Spawn obstacles
        this.obstacleTimer += deltaTime;
        const currentInterval = Math.max(0.5, this.obstacleInterval - this.difficulty * 0.1);
        if (this.obstacleTimer >= currentInterval) {
            this.obstacleTimer = 0;
            this.spawnObstacle();
        }
        
        // Update entities
        this.player.update(deltaTime, this.canvas.height);
        this.background.update(deltaTime, this.gameSpeed);
        this.screenShake.update();
        
        this.obstacles.forEach(obs => {
            obs.speed = this.gameSpeed;
            obs.update(deltaTime);
        });
        
        // Remove off-screen obstacles
        this.obstacles = this.obstacles.filter(obs => {
            if (obs.isOffScreen()) {
                return false;
            }
            return true;
        });
        
        // Check collisions
        this.obstacles.forEach(obs => {
            if (!obs.passed && obs.collidesWith(this.player)) {
                obs.passed = true;
                this.gameOver();
            }
        });
        
        // Update particles
        this.particleSystem.update(deltaTime);
        
        // Score sound every 100 points
        const scoreBucket = Math.floor(this.score / 100);
        const lastBucket = Math.floor((this.score - deltaTime * 10) / 100);
        if (scoreBucket > lastBucket && scoreBucket > 0) {
            this.audio.playScore();
        }
    }

    draw() {
        // Clear canvas
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Apply screen shake
        this.screenShake.apply(this.ctx);
        
        // Draw background
        this.background.draw(this.ctx, this.canvas.width, this.canvas.height);
        
        if (this.gameState === 'playing' || this.gameState === 'paused' || this.gameState === 'gameover') {
            // Draw obstacles
            this.obstacles.forEach(obs => obs.draw(this.ctx));
            
            // Draw player (if not game over or just happened)
            if (this.gameState !== 'gameover' || this.particleSystem.particles.length > 0) {
                this.player.draw(this.ctx, this.particleSystem);
            }
            
            // Draw particles
            this.particleSystem.draw(this.ctx);
        }
    }

    gameLoop(timestamp) {
        this.deltaTime = (timestamp - this.lastTime) / 1000;
        this.lastTime = timestamp;
        
        // Cap delta time to prevent huge jumps
        if (this.deltaTime > 0.1) {
            this.deltaTime = 0.1;
        }
        
        this.update(this.deltaTime);
        this.draw();
        
        requestAnimationFrame(t => this.gameLoop(t));
    }

    updateScoreDisplay() {
        document.getElementById('current-score').textContent = Math.floor(this.score);
    }

    updateHighScoreDisplay() {
        document.getElementById('title-high-score').textContent = this.highScore;
    }
}

// ============================================
// INITIALIZE GAME
// ============================================
window.addEventListener('load', () => {
    const game = new Game();
});
