下面是一版偏**产品规划 + 功能设计**的完整 PRD，重点围绕「加速 TrinityCore C++ 脚本开发效率」，并把 AI 生成与人工审核、编译测试之间的边界明确下来。

# TC ScriptGen 产品需求文档（PRD）

**产品名称：** TC ScriptGen
**产品定位：** 面向 TrinityCore C++ 开发者的 AI 脚本初稿生成与开发辅助工具
**文档版本：** V1.0
**产品阶段：** MVP / 首期规划

---

## 1. 产品概述

### 1.1 产品背景

TrinityCore 二次开发过程中，大量脚本需求具有较强的模式化特征，例如：

* NPC 对话与 Gossip
* Creature AI
* SpellScript / AuraScript
* Quest 脚本
* GameObject 脚本
* Event / 定时器逻辑
* Script 注册
* SQL 数据库绑定
* 测试与验证

开发者通常需要在理解需求后，查阅 TrinityCore 源码、已有脚本、API、注册方式及数据库结构，再完成 C++ 编写、注册、SQL 配置、编译和服务器测试。

真正消耗时间的往往并不只是「写代码」，而是：

> 查资料 → 找相似实现 → 确定 API → 编写脚本 → 注册 → SQL → 编译 → 修复错误 → 测试

TC ScriptGen 的目标是将其中大量重复性工作前置自动化。

### 1.2 产品定义

TC ScriptGen 是一个**AI 驱动的 TrinityCore 脚本初稿生成工具**。

用户输入自然语言需求后，系统结合：

1. 结构化 Prompt
2. TrinityCore 知识库
3. 代码生成能力
4. 代码结构校验器
5. SQL / 注册规则
6. 测试清单生成

输出一套**可审核、可修改、可编译验证的脚本开发初稿**。

产品不直接替代开发者完成最终代码交付，而是定位为：

> **AI 编程助手 + TrinityCore 专用知识工具 + 脚本开发脚手架**

---

# 2. 产品目标

## 2.1 核心目标

**显著缩短 TrinityCore C++ 开发者从需求到可编译脚本初稿的时间。**

核心价值链：

> 自然语言需求
> ↓
> 需求结构化
> ↓
> TrinityCore API / 示例检索
> ↓
> C++ 脚本生成
> ↓
> Script 注册生成
> ↓
> SQL 绑定生成
> ↓
> 静态规则校验
> ↓
> 测试清单
> ↓
> 人工审核
> ↓
> 编译与服务器测试

## 2.2 非目标

首期不追求：

* 自动修改 TrinityCore 源码
* 自动提交 Git Commit
* 自动部署服务器
* 自动执行生产环境操作
* 无人工审核直接上线
* 完全替代 C++ 开发者
* 保证 AI 生成代码 100% 正确

产品必须始终保持：

> **AI 负责生成和辅助，开发者负责审核、编译和最终验证。**

---

# 3. 用户画像

## 3.1 核心用户

### TrinityCore C++ 开发者

典型特征：

* 熟悉 C++
* 能阅读 TrinityCore 源码
* 有脚本开发需求
* 经常编写 NPC / Spell / Quest / Creature 等脚本
* 熟悉基本 Git、编译和数据库操作
* 不希望反复搜索已有脚本和 API

### 用户核心痛点

| 痛点        | 具体表现                             |
| --------- | -------------------------------- |
| 查资料耗时     | 需要在源码中搜索类似实现                     |
| API 记忆成本高 | TrinityCore API 较多，版本差异也容易造成误用   |
| 模板代码重复    | 大量 Script / AI / 注册代码高度模式化       |
| 注册容易遗漏    | C++ 写完后还需要处理 Script 注册           |
| SQL 容易遗漏  | 脚本与数据库 Entry / ScriptName 绑定容易忘记 |
| 调试成本高     | AI 代码可能生成成功，但编译或运行时才暴露问题         |
| 测试不完整     | 开发者知道代码怎么写，却不一定知道需要测试哪些场景        |

---

# 4. 核心产品原则

## 4.1 生成的是「初稿」，不是「最终代码」

产品所有输出默认标记为：

> AI Generated / Draft

开发者必须进行人工审核。

## 4.2 输出必须可解释

AI 不仅输出代码，还应说明：

* 使用了什么 Script 类型
* 为什么选择该 API
* 需要修改哪些文件
* 是否需要 SQL
* 需要绑定什么 Entry
* 需要测试哪些场景
* 哪些地方存在不确定性

## 4.3 尽可能使用 TrinityCore 真实知识

避免纯通用 LLM 生成。

优先依据：

* TrinityCore 源码
* 官方 API / 文档
* 项目中的现有脚本
* Script 注册方式
* 数据库结构
* 已验证的代码模式

## 4.4 安全边界优先

AI 可以生成：

* C++
* SQL
* 注册代码
* 测试清单

但默认不允许 AI 自动：

* 修改用户源码
* 执行 SQL
* 执行 Git 操作
* 编译生产代码
* 部署服务器

---

# 5. MVP 产品范围

MVP 聚焦「从自然语言需求生成完整脚本开发初稿」。

## 5.1 MVP 核心能力

### P0

1. 自然语言需求输入
2. 需求结构化
3. TrinityCore 知识检索
4. C++ Script 生成
5. Script 注册代码生成
6. SQL 绑定生成
7. 代码规则校验
8. 测试清单生成
9. AI 生成结果展示
10. 人工编辑与复制

### P1

1. 相似脚本推荐
2. 代码差异对比
3. 多版本 TrinityCore 支持
4. 编译错误辅助修复
5. 项目上下文导入
6. 历史生成记录

### P2

1. IDE 插件
2. Git 集成
3. 自动编译
4. 自动测试
5. 自动生成 Pull Request
6. 项目级 Agent

---

# 6. 核心用户流程

## 6.1 主流程

```text
进入 TC ScriptGen
      ↓
输入需求
      ↓
选择 TrinityCore 版本
      ↓
AI 分析需求
      ↓
识别 Script 类型
      ↓
检索知识库
      ↓
生成代码
      ↓
生成注册代码
      ↓
判断是否需要 SQL
      ↓
生成 SQL
      ↓
代码规则校验
      ↓
生成测试清单
      ↓
展示生成结果
      ↓
开发者审核 / 修改
      ↓
复制或导出
      ↓
本地编译
      ↓
服务器测试
```

---

# 7. 功能设计

## 7.1 需求输入

### 功能描述

用户使用自然语言描述需要开发的 TrinityCore 功能。

### 示例

```text
创建一个 NPC，玩家与 NPC 对话后：

1. 如果玩家等级达到 60 级；
2. NPC 显示一个 Gossip 选项；
3. 点击后给玩家一个 Buff；
4. 每天只能使用一次；
5. 使用后 NPC 提示剩余冷却时间。
```

### 输入区域

支持：

* 自然语言
* Markdown
* 代码片段
* SQL 片段
* 已有脚本

### 辅助信息

用户可以选择：

* TrinityCore 版本
* Script 类型
* 目标 NPC / Spell / Quest Entry
* 是否需要 SQL
* 是否基于已有脚本修改

---

# 8. 需求结构化

AI 首先不直接写代码，而是将自然语言需求转换为结构化规格。

### 示例

```json
{
  "script_type": "CreatureScript",
  "behavior": [
    "GossipHello",
    "GossipSelect"
  ],
  "conditions": [
    "player_level >= 60",
    "daily_usage == false"
  ],
  "actions": [
    "cast_spell",
    "show_cooldown"
  ],
  "database_binding": {
    "required": true,
    "type": "creature_template"
  }
}
```

### 价值

减少：

> 用户需求 → AI 直接猜代码

转变为：

> 用户需求 → 结构化规格 → 代码

同时便于后续：

* 校验
* 修改
* 重新生成
* 测试
* 保存

---

# 9. TrinityCore 知识库

## 9.1 知识库目标

为 AI 提供 TrinityCore 专属上下文，降低通用 LLM 对 TrinityCore API、注册方式和代码结构的误判。

## 9.2 知识来源

主要包括：

### 源码

* Script 基类
* AI 类
* SpellScript
* AuraScript
* QuestScript
* CreatureScript
* GameObjectScript
* 注册机制
* 常用 Hook

### 数据库

* creature_template
* gameobject_template
* spell
* quest
* ScriptName
* 相关绑定关系

### 示例代码

对 TrinityCore 中已有脚本进行：

* 分类
* 切片
* 向量化 / 索引
* 元数据标记

### 知识元数据

每条知识应包含：

```text
版本
类别
文件路径
类名
API
示例代码
用途
适用场景
注意事项
```

---

# 10. AI Prompt 系统

采用结构化 Prompt，而不是单一大 Prompt。

## 10.1 Prompt 层级

```text
System Prompt
    ↓
TrinityCore Rules
    ↓
Version Context
    ↓
Retrieved Knowledge
    ↓
User Requirement
    ↓
Output Schema
```

## 10.2 输出约束

AI 必须按照固定结构返回：

```text
1. 需求理解
2. 实现方案
3. 文件变更列表
4. C++ Script
5. Script 注册
6. SQL
7. 风险与注意事项
8. 测试清单
```

这样可以避免只返回一段 C++，导致开发者还需要自己补齐其他工作。

---

# 11. C++ 脚本生成

## 11.1 支持范围

MVP 优先支持：

* CreatureScript
* CreatureAI
* ScriptedAI
* SpellScript
* AuraScript
* PlayerScript
* GameObjectScript
* QuestScript

### 优先级

| 类型               | MVP |
| ---------------- | --- |
| CreatureScript   | P0  |
| CreatureAI       | P0  |
| SpellScript      | P0  |
| AuraScript       | P0  |
| GameObjectScript | P1  |
| QuestScript      | P1  |
| PlayerScript     | P1  |

## 11.2 输出要求

生成代码必须包含：

* Header
* Class
* Constructor
* 必要 Hook
* 业务逻辑
* 注册函数
* 必要注释

同时标记：

```text
[AI Generated]
[Needs Review]
```

---

# 12. Script 注册生成

AI 自动识别：

* Script 类名
* 注册函数
* ScriptLoader
* 对应注册方式

输出独立区域：

```cpp
void AddSC_example_script()
{
    new npc_example();
}
```

如果不同 TrinityCore 版本注册方式存在差异，应根据版本上下文生成。

---

# 13. SQL 生成

## 13.1 自动判断

AI 根据脚本类型判断是否需要数据库绑定。

例如：

```text
CreatureScript
    ↓
是否绑定 NPC Entry？
    ↓
需要
    ↓
生成 creature_template ScriptName SQL
```

## 13.2 SQL 输出

SQL 与 C++ 分离展示：

```sql
UPDATE creature_template
SET ScriptName = 'npc_example'
WHERE entry = 12345;
```

同时显示：

> ⚠ 请确认 Entry 是否正确。

默认禁止自动执行。

---

# 14. 代码校验器

代码校验器是产品区别于普通 ChatGPT 类工具的重要能力。

## 14.1 校验层级

### Level 1：语法 / 格式

检查：

* C++ 基础语法
* 括号
* Include
* 类结构

### Level 2：TrinityCore API

检查：

* API 是否存在
* Hook 是否存在
* 参数数量
* 参数类型
* 常见 API 使用方式

### Level 3：Script 规则

检查：

* Script 是否注册
* 类名是否匹配
* 注册函数是否存在
* SQL ScriptName 是否一致

### Level 4：数据库规则

检查：

* Entry 是否缺失
* ScriptName 是否一致
* SQL 类型是否正确

---

# 15. 校验结果

采用风险等级：

### 🟢 PASS

没有发现明显问题。

### 🟡 WARNING

可能存在问题，需要人工确认。

### 🔴 ERROR

明确存在问题，需要修改。

示例：

```text
🔴 ERROR

Script npc_test 未找到对应注册。

建议：
AddSC_npc_test()
```

或者：

```text
🟡 WARNING

当前 API 在 TrinityCore 版本 XXX 中可能存在版本差异。

建议：
确认 CreatureAI::Reset 的当前签名。
```

---

# 16. 测试清单生成

AI 根据需求自动生成测试 Checklist。

例如：

```text
□ 玩家等级 < 60 时不能使用
□ 玩家等级 = 60 时可以使用
□ 第一次使用成功
□ 第二次使用被每日限制拦截
□ Buff 正确添加
□ 重启服务器后每日状态符合预期
□ NPC Gossip 正常显示
□ SQL ScriptName 正确绑定
□ 服务器编译通过
```

测试清单必须同时覆盖：

### 功能测试

验证业务逻辑。

### 边界测试

验证：

* 最小等级
* 最大等级
* 重复点击
* 重复施法
* 空值
* 无效 Entry

### 回归测试

确认不会影响已有系统。

---

# 17. 生成结果页面

页面采用「开发工作台」模式。

## 左侧

需求：

```text
用户需求
```

## 中间

AI 生成内容：

```text
Implementation
C++
Registration
SQL
Test
```

## 右侧

校验：

```text
✓ API
✓ Registration
⚠ SQL
✓ Structure
```

---

# 18. 代码编辑体验

支持：

* 代码高亮
* 编辑
* 复制
* 下载
* Diff
* 重新生成
* 局部重新生成

### 局部重新生成

例如用户选择：

```cpp
GossipSelect(...)
```

点击：

> 重新生成此函数

AI 只修改当前函数，而不是重新生成整个项目。

---

# 19. AI 生成控制

用户可以指定：

### 生成粒度

* 只生成 C++
* C++ + 注册
* C++ + 注册 + SQL
* 完整开发包

### 风格

* 最小实现
* 标准 TrinityCore 风格
* 带详细注释

默认：

> **标准 TrinityCore 风格 + 最小必要实现**

---

# 20. 版本管理

TrinityCore 不同版本可能存在：

* API 差异
* Script 注册差异
* 数据库结构差异
* 类名变化
* Hook 变化

因此用户首次进入项目时需要选择：

```text
TrinityCore Version

[ 3.3.5 ]
[ master ]
[ 自定义版本 ]
```

AI 生成时必须把版本作为核心上下文。

---

# 21. 项目上下文

P1 支持用户导入：

```text
/src/server/scripts
/src/server/game
/sql
```

系统分析用户项目后建立：

```text
Project Context
```

用于理解：

* 当前 ScriptLoader
* 项目已有 Script
* 命名规范
* 文件结构
* 自定义 API
* 已有 SQL

这样可以从：

> 「生成一个 TrinityCore 脚本」

升级到：

> 「在我的 TrinityCore 项目里生成符合现有代码风格的脚本。」

---

# 22. 历史记录

每次生成保存：

```text
需求
版本
Prompt
Knowledge Context
生成结果
校验结果
修改记录
```

用户可以：

* 查看历史
* 恢复版本
* 对比版本
* 重新生成

---

# 23. MVP 页面规划

## 页面 1：首页

核心入口：

```text
What do you want to build?

[ 输入 TrinityCore 脚本需求 ]

TrinityCore Version
[ 3.3.5 ▼ ]

[ Generate ]
```

---

## 页面 2：生成中

展示 AI 工作流：

```text
✓ 分析需求
✓ 识别 Script 类型
✓ 检索 TrinityCore API
✓ 匹配示例
● 生成代码
○ 校验代码
○ 生成测试
```

---

## 页面 3：结果页

Tabs：

```text
Overview
C++
Registration
SQL
Validation
Test
```

---

## 页面 4：项目

展示：

```text
Project
├── Scripts
├── Knowledge
├── Generations
└── Settings
```

---

# 24. 核心数据模型

## Project

```text
id
name
trinitycore_version
repository
created_at
updated_at
```

## Generation

```text
id
project_id
requirement
structured_requirement
generated_code
registration_code
sql
test_cases
validation_result
created_at
```

## Knowledge

```text
id
version
type
title
content
source
metadata
embedding
```

## ValidationResult

```text
status
errors[]
warnings[]
suggestions[]
```

---

# 25. 技术架构

```text
                 ┌─────────────────┐
                 │   Web / IDE UI  │
                 └────────┬────────┘
                          │
                          ▼
                 ┌─────────────────┐
                 │  Generation API │
                 └────────┬────────┘
                          │
              ┌───────────┴───────────┐
              ▼                       ▼
      ┌───────────────┐       ┌───────────────┐
      │ Prompt Engine │       │ Knowledge RAG │
      └───────┬───────┘       └───────┬───────┘
              │                       │
              └───────────┬───────────┘
                          ▼
                   ┌─────────────┐
                   │     LLM     │
                   └──────┬──────┘
                          │
                          ▼
                 ┌─────────────────┐
                 │ Output Processor│
                 └────────┬────────┘
                          ▼
                 ┌─────────────────┐
                 │ Code Validator  │
                 └────────┬────────┘
                          ▼
                 ┌─────────────────┐
                 │ Generation View │
                 └─────────────────┘
```

---

# 26. AI 生成架构

建议采用多阶段 Pipeline，而不是一次性生成。

```text
Requirement Parser
        ↓
Script Type Classifier
        ↓
Knowledge Retrieval
        ↓
Implementation Planner
        ↓
Code Generator
        ↓
Registration Generator
        ↓
SQL Generator
        ↓
Validator
        ↓
Repair / Regenerate
        ↓
Test Generator
```

### 核心原则

如果 Validator 发现错误：

```text
生成
 ↓
校验
 ↓
发现问题
 ↓
AI 修复
 ↓
再次校验
```

但设置最大循环次数，例如：

```text
Max Repair Attempts = 2
```

防止 AI 无限自我修复。

---

# 27. MVP 优先级

| 功能               | 优先级 |
| ---------------- | --- |
| 自然语言需求输入         | P0  |
| TrinityCore 版本选择 | P0  |
| 需求结构化            | P0  |
| TrinityCore 知识库  | P0  |
| C++ 生成           | P0  |
| 注册代码生成           | P0  |
| SQL 生成           | P0  |
| 代码校验             | P0  |
| 测试清单             | P0  |
| 结果编辑             | P0  |
| Copy / Download  | P0  |
| 历史记录             | P1  |
| 相似代码推荐           | P1  |
| 项目上下文            | P1  |
| 编译错误修复           | P1  |
| Git 集成           | P2  |
| IDE 插件           | P2  |
| 自动编译             | P2  |
| 自动部署             | P2  |

---

# 28. 核心指标

## 28.1 效率指标

### 首稿生成时间

目标：

> 从需求输入到完整初稿 ≤ 60 秒

### 开发时间节省

目标：

> 相比传统方式，单个简单脚本开发耗时降低 50%+

---

## 28.2 质量指标

### 首次编译通过率

定义：

> AI 初稿未经人工修改即可成功编译的比例。

MVP 目标：

> ≥ 60%

后续目标：

> ≥ 80%

### API 正确率

> 生成代码调用正确 TrinityCore API 的比例。

### 注册完整率

> C++、注册代码、SQL 三者能够正确关联的比例。

---

# 29. 产品核心指标体系

建议建立北极星指标：

> **每周成功完成的 AI 辅助 TrinityCore 脚本开发数**

辅助指标：

```text
需求 → 生成转化率
生成成功率
校验通过率
首次编译通过率
人工修改率
脚本完成率
平均生成时间
单脚本平均节省时间
7 日留存
30 日留存
```

尤其关注：

> **AI 生成代码最终被开发者实际采用的比例**

而不是单纯追求生成次数。

---

# 30. 风险与解决方案

| 风险               | 解决方案                    |
| ---------------- | ----------------------- |
| AI 幻觉 API        | RAG + API 校验            |
| TrinityCore 版本差异 | 强制选择版本                  |
| SQL 错误           | SQL 单独校验 + 人工确认         |
| 生成代码无法编译         | Validator + 编译测试        |
| AI 修改过多          | 支持局部重新生成                |
| 用户盲目复制代码         | 明确 AI Draft 状态          |
| 知识库过时            | 绑定 Git Commit / Version |
| 自定义项目差异          | Project Context         |
| AI 无限修复          | 最大修复次数                  |
| 自动执行风险           | MVP 禁止自动执行              |

---

# 31. MVP 验收标准

一个完整的 MVP 需求：

> 「创建一个等级达到 60 的 NPC，玩家与其交互后可以获得一个 Buff，每日只能使用一次。」

系统至少能够输出：

### ① 需求分析

识别：

```text
CreatureScript
Gossip
Level Condition
Spell Cast
Daily Cooldown
```

### ② C++ Script

生成可读的 TrinityCore C++ 初稿。

### ③ 注册代码

生成对应 Script 注册。

### ④ SQL

生成 NPC 与 ScriptName 的绑定 SQL。

### ⑤ 校验

至少检查：

```text
Script 类结构
API
注册
ScriptName
SQL
```

### ⑥ 测试清单

至少覆盖：

```text
等级不足
等级满足
首次使用
重复使用
Buff
每日限制
NPC Gossip
```

### ⑦ 风险提示

例如：

```text
⚠ Daily cooldown 的持久化方式需要根据项目实际需求确认。
```

---

# 32. 产品路线图

## Phase 1：MVP

目标：

> **让开发者能够用自然语言生成一套完整 TrinityCore 脚本初稿。**

能力：

```text
需求
→ C++
→ 注册
→ SQL
→ 校验
→ 测试
```

---

## Phase 2：Developer Copilot

目标：

> **让 TC ScriptGen 理解开发者自己的项目。**

加入：

* 项目代码导入
* 项目 RAG
* 相似脚本
* Diff
* 历史版本
* 编译错误分析

---

## Phase 3：IDE Agent

目标：

> **从“生成代码”升级为“协助完成开发任务”。**

支持：

```text
需求
 ↓
修改代码
 ↓
生成 SQL
 ↓
运行校验
 ↓
编译
 ↓
分析错误
 ↓
修复
 ↓
重新编译
```

但仍保留：

> **开发者最终确认机制**

---

# 33. 产品定位总结

TC ScriptGen 不应该被定位成：

> 「一个会写 C++ 的 AI」

而应该定位成：

> **「TrinityCore 专用 AI 开发助手」**

它的核心竞争力不是单纯的大模型代码生成，而是：

```text
TrinityCore 知识
       +
结构化需求
       +
代码生成
       +
注册 / SQL 自动补全
       +
版本上下文
       +
代码校验
       +
测试清单
       +
人工审核边界
```

最终形成完整闭环：

> **需求 → 理解 → 检索 → 生成 → 校验 → 审核 → 编译 → 测试**

产品成功的标准也不是「AI 写出了多少代码」，而是：

> **开发者完成一个 TrinityCore 脚本所需要的时间显著下降，同时代码质量和可控性保持在可接受范围内。**


