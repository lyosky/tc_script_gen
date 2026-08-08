# TC ScriptGen — MVP

面向 TrinityCore C++ 开发者的 **AI 脚本初稿生成工具**（MVP 可运行骨架）。
输入自然语言需求 → 结构化 Requirement → 知识检索 → C++ / Registration / SQL / 测试清单 → 规则校验 → 可审核的工作台。

> 设计依据：仓库内 6 份规格文档（`prd.md`、`MVP 技术研发拆解.md`、`AI Pipeline 状态机.md`、
> `TC ScriptGen MVP v1 的核心数据契约.md`、`MVP设计稿.md`、`Figma 级页面线框图.md`、`openapi.yaml`）。

## 技术栈

| 层 | 技术 |
| --- | --- |
| 后端 | Node.js + TypeScript + Express（REST + SSE）、JSON 文件存储（`server/data`） |
| 前端 | Vite + React + TypeScript（无 UI 框架，遵循 Figma 级设计规范） |
| LLM | Provider 抽象：`mock`（默认，确定性生成，无需 API key） / `openai`（可选，OpenAI 兼容） |
| 测试 | Node 内置 `node:test`（22 个用例） |

## 快速开始

```bash
npm install            # 安装 server + web 全部依赖
npm run dev:server     # 后端 http://localhost:3001/api/v1
npm run dev:web        # 前端 http://localhost:5173
```

打开 http://localhost:5173，输入需求（例如 "创建一个 NPC，当玩家达到 60 级后可以领取 Buff，每天只能领取一次。"），点击 Generate。

### 生产构建与测试

```bash
npm run build          # tsc + vite build
npm test               # server 单元测试
npm start              # 以构建产物启动后端
```

## 启用真实 LLM

复制 `.env.example` 为 `.env`（已 gitignore）并填写：

```bash
cp .env.example .env
# 编辑 .env：LLM_PROVIDER=openai、OPENAI_API_KEY=sk-...（可选改 LLM_MODEL / OPENAI_BASE_URL）
```

然后正常启动：

```bash
npm run dev:server
```

未配置 `OPENAI_API_KEY`（或 `LLM_PROVIDER` 非 `openai`）时自动回退到 `mock` provider，全流程可离线演示。

支持任意 OpenAI 兼容服务：`OPENAI_BASE_URL=https://api.deepseek.com/v1` + `LLM_MODEL=deepseek-chat` 即切换到 DeepSeek。

## 功能对照（MVP 验收）

| PRD/技术拆解要求 | 实现位置 |
| --- | --- |
| 需求结构化（Requirement Schema v1.0） | `server/src/contracts/requirement.ts`、`pipeline/generators.ts` |
| 需求确认（WAITING_CONFIRMATION） | `pipeline/stateMachine.ts`、`routes/generations.ts`（confirm 端点） |
| TrinityCore 知识库 + 检索（Top-K / 版本 / 类型过滤） | `server/src/knowledge/`（15 条 3.3.5 verified chunk） |
| C++ / Registration / SQL / 测试生成 | `pipeline/generators.ts`（模板基于知识库 verified 模式） |
| 代码校验（TC-CPP/TC-SCRIPT/TC-API/TC-DB + 语义审查） | `server/src/validation/` |
| Repair Loop（≤2 次，自动修复可修复项） | `pipeline/stateMachine.ts#runValidationLoop` |
| AI Pipeline 状态机 + SSE 事件 | `pipeline/stateMachine.ts`、`routes/generations.ts#events` |
| 工作台（Overview/C++/Registration/SQL/Validation/Test） | `web/src/pages/Workspace.tsx` |
| 首页 / 需求审核 / 生成进度 / 历史 | `web/src/pages/Dashboard|RequirementReview|Progress`、`App.tsx` |
| REST API（遵循 openapi.yaml） | `server/src/routes/` |

## 目录结构

```text
server/src/
  contracts/     # 核心数据契约 TypeScript 类型（Requirement/Knowledge/Output/Validation/SSE）
  knowledge/     # 内置知识库（chunks + 检索）
  validation/    # 校验规则 + 引擎
  pipeline/      # 状态机 + 确定性生成器（Mock LLM）
  llm/           # Provider 抽象（mock / openai）
  routes/        # REST + SSE 路由
  storage/       # JSON 文件存储
web/src/
  pages/         # Dashboard / RequirementReview / Progress / Workspace
  components/    # CodeBlock / ui（Badge、Status）
  api.ts         # REST + SSE client
  types.ts       # 前端契约类型
```

## 设计决策

- **MVP 无外部数据库**：`server/data/*.json` 持久化，接口与存储解耦，可替换 SQLite/Postgres。
- **代码编辑器未引入 Monaco**：轻量行号 + 深色编辑区（保持可编辑、可复制、可下载），减少依赖与构建体积。
- **SQL 永不自动执行**：所有 SQL 输出标记 `requires_confirmation: true`，UI 明确提示。
- **Mock 生成器与知识库同源**：模板只使用知识库中 verified 的 API，保证校验通过率（First-pass validation 目标 ≥70%）。
