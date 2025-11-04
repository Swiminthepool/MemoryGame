import { initMeteorShower, randomDistance } from './meteorShower.js';
import { attachLeaderboardToMemoryGame } from './leaderboard.js';
import { enforceFinalFlipStyles } from './flipStyle.js';
import { GameTimer, formatTime } from './timer.js';

class MemoryGame {
    constructor() {
        this.cards = [];
        this.flippedCards = [];
        this.matchedIndices = [];
        this.score = 0;
        this.combo = 0;
        this.moves = 0;
        this.maxCombo = 0;
        this.selectedIndex = 0;

        // 状态控制
        this.isProcessing = false;
        this.isShowingCards = false;
        this.gameStarted = false;
        this.currentDifficulty = 'medium';
        this.currentCardType = 'auto';

        this.highScores = { easy: 0, medium: 0, hard: 0 };

        // 计时器抽离为独立模块
        this.timer = new GameTimer({ target: '#timer' });

        // 防重复绑定与并发保护
        this._listenersBound = false;
        this._newGameBusy = false;

        // 防重复初始化
        this._inited = false;
    }

    async init() {
        // 防止被重复 init
        if (this._inited) return;
        this._inited = true;

        await this.loadHighScores();
        this.setupEventListeners();
        initMeteorShower(); // 初始化流星雨
    }

    async loadHighScores() {
        for (let difficulty of ['easy', 'medium', 'hard']) {
            try {
                const response = await fetch(`/api/scores/${difficulty}`);
                if (!response.ok)
                    throw new Error(`HTTP ${response.status}`);
                const data = await response.json();
                const hs = typeof data?.high_score === 'number' ? data.high_score : 0;
                this.highScores[difficulty] = hs;
            } catch (error) {
                console.error('Error loading high scores:', error);
                this.highScores[difficulty] = 0;
            }
        }
        this.updateHighScoreDisplay();
    }

    updateHighScoreDisplay() {
        const elem = document.getElementById('highScore');
        if (elem) elem.textContent = this.highScores[this.currentDifficulty];
    }

    setupEventListeners() {
        // 避免重复绑定
        if (this._listenersBound) return;
        this._listenersBound = true;

        // 开始游戏按钮
        const startButton = document.getElementById('startButton');
        if (startButton) {
            startButton.addEventListener('click', () => {
                console.log('Start button clicked');
                this.startGame();
            });
        }

        // 退出登录按钮
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                if (confirm('确定要退出登录吗？')) {
                    try {
                        await fetch('/api/logout', { method: 'POST' });
                        window.location.href = '/login';
                    } catch (error) {
                        console.error('Logout error:', error);
                        alert('退出失败，请重试');
                    }
                }
            });
        }

        // 返回菜单按钮
        const backButton = document.getElementById('backToMenu');
        if (backButton) {
            backButton.addEventListener('click', () => this.backToWelcome());
        }

        // 难度选择按钮
        document.querySelectorAll('.btn-difficulty').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const newDifficulty = e.currentTarget.dataset.difficulty;

                if (newDifficulty === this.currentDifficulty) {
                    return;
                }

                document.querySelectorAll('.btn-difficulty').forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');

                this.currentDifficulty = newDifficulty;
                this.updateHighScoreDisplay();
                // 同步刷新排行榜（避免在其它地方重复绑定）
                if (typeof this.updateLeaderboard === 'function') {
                    this.updateLeaderboard(this.currentDifficulty);
                }

                if (this.gameStarted) {
                    this.newGame();
                }
            });
        });

        // 卡牌类型选择按钮
        document.querySelectorAll('.btn-card-type').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const newType = e.currentTarget.dataset.type;

                if (newType === this.currentCardType) {
                    return;
                }

                document.querySelectorAll('.btn-card-type').forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');

                this.currentCardType = newType;

                if (this.gameStarted) {
                    this.newGame();
                }
            });
        });

        // 新游戏按钮
        const newGameBtn = document.getElementById('newGame');
        if (newGameBtn) {
            newGameBtn.addEventListener('click', () => this.newGame());
        }

        // 再玩一局按钮
        const playAgainBtn = document.getElementById('playAgain');
        if (playAgainBtn) {
            playAgainBtn.addEventListener('click', () => {
                document.getElementById('winModal').classList.remove('show');
                this.newGame();
            });
        }

        // 关闭胜利窗口按钮
        const closeWinBtn = document.getElementById('closeWin');
        if (closeWinBtn) {
            closeWinBtn.addEventListener('click', () => {
                document.getElementById('winModal').classList.remove('show');
            });
        }

        // 显示历史记录按钮
        const showScoreBtn = document.getElementById('showScoreBtn');
        if (showScoreBtn) {
            showScoreBtn.addEventListener('click', () => {
                this.showScoreModal();
            });
        }

        // 关闭历史记录按钮
        const closeScoresBtn = document.getElementById('closeScores');
        if (closeScoresBtn) {
            closeScoresBtn.addEventListener('click', () => {
                document.getElementById('scoreModal').classList.remove('show');
            });
        }

        // 历史记录标签切换
        document.querySelectorAll('.score-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.score-tab').forEach(t => t.classList.remove('active'));
                e.target.classList.add('active');
                this.loadScoresForDifficulty(e.target.dataset.difficulty);
            });
        });

        // 键盘控制
        document.addEventListener('keydown', (e) => {
            if (this.isProcessing || this.isShowingCards || !this.gameStarted) return;

            const cardElements = document.querySelectorAll('.card');
            const cols = parseInt(document.getElementById('gameBoard').getAttribute('data-cols'));

            switch(e.key) {
                case 'ArrowLeft':
                    e.preventDefault();
                    this.selectedIndex = Math.max(0, this.selectedIndex - 1);
                    this.updateSelection();
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    this.selectedIndex = Math.min(cardElements.length - 1, this.selectedIndex + 1);
                    this.updateSelection();
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    this.selectedIndex = Math.max(0, this.selectedIndex - cols);
                    this.updateSelection();
                    break;
                case 'ArrowDown':
                    e.preventDefault();
                    this.selectedIndex = Math.min(cardElements.length - 1, this.selectedIndex + cols);
                    this.updateSelection();
                    break;
                case ' ':
                case 'Enter':
                    e.preventDefault();
                    if (cardElements[this.selectedIndex]) {
                        this.flipCard(this.selectedIndex);
                    }
                    break;
            }
        });
    }

    updateSelection() {
        const cardElements = document.querySelectorAll('.card');
        cardElements.forEach((card, index) => {
            card.classList.toggle('selected', index === this.selectedIndex);
        });
    }

    // 开始游戏，切换界面
    startGame() {
        console.log('Starting game...');
        const welcomeScreen = document.getElementById('welcomeScreen');
        const gameScreen = document.getElementById('gameScreen');

        if (welcomeScreen && gameScreen) {
            welcomeScreen.style.display = 'none';
            gameScreen.style.display = 'block';

            this.updateDifficultyButtons();

            setTimeout(() => {
                console.log('Calling newGame...');
                this.newGame();
            }, 300);
        } else {
            console.error('Welcome or game screen not found');
        }
    }

    backToWelcome() {
        const welcomeScreen = document.getElementById('welcomeScreen');
        const gameScreen = document.getElementById('gameScreen');

        if (welcomeScreen && gameScreen) {
            gameScreen.style.display = 'none';
            welcomeScreen.style.display = 'flex';

            // 重新初始化流星雨
            initMeteorShower();

            this.gameStarted = false;
            this.isProcessing = false;
            this.timer.stop();
            this.timer.reset();
        }
    }

    // 更新难度按钮状态
    updateDifficultyButtons() {
        document.querySelectorAll('.btn-difficulty').forEach(btn => {
            if (btn.dataset.difficulty === this.currentDifficulty) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    // 开始新游戏
    async newGame() {
        // 并发保护，避免重复渲染导致展示异常
        if (this._newGameBusy) {
            console.warn('newGame is already running, ignored.');
            return;
        }
        this._newGameBusy = true;

        console.log('newGame called with difficulty:', this.currentDifficulty);

        try {
            this.updateDifficultyButtons();
            this.updateCardTypeButtons();

            const response = await fetch('/api/new_game', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    difficulty: this.currentDifficulty,
                    mode: this.currentCardType
                })
            });

            if (!response.ok) {
                throw new Error('Failed to start new game');
            }

            const data = await response.json();
            console.log('Game data received:', data);

            if (!data.cards || data.cards.length === 0) {
                throw new Error('Invalid game data received');
            }

            this.cards = data.cards;
            this.flippedCards = [];
            this.matchedIndices = [];
            this.score = 0;
            this.combo = 0;
            this.moves = 0;
            this.maxCombo = 0;
            this.isProcessing = false;
            this.gameStarted = false;

            this.renderBoard(data.rows, data.cols);
            this.updateUI();
            this.selectedIndex = 0;

            // 统一重置并在记忆展示结束后启动计时
            this.timer.stop();
            this.timer.reset();
            await this.showAllCards();
            this.gameStarted = true;
            this.timer.start();

            setTimeout(() => this.updateSelection(), 100);
        } catch (error) {
            console.error('Error starting new game:', error);
            alert('开始游戏失败，请重试');
        } finally {
            this._newGameBusy = false;
        }
    }

    updateCardTypeButtons() {
        document.querySelectorAll('.btn-card-type').forEach(btn => {
            if (btn.dataset.type === this.currentCardType) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }

    // 展示所有卡牌以供记忆
    async showAllCards() {
        this.isShowingCards = true;

        const cardElements = document.querySelectorAll('.card');
        if (!cardElements.length) {
            this.isShowingCards = false;
            return;
        }
        cardElements.forEach(card => card.classList.add('flipped'));

        await new Promise(resolve => setTimeout(resolve, 2000));

        cardElements.forEach(card => card.classList.remove('flipped'));

        await new Promise(resolve => setTimeout(resolve, 600));

        this.isShowingCards = false;
    }

    // 渲染结算游戏板
    renderBoard(rows, cols) {
        const board = document.getElementById('gameBoard');
        board.setAttribute('data-cols', String(cols));
        board.style.setProperty('--cols', String(cols));
        const minPx = cols >= 6 ? 84 : (cols === 4 ? 110 : 120);
        board.style.setProperty('--card-min', `${minPx}px`);
        const maxW = cols >= 6 ? 1120 : (cols === 4 ? 960 : 880);
        board.style.setProperty('--board-max-w', `${maxW}px`);
        board.innerHTML = '';

        this.cards.forEach((card, index) => {
            const cardElement = document.createElement('div');
            cardElement.className = 'card';
            cardElement.dataset.index = index;

            let backContent = '';
            let backClass = 'card-back';

            if (card.type === 'word') {
                backContent = card.content;
                backClass += ' word-content';
            } else if (card.type === 'image') {
                backContent = `<img src="/static/images/cards/${card.content}" alt="card" draggable="false" loading="lazy">`;
            } else {
                // emoji 或其它
                backContent = card.content;
            }

            cardElement.innerHTML = `
                <div class="card-inner">
                    <div class="card-front">?</div>
                    <div class="${backClass}">${backContent}</div>
                </div>
            `;
            cardElement.addEventListener('click', () => this.flipCard(index));
            board.appendChild(cardElement);
        });
    }

    // 翻转卡牌逻辑
    async flipCard(index) {
        if (this.isProcessing || this.isShowingCards || !this.gameStarted) {
            return;
        }

        if (this.matchedIndices.includes(index) || this.flippedCards.includes(index)) {
            return;
        }

        const cardElement = document.querySelector(`.card[data-index="${index}"]`);
        if (!cardElement) return;

        cardElement.classList.add('flipped');
        this.flippedCards.push(index);

        if (this.flippedCards.length === 1) {
            return;
        }

        if (this.flippedCards.length === 2) {
            this.isProcessing = true;
            this.moves++;
            this.updateUI();

            const [index1, index2] = this.flippedCards;
            const card1 = this.cards[index1];
            const card2 = this.cards[index2];

            await new Promise(resolve => setTimeout(resolve, 400));

            if (card1.id === card2.id) {
                this.handleMatch(index1, index2);
            } else {
                await this.handleMismatch(index1, index2);
            }
        }
    }

    // 处理匹配成功
    handleMatch(index1, index2) {
        [index1, index2].forEach(i => {
            const card = document.querySelector(`.card[data-index="${i}"]`);
            if (card) card.classList.add('matched');
            if (!this.matchedIndices.includes(i)) {
                this.matchedIndices.push(i);
            }
        });

        this.combo++;
        if (this.combo > this.maxCombo) {
            this.maxCombo = this.combo;
        }
        const points = 10 + (this.combo - 1) * 5;
        this.score += points;

        this.showScoreAnimation(points);
        this.updateUI();

        this.flippedCards = [];
        this.isProcessing = false;

        if (this.matchedIndices.length === this.cards.length) {
            setTimeout(() => this.gameCompleted(), 500);
        }
    }

    // 处理匹配失败
    async handleMismatch(index1, index2) {
        this.combo = 0;
        this.updateUI();

        const card1 = document.querySelector(`.card[data-index="${index1}"]`);
        const card2 = document.querySelector(`.card[data-index="${index2}"]`);

        if (card1) card1.classList.add('mismatch');
        if (card2) card2.classList.add('mismatch');

        await new Promise(resolve => setTimeout(resolve, 500));

        if (card1) {
            card1.classList.remove('mismatch');
            card1.classList.remove('flipped');
        }
        if (card2) {
            card2.classList.remove('mismatch');
            card2.classList.remove('flipped');
        }

        this.flippedCards = [];
        this.isProcessing = false;
    }

    // 更新界面分数等信息
    updateUI() {
        const s = document.getElementById('score');
        const c = document.getElementById('combo');
        const m = document.getElementById('moves');
        if (s) s.textContent = this.score;
        if (c) c.textContent = this.combo;
        if (m) m.textContent = this.moves;

        const comboDisplay = document.querySelector('.combo-display');
        if (comboDisplay) {
            comboDisplay.classList.toggle('active', this.combo > 0);
        }
    }

    // 显示分数浮动动画
    showScoreAnimation(points) {
        const scoreElement = document.getElementById('score');
        if (!scoreElement) return;

        const animation = document.createElement('div');
        animation.className = 'score-float';
        animation.textContent = `+${points}`;

        scoreElement.parentElement.style.position = 'relative';
        scoreElement.parentElement.appendChild(animation);

        setTimeout(() => animation.remove(), 1000);
    }

    // 游戏完成处理
    async gameCompleted() {
        this.timer.stop();
        await this.saveScore();
        this.showWinModal();
    }

    // 保存分数到服务器
    async saveScore() {
        try {
            await fetch('/api/save_score', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    difficulty: this.currentDifficulty,
                    score: this.score,
                    moves: this.moves,
                    max_combo: this.maxCombo,
                    time_used: this.timer.getElapsedSeconds()
                })
            });
            await this.loadHighScores();
        } catch (error) {
            console.error('Error saving score:', error);
        }
    }

    // 显示胜利模态框
    showWinModal() {
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('finalMoves').textContent = this.moves;
        document.getElementById('maxCombo').textContent = this.maxCombo;
        const ft = document.getElementById('finalTime');
        if (ft) ft.textContent = formatTime(this.timer.getElapsedSeconds());
        document.getElementById('winModal').classList.add('show');
    }

    // 显示分数模态框
    async showScoreModal() {
        const modal = document.getElementById('scoreModal');
        if (!modal) return;

        modal.classList.add('show');
        await this.loadScoresForDifficulty(this.currentDifficulty);

        document.querySelectorAll('.score-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.difficulty === this.currentDifficulty);
        });
    }

    // 加载指定难度的分数记录
    async loadScoresForDifficulty(difficulty) {
        const scoresTable = document.getElementById('scoresTable');
        if (!scoresTable) return;

        let scores = [];
        try {
            const response = await fetch(`/api/scores/${difficulty}`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            scores = Array.isArray(data?.scores) ? data.scores : [];
        } catch (error) {
            console.error('Error loading scores:', error);
            scores = [];
        }

        if (scores.length === 0) {
            scoresTable.innerHTML = `
                <div class="score-item">
                    <span class="score-details">暂无记录</span>
                </div>
            `;
            return;
        }

        scoresTable.innerHTML = scores.map((score, index) => `
            <div class="score-item ${index === 0 ? 'best' : ''}">
                <span class="score-rank">${index === 0 ? '🏆' : '#' + (index + 1)}</span>
                <span class="score-details">
                    分数: ${score.score} | 移动: ${score.moves} | 连击: ${score.max_combo} | 用时: ${formatTime(score.time_used || 0)}
                </span>
            </div>
        `).join('');
    }
}

// 添加浮动分数样式
const style = document.createElement('style');
style.textContent = `
    @keyframes floatUp {
        0% { opacity: 1; transform: translateY(0); }
        100% { opacity: 0; transform: translateY(-50px); }
    }
    .score-float {
        position: absolute;
        right: 0;
        top: -8px;
        color: #FFD700;
        font-weight: bold;
        font-size: 1.5em;
        animation: floatUp 1s ease-out forwards;
        pointer-events: none;
        text-shadow:
            0 0 10px rgba(255, 215, 0, 0.8),
            2px 2px 4px rgba(0, 0, 0, 0.5);
    }
`;
document.head.appendChild(style);

enforceFinalFlipStyles();

attachLeaderboardToMemoryGame(MemoryGame);

// 启动逻辑改为“单例模式”，彻底避免重复实例化：
// 严格等待 DOMContentLoaded，保证上面的排行榜扩展已完成对原型的打补丁
function bootMemoryGame() {
    if (window.__MEMORY_GAME_SINGLETON__) {
        console.warn('MemoryGame already bootstrapped. Skip.');
        return;
    }
    const game = new MemoryGame();
    window.__MEMORY_GAME_SINGLETON__ = game;
    game.init();
}
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootMemoryGame);
} else {
    bootMemoryGame();
}