# TC ScriptGen MVP 技术研发拆解

## 一、MVP 技术目标

### 产品目标

面向 TrinityCore C++ 开发者，将：

> 自然语言需求 → 可审核的 TrinityCore C++ 脚本

扩展为：

> 自然语言需求 → Requirement Schema → TrinityCore Knowledge RAG → Implementation Plan → C++ / Registration / SQL → Validation → Test Checklist → Developer Review

### MVP 成功标准

首期不追求：

* 自动提交 PR
* 自动部署服务器
* 自动修改生产数据库
* 完全自动编译通过

首期追求：

1. 能正确理解常见 TrinityCore 脚本需求
2. 能基于指定 TrinityCore 版本检索知识
3. 能生成结构化 C++ / Registration / SQL
4. 能发现常见 API / 注册 / SQL 问题
5. 能给开发者一套可执行的测试清单
6. 开发者可以在一个 Workspace 中完成审核、修改和导出

---

# 二、Epic 总览

```text
                         TC ScriptGen MVP
                               │
          ┌────────────────────┼────────────────────┐
          │                    │                    │
          ▼                    ▼                    ▼
       E2 Knowledge         E1 Generation        E3 Validation
          │                    │                    │
          └────────────────────┼────────────────────┘
                               │
                               ▼
                       E4 Developer
                         Workspace
```

推荐依赖：

```text
E2 Knowledge
     │
     ▼
E1 AI Generation
     │
     ▼
E3 Validation
     │
     ▼
E4 Workspace
```

但 E4 可以与 E1/E3 并行开发。

---

# 三、E2 TrinityCore Knowledge

## Epic Objective

建立「版本感知」的 TrinityCore 知识层，让 AI 不依赖模型记忆猜测 API。

---

## E2.1 Repository Ingestion

### Task

建立 TrinityCore 源码同步器。

输入：

```text
Git Repository
Branch / Tag
Commit SHA
```

输出：

```text
Repository Snapshot
```

数据：

```json
{
  "repository": "TrinityCore",
  "version": "3.3.5",
  "commit": "abc123",
  "indexed_at": "2026-08-08T00:00:00Z"
}
```

### 验收

* 可以导入指定 TrinityCore branch/tag
* 可以记录 commit SHA
* 相同 commit 不重复索引
* 不同版本可以并存

---

# E2.2 Source Parser

将源码拆成：

```text
Class
Function
Method
Enum
Constant
Macro
Include
Registration
SQL
Comment
```

例如：

```text
CreatureScript
 ├── Constructor
 ├── OnGossipHello
 ├── OnGossipSelect
 └── GetAI
```

### 验收

给定源码：

```cpp
class npc_example : public CreatureScript
```

系统可以检索：

```text
class = npc_example
base_class = CreatureScript
methods = [...]
```

---

# E2.3 API Knowledge Index

建立：

```text
API
├── Name
├── Signature
├── Header
├── Version
├── Example
├── Related Classes
└── Source Location
```

例如：

```json
{
  "name": "Player::CastSpell",
  "signature": "...",
  "header": "...",
  "version": "3.3.5",
  "source_location": "src/server/game/Entities/Player/Player.cpp"
}
```

---

# E2.4 Script Pattern Index

不要只索引 API。

还需要索引：

```text
CreatureScript examples
SpellScript examples
AuraScript examples
PlayerScript examples
GameObjectScript examples
QuestScript examples
```

核心价值：

> AI 不只是知道「有什么 API」，还知道「TrinityCore 项目通常怎么写」。

---

# E2.5 Registration Knowledge

单独建立：

```text
Script Class
      ↓
Registration Function
      ↓
AddSC_xxx
      ↓
ScriptLoader
```

用于解决非常常见的：

```text
代码生成了
但是服务器没有加载
```

问题。

---

# E2.6 Knowledge API

最终提供：

```text
GET /knowledge/search
```

支持：

```text
version
script_type
symbol
keyword
file
```

### E2 验收标准

核心指标：

```text
Top-5 Retrieval Hit Rate >= 85%
```

即：

> 给定一个脚本需求，Top 5 返回结果中至少有一个真正有用的 TrinityCore 实现参考。

---

# 四、E1 AI Generation

## Epic Objective

把自然语言需求转换成结构化、可验证的代码产物。

---

# E1.1 Requirement Schema

这是整个 AI 系统最重要的 Schema 之一。

建议：

```json
{
  "intent": "...",
  "script_type": "CreatureScript",
  "version": "3.3.5",

  "entities": {
    "npc": [],
    "player": [],
    "spell": [],
    "quest": [],
    "gameobject": []
  },

  "triggers": [],
  "conditions": [],
  "actions": [],
  "state": [],
  "persistence": [],

  "database_changes": [],

  "constraints": [],

  "missing_information": []
}
```

---

# E1.2 Requirement Parser

输入：

```text
自然语言
```

输出：

```text
Requirement Schema
```

要求：

* JSON Schema 严格校验
* 不允许自由格式输出
* 必须提供 confidence
* 必须提供 missing_information

---

# E1.3 Requirement Confirmation

如果：

```text
confidence < threshold
```

或者：

```text
required field missing
```

进入：

```text
WAITING_CONFIRMATION
```

例如：

```text
需求：
创建一个 NPC，玩家可以领取 Buff。
```

AI 应该问：

```text
Buff Spell ID 是多少？
```

而不是直接编造：

```text
Spell ID = 12345
```

---

# E1.4 Implementation Planner

Planner 输出：

```json
{
  "architecture": {},
  "files": [],
  "dependencies": [],
  "database_changes": [],
  "registration": {},
  "risks": []
}
```

注意：

> Planner 不负责生成最终代码。

这样可以把：

```text
理解需求
```

和：

```text
写代码
```

解耦。

---

# E1.5 C++ Generator

输入：

```text
Requirement
+
Implementation Plan
+
Knowledge Context
```

输出：

```text
CPP Files
```

要求：

* Structured Output
* 禁止未知 API
* API 必须尽可能来自 Knowledge Context
* 每个文件必须有 path
* 每个文件必须有 language

---

# E1.6 Registration Generator

独立于 C++ Generator。

输出：

```json
{
  "script_name": "npc_daily_buff",
  "registration_function": "AddSC_npc_daily_buff",
  "registration_content": "..."
}
```

原因：

Registration 是 TrinityCore 脚本最容易漏掉的部分之一。

---

# E1.7 SQL Generator

SQL 单独生成。

必须标记：

```json
{
  "requires_confirmation": true
}
```

MVP 原则：

> AI 永远不直接执行 SQL。

只生成：

```text
SQL Draft
```

---

# E1.8 Test Generator

自动生成：

```text
Functional
Boundary
Regression
Database
Deployment
```

例如：

```text
Level 59 → Cannot receive buff
Level 60 → Can receive buff
Second attempt → Rejected
Daily reset → Can receive again
```

---

# E1 验收标准

给定 20 个标准 TrinityCore Script Case：

```text
>= 90%
```

可以生成结构正确的 Output Schema。

同时：

```text
First-pass validation success >= 70%
```

---

# 五、E3 Validation

## Epic Objective

让系统回答：

> 「这段代码看起来像 TrinityCore 代码」之外，它是否真的满足项目约束？

---

# E3.1 C++ Syntax Validation

第一层：

```text
clang parser
```

检查：

```text
Syntax
Include
Declaration
Type
```

---

# E3.2 TrinityCore API Validation

使用 E2 API Index：

```text
Generated API
       │
       ▼
Knowledge Index
       │
       ├── Found
       ├── Version mismatch
       └── Unknown
```

例如：

```text
TC-API-001
Unknown API
```

---

# E3.3 Script Registration Validation

建立规则：

```text
Class Name
      ↓
Script Name
      ↓
AddSC Function
      ↓
Loader
```

检查：

```text
class exists
script name exists
AddSC exists
registration exists
```

---

# E3.4 SQL Validation

检查：

```text
Table
Column
ScriptName
Entry
SQL syntax
```

但需要明确：

> SQL 校验 ≠ SQL 执行。

---

# E3.5 Semantic Validation

让第二个 LLM / Reviewer 检查：

```text
Requirement
vs
Implementation
```

例如：

需求：

```text
每天只能领取一次
```

代码却没有 cooldown。

Validator：

```text
ERROR

TC-SEM-001

Daily restriction is not implemented.
```

---

# E3.6 Repair Loop

```text
Generate
   ↓
Validate
   ↓
Error?
 ┌─┴─┐
No  Yes
│    │
│    ▼
│  Repair
│    │
│    ▼
│ Validate
│    │
└────┘
```

限制：

```text
MAX_REPAIR_ATTEMPTS = 2
```

---

# E3 验收标准

20 个标准案例：

```text
Critical Error Detection >= 90%
False Positive <= 15%
```

Repair 后：

```text
Repair Success Rate >= 60%
```

---

# 六、E4 Developer Workspace

## Epic Objective

提供一个真正适合 TrinityCore C++ 开发者的 AI Coding Workspace。

---

# E4.1 Dashboard

核心功能：

```text
Create Generation
History
Project
Version
```

---

# E4.2 Requirement Review

必须支持：

```text
查看 AI 理解
修改字段
补充缺失信息
确认
```

---

# E4.3 Generation Workspace

核心区域：

```text
File Tree
Code Editor
Validation Panel
```

支持：

```text
C++
Registration
SQL
Test
```

---

# E4.4 Code Editing

MVP 支持：

```text
Edit
Copy
Download
Regenerate
```

暂不做：

```text
Git Commit
PR
Auto Deploy
```

---

# E4.5 Validation UI

显示：

```text
PASS
WARNING
ERROR
```

并且必须支持：

```text
Issue → File → Line
```

跳转。

---

# E4.6 Export

支持：

```text
Download ZIP
Download C++
Download SQL
Copy Registration
Copy Test Checklist
```

---

# 七、研发排期建议

## Sprint 0 — Foundation

```text
Repository
Database
Auth
API Skeleton
LLM Gateway
Job Queue
```

---

## Sprint 1 — Knowledge

```text
E2.1 Repository Ingestion
E2.2 Source Parser
E2.3 API Index
E2.4 Script Pattern Index
E2.6 Knowledge API
```

产出：

> 可查询的 TrinityCore Knowledge Base

---

## Sprint 2 — AI Generation

```text
E1.1 Requirement Schema
E1.2 Requirement Parser
E1.3 Confirmation
E1.4 Planner
E1.5 C++ Generator
E1.6 Registration Generator
E1.7 SQL Generator
E1.8 Test Generator
```

产出：

> Requirement → Structured Output

---

## Sprint 3 — Validation

```text
E3.1 C++ Validation
E3.2 API Validation
E3.3 Registration Validation
E3.4 SQL Validation
E3.5 Semantic Validation
E3.6 Repair Loop
```

产出：

> Generation → Validation → Repair

---

## Sprint 4 — Workspace

```text
E4.1 Dashboard
E4.2 Requirement Review
E4.3 Generation Workspace
E4.4 Code Editor
E4.5 Validation UI
E4.6 Export
```

产出：

> 完整 MVP Demo

---

# 八、MVP 最小可用闭环

如果团队资源有限，不建议第一版同时做所有能力。

最小闭环应该只有：

```text
                    ┌──────────────┐
                    │ User Request │
                    └──────┬───────┘
                           ▼
                  ┌──────────────────┐
                  │ Requirement      │
                  │ Schema           │
                  └────────┬─────────┘
                           ▼
                  ┌──────────────────┐
                  │ TrinityCore RAG  │
                  └────────┬─────────┘
                           ▼
                  ┌──────────────────┐
                  │ C++ Generator    │
                  └────────┬─────────┘
                           ▼
                  ┌──────────────────┐
                  │ Validator        │
                  └────────┬─────────┘
                           ▼
                  ┌──────────────────┐
                  │ Review Workspace │
                  └──────────────────┘
```

SQL、Registration、Test 可以作为同一 Pipeline 的附加输出。

---

# 九、第一批 Benchmark Case

正式开发前，建议先建立 20～30 个固定测试案例。

### Tier 1 — 基础脚本

```text
CreatureScript
GameObjectScript
PlayerScript
SpellScript
AuraScript
```

### Tier 2 — 常见业务

```text
NPC Gossip
NPC Reward
NPC Teleport
NPC Buff
Quest Reward
Custom Spell
Custom Aura
Item Interaction
GameObject Interaction
```

### Tier 3 — 复杂业务

```text
Cooldown
Daily Limit
Player State
Persistent State
Multiple NPC Interaction
Database-backed State
```

每个 Case 固定：

```text
Requirement
Expected Script Type
Expected API
Expected Registration
Expected SQL
Expected Validation
Expected Test Cases
```

这套 Benchmark 将成为整个项目的「AI 单元测试」。

---

# 十、最终研发优先级

```text
P0
├── Requirement Schema
├── TrinityCore Knowledge
├── C++ Generator
├── API Validator
├── Registration Validator
└── Developer Review Workspace

P1
├── SQL Generator
├── Semantic Validator
├── Auto Repair
├── Test Generator
└── Version Comparison

P2
├── Git Integration
├── PR Generation
├── Repository-aware Generation
├── Compile Sandbox
└── Server Test Automation
```

---

# 十一、最重要的架构原则

TC ScriptGen 不应该被设计成：

```text
User
 ↓
LLM
 ↓
Code
```

而应该是：

```text
                 ┌───────────────────┐
                 │ TrinityCore Repo  │
                 └─────────┬─────────┘
                           ▼
                 ┌───────────────────┐
                 │ Versioned         │
                 │ Knowledge Base    │
                 └─────────┬─────────┘
                           │
User ──► Requirement ──────┤
                           ▼
                 ┌───────────────────┐
                 │ Structured        │
                 │ Requirement       │
                 └─────────┬─────────┘
                           ▼
                 ┌───────────────────┐
                 │ Implementation    │
                 │ Planner           │
                 └─────────┬─────────┘
                           ▼
                 ┌───────────────────┐
                 │ Code Generator    │
                 └─────────┬─────────┘
                           ▼
                 ┌───────────────────┐
                 │ Deterministic     │
                 │ Validator         │
                 └─────────┬─────────┘
                           ▼
                 ┌───────────────────┐
                 │ AI Repair         │
                 └─────────┬─────────┘
                           ▼
                 ┌───────────────────┐
                 │ Human Review      │
                 └─────────┬─────────┘
                           ▼
                    Compile / Test
```

**这才是 TC ScriptGen 相对于通用 AI Coding Agent 的核心产品定位：不是「帮你写 C++」，而是「基于特定 TrinityCore 版本知识，生成一份经过规则校验、明确风险、可供开发者审核的 TrinityCore 脚本初稿」。**
