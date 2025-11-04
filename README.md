# 记忆翻牌游戏（Flask + MySQL）

一个带用户系统、排行榜与多卡牌模式的记忆翻牌小游戏。前端拥有动态星空与流星雨特效、连击评分动画、键盘可操作；后端使用 Flask + MySQL，支持登录/注册、成绩保存与排行榜展示。

- 在线身份：登录/注册/退出
- 难度：简单（easy）/ 中等（medium）/ 困难（hard）
- 卡牌模式：
  - 自动（auto）：优先使用图片，不足则降级为 Emoji
  - 图片（image）：从 `game/static/images/cards` 读取
  - Emoji（emoji）
  - 单词（word）：从数据库按难度随机抽取
- 计分与统计：分数、移动步数、连击、用时、历史记录、最高分
- 排行榜：全站前 10（同难度），按分数/用时/步数排序
- 动效与体验：星空/流星雨背景、卡片 3D 翻转与匹配/失配动效、得分浮动动画
- 键盘操作：方向键移动选中，空格/回车翻牌

> 界面语言为中文，默认首页为欢迎界面，点击“新游戏”即可开始。

---

## 目录结构（关键文件）

```
py_exp/
├── game/
│   ├── app.py                 # Flask 应用（路由、业务逻辑）
│   ├── db.py                  # 数据库连接池与初始化（建库建表、初始化单词）
│   └── static/                # 前端静态资源
│       ├── game.js            # 游戏主逻辑（前端）
│       ├── flipStyle.js       # 卡牌翻转效果
│       ├── leaderBoard.js     # 排行榜效果
│       ├── timer.js           # 计时器
│       ├── login.js           # 登录/注册页逻辑（前端）
│       ├── meteorShower.js    # 流星雨效果
│       ├── style.css          # 游戏样式
│       ├── loginStyle.css     # 登录页样式
│       └── images/
│           └── cards/         # 卡牌图片（自行添加）
└── templates/                 # HTML 模板
|   ├── index.html             # 主界面
│   ├── login.html             # 登录界面
```

后端关键点（摘自代码）：
- 数据库连接：通过 `mysql.connector.pooling.MySQLConnectionPool` 建立连接池，环境变量读取配置（见下文 .env）
- 数据库初始化：`init_db()` 会确保数据库与表存在，并创建 users/scores 等表
- 资源选择：
  - `get_available_images()` 动态读取 `static/images/cards` 下有效图片
  - `get_words_by_difficulty()` 从数据库按难度拉取单词
  - `create_game_cards()` 按难度计算配对数量，依模式生成卡牌
- 难度参数：`DIFFICULTY_CONFIG = {'easy': (3x4), 'medium': (4x4), 'hard': (4x6)}`

---

## 环境要求

- Python 3.9+
- MySQL 5.7+/8.0+
- 现代浏览器（支持 ES Modules）

---

## 快速开始

### 1) 克隆项目

```bash
git clone https://github.com/Swiminthepool/py_exp.git
cd py_exp
```

### 2) 安装依赖

### 3) 配置数据库与环境变量

- 确保 MySQL 已启动并可访问
- 在项目根目录创建 `.env` 文件（示例）

```dotenv
# 数据库连接
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=your_password
MYSQL_DB=memory_game
MYSQL_CHARSET=utf8mb4

# 连接池
DB_POOL_NAME=py_exp_pool
DB_POOL_SIZE=5
DB_POOL_RESET_SESSION=true
```

初始化数据库（建库建表）：
```bash
python -c "from game.db import init_db; init_db()"
```

> 若初始化失败，请确认 MySQL 连接权限、网络与上述环境变量填写无误。

### 4) 运行项目

使用 Flask CLI（推荐，Flask 2.3+）：
```bash
# 一次性命令
python -m flask --app game.app run --reload

应用启动后访问：
```
http://127.0.0.1:5000
```

---

## 使用说明

- 登录/注册：支持注册新用户、登录、退出
- 新游戏：选择难度与卡牌模式即可开始
- 键盘操作：方向键移动选中卡片，空格/回车翻牌
- 排行榜：展示相同难度下全站前 10 成绩，按分数/用时/步数等维度排序
- 历史记录与最高分：在游戏内进行统计与展示

---

## 卡片资源与模式说明

- 图片模式（image/auto）需要在如下目录放置图片资源：
  ```
  game/static/images/cards
  ```
  支持扩展名：`.png, .jpg, .jpeg, .gif, .webp, .svg`

- 单词模式（word）：
  - 需提前准备好不同难度的单词数据并入库
  - 游戏会根据难度随机抽取需要的数量

- 自动模式（auto）：若图片数量不足，会自动回退为 Emoji 集合

---

## 开发与扩展

- 配置与安全
  - `app.secret_key` 请在生产环境中使用安全随机值，并通过环境变量管理
- 数据库
  - 连接参数与连接池通过 `.env` 控制
  - 初次部署需要执行一次数据库初始化
- 前端
  - 动效脚本位于 `game/static/`，可按需优化或替换
- 可能的改进方向（Roadmap）
  - Docker 化一键部署（docker-compose 含 MySQL）
  - 单元测试与端到端测试
  - 更丰富的排行榜筛选与分页
  - 国际化（i18n）支持
  - 图片资源在线管理与审核

---

## 常见问题（FAQ）

- 无法连接数据库
  - 检查 `.env` 中的主机、端口、用户名、密码与数据库名
  - 确认 MySQL 账号权限与网络可达性（本机或容器/云实例）
  - 防火墙/安全组配置是否允许访问 3306 端口

- 图片模式无效果或报错
  - 确认已在 `game/static/images/cards` 放置足够图片
  - 文件扩展名是否在允许列表内

- 单词模式无数据
  - 确认相关表结构与单词数据已写入数据库
  - 检查 `get_words_by_difficulty` 查询逻辑与难度标签是否一致

---
