# 医工桥 MedTech Bridge

**AI驱动的微创外科器械智能营销系统**

## 项目简介

医工桥是一个基于AI技术的智能营销系统，专注于微创外科器械（缝合器、穿刺器等）的内容营销与线索转化。通过医工结合的专业内容建立信任，利用AI技术实现从内容生成、线索识别到自动跟进的全链路智能化。

## 核心功能

### 1. 内容生成引擎
- AI辅助生成医工结合专业文章
- 产品卖点自然植入
- 多平台内容适配（微信公众号/知乎/小红书）

### 2. 线索识别引擎
- 从用户互动中智能识别意向
- 自动分类：医生/代理商/出海渠道
- 意向强度评分与标签管理

### 3. 自动跟进引擎
- 根据线索类型自动推送资料
- 智能邀请入群
- 自动安排销售对接

### 4. 数据分析引擎
- 内容效果实时监控
- 线索转化漏斗分析
- ROI计算与优化建议

## 技术架构

```
微信公众号 → 内容发布 → 用户互动 → 线索识别 → CRM记录 → 自动跟进 → 销售转化
     ↑                                                              ↓
     └──────────────────── 数据分析 ← 优化迭代 ←──────────────────┘
```

### 技术栈

- **AI能力**: LiteLLM (Claude Sonnet 4.6 / Qwen)
- **微信集成**: 微信公众号API + MCP服务器
- **CRM系统**: Notion多维表
- **知识库**: GBrain (Postgres + pgvector)
- **记忆系统**: Hermes (SQLite + FTS5)
- **工作流**: 事件驱动架构

## 项目结构

```
medtech-bridge/
├── README.md                 # 项目说明
├── docs/                     # 文档
│   ├── architecture.md       # 架构设计
│   ├── api.md               # API文档
│   └── deployment.md        # 部署指南
├── src/                     # 源代码
│   ├── mcp-servers/         # MCP服务器
│   │   └── wechat-mp/       # 微信公众号MCP服务器
│   ├── engines/             # 核心引擎
│   │   ├── content/         # 内容生成引擎
│   │   ├── lead/            # 线索识别引擎
│   │   ├── followup/        # 自动跟进引擎
│   │   └── analytics/       # 数据分析引擎
│   ├── workflows/           # 工作流定义
│   └── utils/               # 工具函数
├── data/                    # 数据文件
│   ├── knowledge/           # 产品知识库
│   ├── templates/           # 内容模板
│   └── rules/               # 识别规则
├── config/                  # 配置文件
│   ├── notion-crm.json      # Notion CRM配置
│   └── wechat.json          # 微信公众号配置
└── tests/                   # 测试

```

## 快速开始

### 环境要求

- Node.js >= 18
- Python >= 3.10
- Bun >= 1.0
- PostgreSQL >= 14 (GBrain)
- SQLite >= 3.35 (Hermes)

### 安装

```bash
# 克隆仓库
git clone https://github.com/zjuwind/medtech-bridge.git
cd medtech-bridge

# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 填入必要的API密钥
```

### 配置

1. **微信公众号**: 在 `config/wechat.json` 中配置AppID、AppSecret
2. **Notion CRM**: 在 `config/notion-crm.json` 中配置数据库ID
3. **LiteLLM**: 配置Claude/Qwen API密钥

### 运行

```bash
# 启动微信公众号MCP服务器
npm run mcp:wechat

# 启动内容生成引擎
npm run engine:content

# 启动线索识别引擎
npm run engine:lead

# 启动自动跟进引擎
npm run engine:followup
```

## 开发路线图

### Phase 1: 基础搭建 (2周)
- [x] 项目初始化
- [ ] 微信公众号MCP服务器
- [ ] Notion CRM模板
- [ ] 产品知识库（GBrain）

### Phase 2: 核心引擎 (4周)
- [ ] 内容生成引擎
- [ ] 线索识别引擎
- [ ] 自动跟进工作流
- [ ] 数据分析看板

### Phase 3: 冷启动 (4周)
- [ ] 首批内容发布（10篇）
- [ ] 种子用户运营（50人）
- [ ] 手动跟进优化
- [ ] 数据反馈迭代

### Phase 4: 规模化 (8周)
- [ ] 内容矩阵扩展
- [ ] 多平台同步
- [ ] 转化体系优化
- [ ] 月度线索100+

## 成功指标

- **6个月目标**: 5000+精准粉丝，月度线索100+，转化率15%+
- **12个月目标**: 2万粉丝，月度营收200万+，ROI > 5:1

## 贡献指南

欢迎提交Issue和Pull Request。

## 许可证

MIT License

## 联系方式

- **项目负责人**: Ryan Wang
- **邮箱**: zjuwind@gmail.com
- **公司**: 浙江微宏医疗科技有限公司

---

*凡可出品，一骑绝尘*
