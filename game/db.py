from dotenv import load_dotenv
import os
import copy
import mysql.connector
from mysql.connector import pooling

# 从.env加载环境变量
load_dotenv()

# 数据库连接配置
DB_CONFIG = {
    'host': os.getenv('MYSQL_HOST'),
    'port': int(os.getenv('MYSQL_PORT')),
    'user': os.getenv('MYSQL_USER'),
    'password': os.getenv('MYSQL_PASSWORD'),
    'database': os.getenv('MYSQL_DB'),
    'charset': os.getenv('MYSQL_CHARSET'),

    'pool_name': os.getenv('DB_POOL_NAME'),
    'pool_size': int(os.getenv('DB_POOL_SIZE')),

    'pool_reset_session': os.getenv('DB_POOL_RESET_SESSION').lower() in ('1', 'true', 'yes')
}

try:
    connection_pool = pooling.MySQLConnectionPool(**DB_CONFIG)
    print(f"数据库连接池创建成功")
except Exception as e:
    # 若服务器无法访问或凭据无效，池创建可能会失败
    connection_pool = None
    print(f"创建数据库连接池失败: {e}")

def get_db_connection():
    """从连接池获取数据库连接，如果池不存在则尝试直接连接。"""
    global connection_pool
    if connection_pool:
        try:
            return connection_pool.get_connection()
        except Exception:
            print("无法从连接池获取连接，尝试直接连接")
    return mysql.connector.connect(
        host=DB_CONFIG['host'],
        port=DB_CONFIG['port'],
        user=DB_CONFIG['user'],
        password=DB_CONFIG['password'],
        database=DB_CONFIG.get('database'),
        charset=DB_CONFIG.get('charset', 'utf8mb4')
    )

# 初始化数据库和表
def init_db():
    db_config_no_db = copy.deepcopy(DB_CONFIG)
    db_config_no_db.pop('database', None)
    db_config_no_db.pop('pool_name', None)
    db_config_no_db.pop('pool_size', None)
    db_config_no_db.pop('pool_reset_session', None)

    try:
        conn = mysql.connector.connect(
            host=db_config_no_db.get('host'),
            port=db_config_no_db.get('port'),
            user=db_config_no_db.get('user'),
            password=db_config_no_db.get('password'),
            charset=db_config_no_db.get('charset', 'utf8mb4')
        )
        cursor = conn.cursor()
        cursor.execute(
            f"CREATE DATABASE IF NOT EXISTS `{DB_CONFIG['database']}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
        )
        cursor.close()
        conn.close()
        print(f"确认存在数据库: {DB_CONFIG['database']}")
    except mysql.connector.Error as err:
        print(f"无法连接到数据库服务器或创建数据库: {err}")
        return

    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        # 创建用户表
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(50) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_username (username)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ''')

        # 创建分数表
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS scores (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                difficulty VARCHAR(20) NOT NULL,
                score INT NOT NULL,
                moves INT NOT NULL,
                max_combo INT NOT NULL,
                time_used INT NOT NULL DEFAULT 0,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                INDEX idx_user_difficulty (user_id, difficulty),
                INDEX idx_score (score)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ''')

        # 创建单词表
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS words (
                id INT AUTO_INCREMENT PRIMARY KEY,
                word VARCHAR(50) NOT NULL UNIQUE,
                difficulty VARCHAR(20) NOT NULL,
                category VARCHAR(50) DEFAULT 'general',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_difficulty (difficulty)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ''')

        # 检查是否需要插入初始单词数据
        cursor.execute("SELECT COUNT(*) FROM words")
        count = cursor.fetchone()[0]
        if count == 0:
            print("正在插入初始单词数据...")
            initial_words = [
                # easy
                ('cat', 'easy', 'animal'),
                ('dog', 'easy', 'animal'),
                ('sun', 'easy', 'nature'),
                ('moon', 'easy', 'nature'),
                ('tree', 'easy', 'nature'),
                ('book', 'easy', 'object'),
                ('pen', 'easy', 'object'),
                ('car', 'easy', 'object'),
                ('ball', 'easy', 'object'),
                ('fish', 'easy', 'animal'),
                ('bird', 'easy', 'animal'),
                ('star', 'easy', 'nature'),
                ('apple', 'easy', 'food'),
                ('cake', 'easy', 'food'),
                ('milk', 'easy', 'food'),
                # medium
                ('elephant', 'medium', 'animal'),
                ('butterfly', 'medium', 'animal'),
                ('mountain', 'medium', 'nature'),
                ('rainbow', 'medium', 'nature'),
                ('computer', 'medium', 'object'),
                ('telephone', 'medium', 'object'),
                ('basketball', 'medium', 'sport'),
                ('chocolate', 'medium', 'food'),
                ('hamburger', 'medium', 'food'),
                ('umbrella', 'medium', 'object'),
                ('guitar', 'medium', 'object'),
                ('piano', 'medium', 'object'),
                ('bicycle', 'medium', 'object'),
                ('dragon', 'medium', 'animal'),
                ('ocean', 'medium', 'nature'),
                ('volcano', 'medium', 'nature'),
                # hard
                ('refrigerator', 'hard', 'object'),
                ('encyclopedia', 'hard', 'object'),
                ('hippopotamus', 'hard', 'animal'),
                ('constellation', 'hard', 'nature'),
                ('architecture', 'hard', 'object'),
                ('mathematics', 'hard', 'subject'),
                ('phenomenon', 'hard', 'nature'),
                ('rhinoceros', 'hard', 'animal'),
                ('watermelon', 'hard', 'food'),
                ('strawberry', 'hard', 'food'),
                ('dinosaur', 'hard', 'animal'),
                ('television', 'hard', 'object'),
                ('motorcycle', 'hard', 'object'),
                ('playground', 'hard', 'place'),
                ('restaurant', 'hard', 'place'),
                ('helicopter', 'hard', 'object'),
            ]

            cursor.executemany(
                "INSERT INTO words (word, difficulty, category) VALUES (%s, %s, %s)",
                initial_words
            )
            print(f"已插入 {len(initial_words)} 个单词")

        conn.commit()
        cursor.close()
        conn.close()
        print("数据库初始化成功！")
    except mysql.connector.Error as err:
        print(f'数据库初始化失败: {err}')

def get_max_score(difficulty, user_id, cursor):
    cursor.execute(
        "SELECT MAX(score) FROM scores WHERE difficulty = %s AND user_id = %s",
        (difficulty, user_id)
    )

def get_sorted_scores(difficulty, user_id, cursor):
    cursor.execute(
        """SELECT score, moves, max_combo, time_used, timestamp 
           FROM scores 
           WHERE difficulty = %s AND user_id = %s
           ORDER BY score DESC, time_used ASC 
           LIMIT 10""",
        (difficulty, user_id)
    )

def get_leaderboard(difficulty, cursor):
    cursor.execute(
        """
        SELECT u.username,
               s.score,
               s.moves,
               s.time_used,
               s.timestamp AS created_at
        FROM scores s
        JOIN users u ON u.id = s.user_id
        WHERE s.difficulty = %s
        ORDER BY s.score DESC, s.time_used ASC, s.moves ASC, s.timestamp ASC
        LIMIT 10
        """,
        (difficulty,)
    )

# 获取指定难度和数量的随机单词
def get_words(difficulty, count, cursor):
    cursor.execute(
        "SELECT word FROM words WHERE difficulty = %s ORDER BY RAND() LIMIT %s",
        (difficulty, count)
    )

# 获取id
def is_exit(username, cursor):
    cursor.execute("SELECT id FROM users WHERE username = %s", (username,))

# 保存新用户
def save_user(username, hashed_password, cursor):
    cursor.execute("INSERT INTO users (username, password) VALUES (%s, %s)",
                   (username, hashed_password))

# 获取用户信息
def get_user(username, cursor):
    cursor.execute("SELECT id, password FROM users WHERE username = %s", (username,))

# 保存游戏分数
def save_score_to_db(user_id, difficulty, score, moves, max_combo, time_used, cursor):
    cursor.execute(
        "INSERT INTO scores (user_id, difficulty, score, moves, max_combo, time_used) VALUES (%s, %s, %s, %s, %s, %s)",
        (user_id, difficulty, score, moves, max_combo, time_used)
    )

__all__ = ['get_db_connection', 'init_db', 'connection_pool', 'DB_CONFIG']