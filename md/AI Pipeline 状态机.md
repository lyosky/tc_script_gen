# TC ScriptGen AI Pipeline 状态机

## 1. Pipeline 总览

```text
                         ┌──────────────┐
                         │    CREATED   │
                         └──────┬───────┘
                                │
                                ▼
                      ┌──────────────────┐
                      │ ANALYZING        │
                      │ Requirement      │
                      └────────┬─────────┘
                               │
                               ▼
                      ┌──────────────────┐
                      │ REQUIREMENT      │
                      │ VALIDATION       │
                      └────────┬─────────┘
                               │
                    ┌──────────┴──────────┐
                    │                     │
              Need Confirmation       Complete
                    │                     │
                    ▼                     ▼
          ┌───────────────────┐   ┌─────────────────┐
          │ WAITING_CONFIRMATION│  │ RETRIEVING     │
          └─────────┬─────────┘   │ KNOWLEDGE      │
                    │             └────────┬────────┘
                    │                      │
                    └──────────────────────┘
                                           │
                                           ▼
                                  ┌─────────────────┐
                                  │ PLANNING        │
                                  └────────┬────────┘
                                           │
                                           ▼
                                  ┌─────────────────┐
                                  │ GENERATING      │
                                  │ C++             │
                                  └────────┬────────┘
                                           │
                                           ▼
                                  ┌─────────────────┐
                                  │ GENERATING      │
                                  │ REGISTRATION    │
                                  └────────┬────────┘
                                           │
                                           ▼
                                  ┌─────────────────┐
                                  │ GENERATING SQL  │
                                  └────────┬────────┘
                                           │
                                           ▼
                                  ┌─────────────────┐
                                  │ VALIDATING      │
                                  └────────┬────────┘
                                           │
                          ┌────────────────┼────────────────┐
                          │                │                │
                         PASS           WARNING           ERROR
                          │                │                │
                          │                │                ▼
                          │                │        ┌──────────────┐
                          │                │        │ REPAIRING    │
                          │                │        └──────┬───────┘
                          │                │               │
                          │                │               ▼
                          │                │        ┌──────────────┐
                          │                │        │ VALIDATING   │
                          │                │        │ AGAIN        │
                          │                │        └──────┬───────┘
                          │                │               │
                          └────────────────┴───────────────┘
                                           │
                                           ▼
                                  ┌─────────────────┐
                                  │ TEST_GENERATING │
                                  └────────┬────────┘
                                           │
                                           ▼
                                  ┌─────────────────┐
                                  │ COMPLETED       │
                                  └─────────────────┘
```

---

# 2. State Definitions

| State                | 含义          | 可重试 |
| -------------------- | ----------- | --: |
| CREATED              | 任务创建        |   是 |
| ANALYZING            | AI 正在理解需求   |   是 |
| WAITING_CONFIRMATION | 等待用户确认      |   否 |
| RETRIEVING           | 检索知识库       |   是 |
| PLANNING             | 制定实现方案      |   是 |
| GENERATING           | 生成代码        |   是 |
| VALIDATING           | 代码校验        |   是 |
| REPAIRING            | AI 自动修复     |   是 |
| TEST_GENERATING      | 生成测试清单      |   是 |
| COMPLETED            | 完成          |   - |
| WARNING              | 完成但存在风险     |   - |
| NEEDS_REVIEW         | 无法自动确认      |   - |
| FAILED               | Pipeline 失败 |   是 |

---

# 3. Requirement Parser

## Input

```json
{
  "requirement": "...",
  "trinitycore_version": "3.3.5",
  "script_type": "auto"
}
```

## Output

```json
{
  "script_type": "CreatureScript",
  "confidence": 0.96,
  "entities": {
    "npc_entry": null,
    "spell_id": null
  },
  "conditions": [],
  "actions": [],
  "constraints": [],
  "missing_information": []
}
```

---

# 4. Requirement Validator

检查四类问题：

### 4.1 Completeness

关键字段是否缺失。

### 4.2 Consistency

需求内部是否冲突。

### 4.3 Supportability

当前 TrinityCore 版本是否支持该功能。

### 4.4 Ambiguity

是否存在多个合理实现方案。

---

# 5. Confirmation Rule

以下信息缺失时进入：

```text
WAITING_CONFIRMATION
```

例如：

```text
NPC Entry
Spell ID
Quest ID
GameObject Entry
核心业务规则
```

非关键字段可以使用：

```text
TODO
PLACEHOLDER
```

---

# 6. Knowledge Retrieval

## Query Construction

由结构化需求生成：

```text
TrinityCore Version
+
Script Type
+
API
+
Feature
+
Existing Pattern
```

例如：

```text
3.3.5
CreatureScript
GossipHello
GossipSelect
CastSpell
daily cooldown
```

---

## Retrieval Pipeline

```text
Query
 ↓
Metadata Filter
 ↓
Vector Search
 ↓
Keyword Search
 ↓
Reranking
 ↓
Deduplication
 ↓
Top K
```

推荐：

```text
Top K = 8
```

最终上下文建议控制在：

```text
8 ~ 15 个高相关知识片段
```

而不是把整个 TrinityCore 源码塞给 LLM。

---

# 7. Implementation Planner

Planner 不生成最终业务代码。

只负责回答：

> 「应该怎么实现？」

输出：

```json
{
  "script_type": "CreatureScript",
  "architecture": {
    "gossip": true,
    "ai": false
  },
  "files": [
    "npc_daily_buff.cpp"
  ],
  "dependencies": [
    "ScriptMgr.h",
    "Creature.h"
  ],
  "database_changes": [
    "creature_template.ScriptName"
  ],
  "risks": [
    "Daily persistence"
  ]
}
```

---

# 8. Code Generation

代码生成器只能使用：

```text
Structured Requirement
+
Implementation Plan
+
Verified Knowledge
+
Output Schema
```

禁止：

```text
根据模型记忆随意猜测 TrinityCore API
```

---

# 9. Output Contract

C++ Generator 必须返回：

```json
{
  "files": [
    {
      "path": "npc_daily_buff.cpp",
      "language": "cpp",
      "content": "..."
    }
  ]
}
```

Registration Generator：

```json
{
  "function": "AddSC_npc_daily_buff",
  "content": "..."
}
```

SQL Generator：

```json
{
  "database": "world",
  "statements": [
    {
      "content": "...",
      "requires_confirmation": true
    }
  ]
}
```

---

# 10. Validator Architecture

Validator 分为四层：

```text
                 Generated Output
                       │
          ┌────────────┼────────────┐
          ▼            ▼            ▼
      C++ Parser   Rule Engine   API Index
          │            │            │
          └────────────┼────────────┘
                       ▼
                Validation Result
                       │
                       ▼
                  LLM Reviewer
```

---

# 11. Validator Rules

## C++ Rules

```text
TC-CPP-001
Invalid C++ syntax

TC-CPP-002
Missing required include

TC-CPP-003
Invalid inheritance

TC-CPP-004
Invalid function signature
```

## Script Rules

```text
TC-SCRIPT-001
Script class not registered

TC-SCRIPT-002
ScriptName mismatch

TC-SCRIPT-003
AddSC function missing
```

## API Rules

```text
TC-API-001
Unknown TrinityCore API

TC-API-002
Potential version mismatch

TC-API-003
Parameter mismatch
```

## Database Rules

```text
TC-DB-001
ScriptName mismatch

TC-DB-002
Entry missing

TC-DB-003
Unsupported SQL structure
```

---

# 12. Validation Decision

```text
                    Validation
                        │
          ┌─────────────┼──────────────┐
          │             │              │
        PASS          WARNING         ERROR
          │             │              │
          │             │              ▼
          │             │         Repair Counter
          │             │              │
          │             │        ┌─────┴─────┐
          │             │       < 2          >= 2
          │             │        │             │
          │             │        ▼             ▼
          │             │    REPAIRING    NEEDS_REVIEW
          │             │        │
          │             │        ▼
          │             │    VALIDATING
          │             │
          └─────────────┴───────────────┐
                                        ▼
                                  TEST_GENERATING
```

---

# 13. Repair Strategy

AI Repair 输入：

```json
{
  "original_code": "...",
  "validation_errors": [
    {
      "code": "TC-API-003",
      "message": "..."
    }
  ],
  "verified_context": []
}
```

AI 必须：

1. 只修复已发现的问题
2. 尽量减少代码变化
3. 不改变业务需求
4. 不引入未经验证的新 API
5. 返回修改说明

---

# 14. Repair Limit

默认：

```text
MAX_REPAIR_ATTEMPTS = 2
```

例如：

```text
第一次生成
 ↓
Validation ERROR
 ↓
Repair #1
 ↓
Validation ERROR
 ↓
Repair #2
 ↓
仍 ERROR
 ↓
NEEDS_REVIEW
```

不允许无限循环。

---

# 15. Test Generator

测试生成器输入：

```text
Requirement
+
Implementation Plan
+
Generated Code
+
Validation
```

输出：

```json
{
  "functional": [],
  "boundary": [],
  "regression": [],
  "database": []
}
```

---

# 16. 最终状态

### COMPLETED

所有核心步骤完成且没有阻断问题。

### WARNING

生成完成，但存在：

* API 不确定
* SQL 需要人工确认
* 持久化行为不确定
* 版本兼容性风险

### NEEDS_REVIEW

系统无法可靠判断。

UI：

```text
⚠ Needs Developer Review
```

而不是：

```text
✓ Ready to Use
```

---

# 17. SSE Event Contract

前端订阅：

```text
GET /api/v1/generations/{id}/events
```

事件格式：

```text
event: generation.started
data: {"generation_id":"..."}

event: requirement.parsed
data: {"confidence":0.96}

event: knowledge.searching
data: {"query":"CreatureScript Gossip..."}

event: planning.completed
data: {"files":["npc_daily_buff.cpp"]}

event: code.generated
data: {"files":1}

event: validation.completed
data: {"status":"WARNING"}

event: test.generated
data: {"count":12}

event: generation.completed
data: {"status":"WARNING"}
```

---

# 18. Pipeline Observability

每一个 Node 都必须记录：

```text
generation_id
step
model
prompt_version
input_tokens
output_tokens
latency
status
error
created_at
```

重点监控：

```text
Requirement Parse Success Rate
Knowledge Retrieval Hit Rate
Generation Success Rate
Validation Error Rate
Repair Success Rate
First-pass Validation Rate
Generation Latency
LLM Cost
```

---

# 19. 最终 AI Pipeline

最终生产架构：

```text
┌──────────────────────────────────────────────────────────────┐
│                        USER REQUIREMENT                      │
└────────────────────────────┬─────────────────────────────────┘
                             ▼
                  ┌──────────────────────┐
                  │ Requirement Parser   │
                  └──────────┬───────────┘
                             ▼
                  ┌──────────────────────┐
                  │ Requirement Validator│
                  └──────────┬───────────┘
                             │
                    Missing? │
                       ┌─────┴─────┐
                      YES          NO
                       │            │
                       ▼            ▼
                 User Confirm   Knowledge RAG
                                    │
                                    ▼
                            Implementation Planner
                                    │
                                    ▼
                              C++ Generator
                                    │
                                    ▼
                         Registration Generator
                                    │
                                    ▼
                              SQL Generator
                                    │
                                    ▼
                               Validator
                                    │
                       ┌────────────┼────────────┐
                       ▼            ▼            ▼
                     PASS        WARNING       ERROR
                       │            │            │
                       │            │       Repair ≤ 2
                       │            │            │
                       └────────────┴────────────┘
                                    │
                                    ▼
                              Test Generator
                                    │
                                    ▼
                            FINAL AI DRAFT
                                    │
                                    ▼
                          HUMAN DEVELOPER REVIEW
                                    │
                         ┌──────────┴──────────┐
                         ▼                     ▼
                       ACCEPT                EDIT
                         │                     │
                         └──────────┬──────────┘
                                    ▼
                              LOCAL COMPILE
                                    │
                                    ▼
                              SERVER TEST
```

**关键原则：**

> AI Pipeline 的终点不是「代码生成成功」，而是「生成一套带验证结果和测试清单的可审核开发初稿」。

因此，产品 UI 最终应该明确区分三个状态：

```text
AI Generated
      ↓
Validation Result
      ↓
Developer Verified
```

而不能把：

```text
AI Generated
```

直接等同于：

```text
Production Ready
```
