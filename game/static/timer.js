// 通用计时器模块
// 提供：GameTimer 类，以及独立的 formatTime(seconds) 方法

export function formatTime(seconds) {
    const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
    const ss = String(seconds % 60).padStart(2, '0');
    return `${mm}:${ss}`;
}

export class GameTimer {
    constructor({ target = null, updateEveryMs = 250, onTick = null } = {}) {
        this._intervalId = null;
        this._startTs = null;
        this._elapsedMs = 0;

        // target 可以是选择器或元素
        this._target = typeof target === 'string' ? document.querySelector(target) : target;
        this._updateEveryMs = updateEveryMs;
        this._onTick = typeof onTick === 'function' ? onTick : null;

        // 初始化显示
        this._updateDisplay();
    }

    start() {
        this.stop();
        // 支持从暂停恢复：保留已累计的 _elapsedMs
        this._startTs = Date.now() - this._elapsedMs;
        this._intervalId = setInterval(() => {
            if (!this._startTs) return;
            this._elapsedMs = Date.now() - this._startTs;
            this._updateDisplay();
            if (this._onTick) {
                this._onTick(this._elapsedMs, this.getElapsedSeconds());
            }
        }, this._updateEveryMs);
    }

    stop() {
        if (this._intervalId) {
            clearInterval(this._intervalId);
            this._intervalId = null;
        }
    }

    reset() {
        this._elapsedMs = 0;
        this._startTs = null;
        this._updateDisplay();
    }

    getElapsedMs() {
        return this._elapsedMs;
    }

    getElapsedSeconds() {
        return Math.floor(this._elapsedMs / 1000);
    }

    _updateDisplay() {
        if (this._target) {
            this._target.textContent = formatTime(this.getElapsedSeconds());
        }
    }
}