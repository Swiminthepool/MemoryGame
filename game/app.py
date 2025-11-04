from flask import Flask, render_template, jsonify, request, session, redirect, url_for
import random
import mysql.connector
from werkzeug.security import generate_password_hash, check_password_hash
import os
import db

app = Flask(__name__)
app.secret_key = 'secret-key-here'

# Emoji 卡牌内容
EMOJI_SETS = {
    'animals': ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮'],
    'fruits': ['🍎', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🍑', '🍒', '🥝', '🍍', '🥥'],
    'sports': ['⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎱', '🏓', '🏸', '🏒', '🏑'],
    'nature': ['🌸', '🌺', '🌻', '🌹', '🌷', '🌼', '🌲', '🌳', '🌴', '🌵', '🌾', '🌿']
}

# 难度配置
DIFFICULTY_CONFIG = {
    'easy': {'rows': 3, 'cols': 4},
    'medium': {'rows': 4, 'cols': 4},
    'hard': {'rows': 4, 'cols': 6}
}


def get_available_images():
    """获取可用的图片列表"""
    images_dir = os.path.join(app.static_folder, 'images', 'cards')

    if not os.path.exists(images_dir):
        return []

    valid_extensions = {'.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg'}
    images = []

    try:
        for filename in os.listdir(images_dir):
            if os.path.isfile(os.path.join(images_dir, filename)):
                ext = os.path.splitext(filename)[1].lower()
                if ext in valid_extensions:
                    images.append(filename)
        return images
    except Exception as e:
        print(f"读取图片目录时出错: {e}")
        return []


def get_words_by_difficulty(difficulty, count):
    """从数据库获取指定难度的单词"""
    try:
        conn = db.get_db_connection()
        cursor = conn.cursor()
        # 从数据库获取单词
        db.get_words(difficulty, count, cursor)
        words = [row[0] for row in cursor.fetchall()]
        cursor.close()
        conn.close()
        return words
    except Exception as e:
        print(f"获取单词时出错: {e}")
        return []


def create_game_cards(difficulty, mode='auto'):
    """
    创建游戏卡牌
    mode: 'auto' | 'emoji' | 'image' | 'word'
    """
    config = DIFFICULTY_CONFIG[difficulty]
    total_cards = config['rows'] * config['cols']
    pairs_needed = total_cards // 2

    cards = []

    if mode == 'word':
        # 单词模式
        words = get_words_by_difficulty(difficulty, pairs_needed)

        if len(words) < pairs_needed:
            # 如果单词不够，重复使用
            while len(words) < pairs_needed:
                words.extend(random.sample(words, min(pairs_needed - len(words), len(words))))

        for i, word in enumerate(words[:pairs_needed]):
            card_id = f'word_{i}'
            cards.append({'id': card_id, 'content': word.upper(), 'type': 'word'})
            cards.append({'id': card_id, 'content': word.upper(), 'type': 'word'})

    elif mode == 'image':
        # 图片模式
        available_images = get_available_images()

        if len(available_images) < pairs_needed:
            print(f"图片不足，需要 {pairs_needed} 对，只有 {len(available_images)} 张")
            # 降级到 Emoji
            return create_game_cards(difficulty, 'emoji')

        selected_images = random.sample(available_images, pairs_needed)

        for i, img in enumerate(selected_images):
            card_id = f'img_{i}'
            cards.append({'id': card_id, 'content': img, 'type': 'image'})
            cards.append({'id': card_id, 'content': img, 'type': 'image'})

    elif mode == 'emoji':
        # Emoji 模式
        all_emojis = []
        for emojis in EMOJI_SETS.values():
            all_emojis.extend(emojis)

        selected_emojis = random.sample(all_emojis, min(pairs_needed, len(all_emojis)))

        for i, emoji in enumerate(selected_emojis[:pairs_needed]):
            card_id = f'emoji_{i}'
            cards.append({'id': card_id, 'content': emoji, 'type': 'emoji'})
            cards.append({'id': card_id, 'content': emoji, 'type': 'emoji'})

    else:  # mode == 'auto'
        # 自动模式：优先图片，其次 Emoji
        available_images = get_available_images()

        if len(available_images) >= pairs_needed:
            return create_game_cards(difficulty, 'image')
        else:
            return create_game_cards(difficulty, 'emoji')

    random.shuffle(cards)
    return cards


@app.route('/')
def index():
    if 'user_id' not in session:
        return redirect(url_for('login'))

    return render_template('index.html', username=session.get('username'), user_id=session.get('user_id'))


@app.route('/login')
def login():
    return render_template('login.html')


@app.route('/api/register', methods=['POST'])
def register():
    data = request.json
    username = data.get('username', '').strip()
    password = data.get('password', '')

    if not username or not password:
        return jsonify({'status': 'error', 'message': '用户名和密码不能为空'}), 400

    if len(username) < 3:
        return jsonify({'status': 'error', 'message': '用户名至少3个字符'}), 400

    if len(password) < 6:
        return jsonify({'status': 'error', 'message': '密码至少6个字符'}), 400

    try:
        conn = db.get_db_connection()
        cursor = conn.cursor()

        db.is_exit(username, cursor)
        if cursor.fetchone():
            cursor.close()
            conn.close()
            return jsonify({'status': 'error', 'message': '用户名已存在'}), 400

        hashed_password = generate_password_hash(password)
        # 向数据库内存入用户数据（密码加密保存）
        db.save_user(username, hashed_password, cursor)
        conn.commit()
        user_id = cursor.lastrowid
        cursor.close()
        conn.close()

        session['user_id'] = user_id
        session['username'] = username

        return jsonify({'status': 'success', 'message': '注册成功'})

    except mysql.connector.Error as e:
        return jsonify({'status': 'error', 'message': f'数据库错误: {str(e)}'}), 500


@app.route('/api/login', methods=['POST'])
def do_login():
    data = request.json
    username = data.get('username', '').strip()
    password = data.get('password', '')

    if not username or not password:
        return jsonify({'status': 'error', 'message': '用户名和密码不能为空'}), 400

    try:
        conn = db.get_db_connection()
        cursor = conn.cursor()
        db.get_user(username, cursor)
        user = cursor.fetchone()
        cursor.close()
        conn.close()

        if not user or not check_password_hash(user[1], password):
            return jsonify({'status': 'error', 'message': '用户名或密码错误'}), 401

        session['user_id'] = user[0]
        # 关键修复：设置用户名到 session，不要把密码哈希放进 session
        session['username'] = username

        return jsonify({'status': 'success', 'message': '登录成功'})

    except mysql.connector.Error as e:
        return jsonify({'status': 'error', 'message': f'数据库错误: {str(e)}'}), 500

# 退出登录
@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'status': 'success', 'message': '已退出登录'})


@app.route('/api/current_user')
def current_user():
    if 'user_id' in session:
        return jsonify({
            'logged_in': True,
            'username': session.get('username'),
            'user_id': session.get('user_id')
        })

    return jsonify({'logged_in': False})

# 开启新游戏
@app.route('/api/new_game', methods=['POST'])
def new_game():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}), 401

    data = request.json
    difficulty = data.get('difficulty', 'medium')
    mode = data.get('mode', 'auto')  # 获取模式参数

    config = DIFFICULTY_CONFIG[difficulty]
    cards = create_game_cards(difficulty, mode)

    return jsonify({
        'cards': cards,
        'rows': config['rows'],
        'cols': config['cols']
    })

# 保存游戏信息
@app.route('/api/save_score', methods=['POST'])
def save_score():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}), 401

    data = request.json
    user_id = session['user_id']
    difficulty = data.get('difficulty')
    score = data.get('score')
    moves = data.get('moves')
    max_combo = data.get('max_combo')
    time_used = data.get('time_used', 0)

    try:
        conn = db.get_db_connection()
        cursor = conn.cursor()
        db.save_score_to_db(user_id, difficulty, score, moves, max_combo, time_used, cursor)
        conn.commit()
        cursor.close()
        conn.close()

        return jsonify({'status': 'success'})

    except mysql.connector.Error as e:
        return jsonify({'status': 'error', 'message': f'数据库错误: {str(e)}'}), 500

# 获取游戏信息，用于游戏介绍后展示
@app.route('/api/scores/<difficulty>')
def get_scores(difficulty):
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}), 401

    user_id = session['user_id']

    try:
        conn = db.get_db_connection()
        cursor = conn.cursor()

        db.get_max_score(difficulty, user_id, cursor)
        result = cursor.fetchone()
        high_score = result[0] if result[0] is not None else 0

        db.get_sorted_scores(difficulty, user_id, cursor)

        scores = []
        for row in cursor.fetchall():
            scores.append({
                'score': row[0],
                'moves': row[1],
                'max_combo': row[2],
                'time_used': row[3],
                'timestamp': row[4].strftime('%Y-%m-%d %H:%M:%S') if row[4] else ''
            })
        cursor.close()
        conn.close()

        return jsonify({
            'high_score': high_score,
            'scores': scores
        })

    except mysql.connector.Error as e:
        return jsonify({'status': 'error', 'message': f'数据库错误: {str(e)}'}), 500

# 排行榜信息
@app.route('/api/leaderboard')
def api_leaderboard():
    difficulty = request.args.get('difficulty', 'medium')
    if difficulty not in {'easy', 'medium', 'hard'}:
        difficulty = 'medium'

    try:
        conn = db.get_db_connection()
        # 返回字典行，便于直接转换为 JSON
        cursor = conn.cursor(dictionary=True)
        db.get_leaderboard(difficulty, cursor)
        rows = cursor.fetchall() or []
        cursor.close()
        conn.close()
        return jsonify({'ok': True, 'data': rows})
    except mysql.connector.Error as e:
        return jsonify({'ok': False, 'message': f'数据库错误: {str(e)}'}), 500

if __name__ == '__main__':
    db.init_db()
    app.run(host='0.0.0.0', port=5000, debug=True)