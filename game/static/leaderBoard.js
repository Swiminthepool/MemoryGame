import { GameTimer, formatTime } from './timer.js';

// 排行榜增强模块

export function attachLeaderboardToMemoryGame(MemoryGame) {
    if (!MemoryGame || !MemoryGame.prototype) {
        console.warn('attachLeaderboardToMemoryGame: invalid MemoryGame');
        return;
    }

    const proto = MemoryGame.prototype;
    const _init = proto.init;

    // 扩展 init：先执行原始 init（确保事件和基础 UI 就绪），再初始化排行榜
    proto.init = async function() {
        const r = await _init.apply(this, arguments);

        // 准备 DOM 引用并首次刷新排行榜
        this.leaderboardListEl = document.getElementById('leaderboardList');
        this.lbDifficultyTagEl = document.getElementById('lbDifficultyTag');

        if (typeof this.updateLeaderboard === 'function') {
            await this.updateLeaderboard(this.currentDifficulty || 'medium');
        }
        return r;
    };

    // 请求排行榜（更健壮的数据解析）
    proto.fetchLeaderboard = async function(difficulty) {
        const res = await fetch(`/api/leaderboard?difficulty=${encodeURIComponent(difficulty)}`, {
            headers: { 'Accept': 'application/json' }
        });
        if (!res.ok) throw new Error('加载排行榜失败');
        const json = await res.json();

        // 兼容多种返回结构：数组 / {data: []} / {list: []} / {scores: []} / {data: {list: []}}
        const list =
            Array.isArray(json) ? json :
            (Array.isArray(json?.data) ? json.data :
            (Array.isArray(json?.list) ? json.list :
            (Array.isArray(json?.scores) ? json.scores :
            (Array.isArray(json?.data?.list) ? json.data.list : []))));

        return list;
    };

    // 渲染排行榜
    proto.renderLeaderboard = function(difficulty, list) {
        if (this.lbDifficultyTagEl) {
            this.lbDifficultyTagEl.textContent =
                difficulty === 'easy' ? '简单' :
                difficulty === 'hard' ? '困难' : '中等';
        }
        if (!this.leaderboardListEl) return;

        if (!Array.isArray(list) || list.length === 0) {
            this.leaderboardListEl.innerHTML = '<div class="leaderboard-empty">暂无数据</div>';
            return;
        }

        this.leaderboardListEl.innerHTML = list.map((row, i) => {
            const rank = i + 1;
            const rankCls = rank <= 3 ? `rank-${rank}` : '';
            const moves = row.moves ?? row.step_count ?? 0;
            const time = formatTime(row.time_used ?? row.time ?? 0);
            const uname = (row.username || '').toString();
            const score = row.score ?? 0;
            return `
                <div class="leaderboard-item">
                    <div class="lb-rank ${rankCls}">${rank}</div>
                    <div class="lb-user" title="${uname}">${uname}</div>
                    <div class="lb-score">${score}</div>
                    <div class="lb-meta">
                        <span>👣 ${moves}步</span>
                        <span>⏱️ ${time}</span>
                    </div>
                </div>
            `;
        }).join('');
    };

    // 更新排行榜
    proto.updateLeaderboard = async function(difficulty) {
        try {
            this.currentDifficulty = difficulty || this.currentDifficulty || 'medium';
            const data = await this.fetchLeaderboard(this.currentDifficulty);
            this.renderLeaderboard(this.currentDifficulty, data);
        } catch (e) {
            if (this.leaderboardListEl) {
                this.leaderboardListEl.innerHTML = '<div class="leaderboard-empty">加载失败</div>';
            }
            console.error(e);
        }
        return true;
    };

    // 保存成绩后刷新排行榜
    const _saveScore = proto.saveScore;
    if (typeof _saveScore === 'function') {
        proto.saveScore = async function(...args) {
            const r = await _saveScore.apply(this, args);
            await this.updateLeaderboard(this.currentDifficulty || 'medium');
            return r;
        };
    } else if (typeof proto.endGame === 'function') {
        const _endGame = proto.endGame;
        proto.endGame = function(...args) {
            const r = _endGame.apply(this, args);
            this.updateLeaderboard(this.currentDifficulty || 'medium');
            return r;
        };
    }
}