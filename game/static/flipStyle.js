// 将卡牌翻转与匹配/未匹配动效样式以“幂等”的方式注入到 <head>

export function enforceFinalFlipStyles() {
    const ensure = () => {
        const id = 'card-flip-fallback-style';
        let el = document.getElementById(id);
        if (!el) {
            el = document.createElement('style');
            el.id = id;
            document.head.appendChild(el);
        }
        el.textContent = `
            /* 棋盘布局 */
            #gameBoard {
                display: grid;
                grid-template-columns: repeat(var(--cols, 4), minmax(var(--card-min, 100px), 1fr));
                gap: 14px;
                width: min(92vw, var(--board-max-w, 1100px));
                margin: 0 auto;
            }

            /* 容器：提供透视，不做任何 transform */
            #gameBoard .card {
                position: relative;
                cursor: pointer;
                aspect-ratio: 1 / 1;
                border-radius: 12px;
                overflow: hidden;
                background: rgba(255,255,255,0.06);
                perspective: 1000px !important;
                -webkit-perspective: 1000px !important;
                transform: none !important;
                -webkit-transform: none !important;
                will-change: transform;
            }
            #gameBoard .card:hover,
            #gameBoard .card:active,
            #gameBoard .card:focus {
                transform: none !important;
                -webkit-transform: none !important;
            }
            @supports not (aspect-ratio: 1 / 1) {
                #gameBoard .card::before { content: ""; display: block; padding-top: 100%; }
            }

            /* 仅 .card-inner 负责翻面与动效；用变量组合避免相互覆盖 */
            #gameBoard .card .card-inner {
                position: absolute; inset: 0; width: 100%; height: 100%;
                transform-style: preserve-3d !important;
                -webkit-transform-style: preserve-3d !important;
                transition: transform .35s ease !important;
                --flip-rot: 0deg;
                transform: rotateY(var(--flip-rot)) !important;
                -webkit-transform: rotateY(var(--flip-rot)) !important;
            }
            #gameBoard .card.flipped .card-inner {
                --flip-rot: 180deg;
            }

            /* 两面：隐藏背面并固定朝向，防止镜像 */
            #gameBoard .card .card-front,
            #gameBoard .card .card-back {
                position: absolute; inset: 0; width: 100%; height: 100%;
                display: flex; align-items: center; justify-content: center;
                backface-visibility: hidden !important;
                -webkit-backface-visibility: hidden !important;
                transform-style: preserve-3d !important;
                -webkit-transform-style: preserve-3d !important;
                transform-origin: center center !important;
            }
            #gameBoard .card .card-front {
                transform: rotateY(0deg) !important;
                -webkit-transform: rotateY(0deg) !important;
            }
            #gameBoard .card .card-back {
                transform: rotateY(180deg) !important;
                -webkit-transform: rotateY(180deg) !important;
                z-index: 3;
                }
            #gameBoard .card .card-back.word-content { font-weight: 700; line-height: 1.2; }

            /* 图片与子元素不叠加 transform，避免再次镜像 */
            #gameBoard .card .card-back img {
                user-select: none; -webkit-user-drag: none; display: block;
                transform: none !important; -webkit-transform: none !important;
            }
            #gameBoard .card .card-back > *,
            #gameBoard .card .card-front > * {
                transform: none !important; -webkit-transform: none !important;
            }

            /* 匹配/未匹配动效：基于同一 rotateY(var(--flip-rot)) 叠加，互不打架 */
            @keyframes shake3d {
                0%, 100% { transform: rotateY(var(--flip-rot)) translateX(0); }
                20%, 60% { transform: rotateY(var(--flip-rot)) translateX(-8px); }
                40%, 80% { transform: rotateY(var(--flip-rot)) translateX(8px); }
            }
            @keyframes matchPulse {
                0%   { transform: rotateY(var(--flip-rot)) scale(1); }
                30%  { transform: rotateY(var(--flip-rot)) scale(1.06); }
                60%  { transform: rotateY(var(--flip-rot)) scale(1.03); }
                100% { transform: rotateY(var(--flip-rot)) scale(1); }
            }
            #gameBoard .card.mismatch .card-inner {
                animation: shake3d .45s ease both;
            }
            #gameBoard .card.matched .card-inner {
                animation: matchPulse .6s ease both;
            }
            #gameBoard .card.matched {
                box-shadow: 0 0 0 2px rgba(76,175,80,.9), 0 0 14px rgba(76,175,80,.6);
            }
            #gameBoard .card.mismatch {
                box-shadow: 0 0 0 2px rgba(244,67,54,.9), 0 0 10px rgba(244,67,54,.5);
            }
        `;
    };

    if (document.head) {
        ensure();
    } else {
        document.addEventListener('DOMContentLoaded', ensure, { once: true });
    }
}

export default enforceFinalFlipStyles;