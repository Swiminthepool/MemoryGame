import { initMeteorShower, randomDistance } from './meteorShower.js';

document.addEventListener('DOMContentLoaded', () => {
    initMeteorShower();
    bindFormHandlers();
    // 默认切换到登录标签
    const firstTab = document.querySelector('.tab-btn');
    if (firstTab) firstTab.classList.add('active');
});

// 切换标签
function switchTab(tab) {
    const tabs = document.querySelectorAll('.tab-btn');
    const forms = document.querySelectorAll('.form-container');

    tabs.forEach(t => t.classList.remove('active'));
    forms.forEach(f => f.classList.remove('active'));

    if (tab === 'login') {
        tabs[0].classList.add('active');
        document.getElementById('loginForm').classList.add('active');
    } else {
        tabs[1].classList.add('active');
        document.getElementById('registerForm').classList.add('active');
    }

    hideMessages();
}

window.switchTab = switchTab;

// 显示错误信息
function showError(message) {
    const errorEl = document.getElementById('errorMessage');
    errorEl.textContent = message;
    errorEl.style.display = 'block';
    document.getElementById('successMessage').style.display = 'none';
}

// 显示成功信息
function showSuccess(message) {
    const successEl = document.getElementById('successMessage');
    successEl.textContent = message;
    successEl.style.display = 'block';
    document.getElementById('errorMessage').style.display = 'none';
}

// 隐藏消息
function hideMessages() {
    document.getElementById('errorMessage').style.display = 'none';
    document.getElementById('successMessage').style.display = 'none';
}

// 处理登录
async function handleLogin(event) {
    event.preventDefault();
    hideMessages();

    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;

    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok && data.status === 'success') {
            showSuccess('登录成功！正在跳转...');
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        } else {
            showError(data.message || '登录失败，请重试');
        }
    } catch (error) {
        showError('网络错误，请检查连接');
        console.error('Login error:', error);
    }
}

// 处理注册
async function handleRegister(event) {
    event.preventDefault();
    hideMessages();

    const username = document.getElementById('registerUsername').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (password !== confirmPassword) {
        showError('两次输入的密码不一致');
        return;
    }

    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok && data.status === 'success') {
            showSuccess('注册成功！正在跳转...');
            setTimeout(() => {
                window.location.href = '/';
            }, 1000);
        } else {
            showError(data.message || '注册失败，请重试');
        }
    } catch (error) {
        showError('网络错误，请检查连接');
        console.error('Register error:', error);
    }
}

window.handleLogin = handleLogin;
window.handleRegister = handleRegister;

// 绑定表单和标签事件
function bindFormHandlers() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const tabs = document.querySelectorAll('.tab-btn');

    if (loginForm) loginForm.addEventListener('submit', handleLogin);
    if (registerForm) registerForm.addEventListener('submit', handleRegister);

    tabs.forEach((btn) => {
        btn.addEventListener('click', () => {
            const target = btn.getAttribute('data-target') || btn.dataset.target;
            if (target) switchTab(target);
        });
    });
}