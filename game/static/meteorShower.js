// 流星雨生成系统
export function initMeteorShower() {
    const starsContainer = document.getElementById('stars');
    if (!starsContainer) return;

    // 清空容器
    starsContainer.innerHTML = '';

    // 生成 30 颗流星
    for (let j = 0; j < 30; j++) {
        const newStar = document.createElement('div');
        newStar.className = 'star-meteor';
        newStar.style.top = randomDistance(500, -100) + 'px';
        newStar.style.left = randomDistance(1300, 300) + 'px';
        starsContainer.appendChild(newStar);
    }

    // 添加动画延时
    const stars = document.getElementsByClassName('star-meteor');
    for (let i = 0; i < stars.length; i++) {
        stars[i].style.animationDelay = i % 6 === 0 ? '0s' : i * 0.8 + 's';
    }
}

// 随机距离方法
export function randomDistance(max, min) {
    return Math.floor(Math.random() * (max - min + 1) + min);
}