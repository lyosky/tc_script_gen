# TC ScriptGen Core Data Contracts

## MVP v1 — Requirement / Output / Knowledge / Validation

---

# 0. Contract 总览

四个核心契约：

```text
┌──────────────────────────┐
│ Requirement Schema       │
│ 用户需求 → 结构化意图     │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│ Knowledge Chunk Schema   │
│ TrinityCore 事实/模式     │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│ Output Schema            │
│ AI 生成的代码产物         │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│ Validation Rule Schema   │
│ 规则 + 检查结果           │
└──────────────────────────┘
```

---

# 1. 全局设计原则

## 1.1 所有 Schema 都必须带版本

```json
{
  "schema_version": "1.0"
}
```

未来修改时：

```text
1.0 → 1.1
```

表示向后兼容。

```text
1.x → 2.0
```

表示 Breaking Change。

---

# 2. Requirement Schema

## 2.1 设计目标

Requirement Schema 负责回答：

> 用户到底想让 TrinityCore 做什么？

它不负责描述最终 C++ 实现。

因此必须把：

```text
需求事实
```

和：

```text
AI 推断
```

区分开。

---

## 2.2 Requirement JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://tc-scriptgen.dev/schema/requirement/v1.json",
  "title": "TC ScriptGen Requirement",
  "type": "object",
  "additionalProperties": false,

  "required": [
    "schema_version",
    "requirement_id",
    "raw_requirement",
    "trinitycore_version",
    "intent",
    "script_type",
    "entities",
    "triggers",
    "conditions",
    "actions",
    "state",
    "database_changes",
    "constraints",
    "missing_information",
    "confidence"
  ],

  "properties": {

    "schema_version": {
      "type": "string",
      "const": "1.0"
    },

    "requirement_id": {
      "type": "string",
      "format": "uuid"
    },

    "raw_requirement": {
      "type": "string",
      "minLength": 1,
      "maxLength": 10000
    },

    "trinitycore_version": {
      "type": "string",
      "minLength": 1
    },

    "intent": {
      "$ref": "#/$defs/Intent"
    },

    "script_type": {
      "$ref": "#/$defs/ScriptType"
    },

    "entities": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Entity"
      }
    },

    "triggers": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Trigger"
      }
    },

    "conditions": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Condition"
      }
    },

    "actions": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Action"
      }
    },

    "state": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/State"
      }
    },

    "database_changes": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/DatabaseChange"
      }
    },

    "constraints": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Constraint"
      }
    },

    "missing_information": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/MissingInformation"
      }
    },

    "assumptions": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Assumption"
      },
      "default": []
    },

    "confidence": {
      "type": "number",
      "minimum": 0,
      "maximum": 1
    }
  },

  "$defs": {

    "Intent": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "summary",
        "goal"
      ],
      "properties": {
        "summary": {
          "type": "string"
        },
        "goal": {
          "type": "string"
        }
      }
    },

    "ScriptType": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "type",
        "confidence",
        "source"
      ],
      "properties": {
        "type": {
          "type": "string",
          "enum": [
            "CreatureScript",
            "CreatureAI",
            "GameObjectScript",
            "PlayerScript",
            "SpellScript",
            "AuraScript",
            "QuestScript",
            "ItemScript",
            "WorldScript",
            "CommandScript",
            "AreaTriggerScript",
            "SceneScript",
            "TransportScript",
            "Unknown"
          ]
        },
        "confidence": {
          "type": "number",
          "minimum": 0,
          "maximum": 1
        },
        "source": {
          "type": "string",
          "enum": [
            "user",
            "inferred",
            "verified"
          ]
        }
      }
    },

    "Entity": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "entity_type",
        "name",
        "value",
        "value_status"
      ],
      "properties": {
        "entity_type": {
          "type": "string",
          "enum": [
            "npc",
            "player",
            "spell",
            "item",
            "quest",
            "gameobject",
            "area",
            "map",
            "faction",
            "aura",
            "unknown"
          ]
        },

        "name": {
          "type": "string"
        },

        "value": {
          "type": [
            "string",
            "number",
            "integer",
            "null"
          ]
        },

        "value_status": {
          "type": "string",
          "enum": [
            "provided",
            "inferred",
            "verified",
            "missing"
          ]
        },

        "description": {
          "type": "string"
        }
      }
    },

    "Trigger": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "type",
        "description"
      ],
      "properties": {
        "type": {
          "type": "string",
          "enum": [
            "gossip",
            "spell_cast",
            "aura_apply",
            "quest_accept",
            "quest_complete",
            "item_use",
            "gameobject_use",
            "player_login",
            "player_level_change",
            "combat",
            "death",
            "timer",
            "command",
            "unknown"
          ]
        },
        "description": {
          "type": "string"
        }
      }
    },

    "Condition": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "description",
        "operator"
      ],
      "properties": {
        "description": {
          "type": "string"
        },
        "operator": {
          "type": "string",
          "enum": [
            "AND",
            "OR",
            "NOT",
            "UNKNOWN"
          ]
        },

        "value": {
          "type": [
            "string",
            "number",
            "integer",
            "boolean",
            "null"
          ]
        }
      }
    },

    "Action": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "type",
        "description"
      ],
      "properties": {
        "type": {
          "type": "string",
          "enum": [
            "cast_spell",
            "give_item",
            "remove_item",
            "give_quest",
            "complete_quest",
            "teleport",
            "modify_money",
            "modify_reputation",
            "send_message",
            "open_gossip",
            "close_gossip",
            "modify_aura",
            "save_state",
            "load_state",
            "custom",
            "unknown"
          ]
        },

        "description": {
          "type": "string"
        },

        "target": {
          "type": "string"
        },

        "parameters": {
          "type": "object",
          "additionalProperties": true
        }
      }
    },

    "State": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "name",
        "description",
        "persistence"
      ],
      "properties": {
        "name": {
          "type": "string"
        },

        "description": {
          "type": "string"
        },

        "persistence": {
          "type": "string",
          "enum": [
            "none",
            "memory",
            "session",
            "player",
            "database",
            "unknown"
          ]
        }
      }
    },

    "DatabaseChange": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "database",
        "operation",
        "description"
      ],
      "properties": {
        "database": {
          "type": "string",
          "enum": [
            "world",
            "characters",
            "auth",
            "hotfix",
            "unknown"
          ]
        },

        "operation": {
          "type": "string",
          "enum": [
            "INSERT",
            "UPDATE",
            "DELETE",
            "SELECT",
            "CREATE",
            "NONE",
            "UNKNOWN"
          ]
        },

        "table": {
          "type": "string"
        },

        "description": {
          "type": "string"
        },

        "required": {
          "type": "boolean"
        }
      }
    },

    "Constraint": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "description",
        "severity"
      ],
      "properties": {
        "description": {
          "type": "string"
        },

        "severity": {
          "type": "string",
          "enum": [
            "hard",
            "soft"
          ]
        }
      }
    },

    "MissingInformation": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "field",
        "reason",
        "severity"
      ],
      "properties": {
        "field": {
          "type": "string"
        },

        "reason": {
          "type": "string"
        },

        "severity": {
          "type": "string",
          "enum": [
            "blocking",
            "warning"
          ]
        }
      }
    },

    "Assumption": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "description",
        "risk"
      ],
      "properties": {
        "description": {
          "type": "string"
        },

        "risk": {
          "type": "string",
          "enum": [
            "low",
            "medium",
            "high"
          ]
        }
      }
    }
  }
}
```

---

# 3. Requirement Schema 示例

用户输入：

> 创建一个 NPC，当玩家达到 60 级后可以领取 Buff，每天只能领取一次。

解析结果：

```json
{
  "schema_version": "1.0",
  "requirement_id": "7a3c1d4e-7c11-4b01-a123-123456789001",

  "raw_requirement": "创建一个 NPC，当玩家达到 60 级后可以领取 Buff，每天只能领取一次。",

  "trinitycore_version": "3.3.5",

  "intent": {
    "summary": "创建一个可提供每日 Buff 的 NPC",
    "goal": "满足等级条件后允许玩家每天领取一次 Buff"
  },

  "script_type": {
    "type": "CreatureScript",
    "confidence": 0.96,
    "source": "inferred"
  },

  "entities": [
    {
      "entity_type": "npc",
      "name": "Buff NPC",
      "value": null,
      "value_status": "missing"
    },
    {
      "entity_type": "spell",
      "name": "Buff Spell",
      "value": null,
      "value_status": "missing"
    }
  ],

  "triggers": [
    {
      "type": "gossip",
      "description": "玩家与 NPC 交互"
    }
  ],

  "conditions": [
    {
      "description": "玩家等级 >= 60",
      "operator": "AND",
      "value": 60
    },
    {
      "description": "当天尚未领取 Buff",
      "operator": "AND"
    }
  ],

  "actions": [
    {
      "type": "cast_spell",
      "description": "对玩家施加 Buff"
    },
    {
      "type": "save_state",
      "description": "记录玩家当天已经领取"
    }
  ],

  "state": [
    {
      "name": "daily_buff_claim",
      "description": "记录玩家是否已经领取当天 Buff",
      "persistence": "unknown"
    }
  ],

  "database_changes": [],

  "constraints": [
    {
      "description": "每天只能领取一次",
      "severity": "hard"
    }
  ],

  "missing_information": [
    {
      "field": "npc.entry",
      "reason": "未提供 NPC Entry",
      "severity": "blocking"
    },
    {
      "field": "spell.id",
      "reason": "未提供 Buff Spell ID",
      "severity": "blocking"
    }
  ],

  "assumptions": [],

  "confidence": 0.91
}
```

---

# 4. Output Schema

## 4.1 设计目标

Output Schema 描述：

> AI 最终到底生成了什么。

核心原则：

```text
一个 Generation
      │
      ├── summary
      ├── implementation_plan
      ├── files
      ├── registration
      ├── database
      ├── tests
      ├── validation_summary
      └── risks
```

---

## 4.2 Output JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://tc-scriptgen.dev/schema/output/v1.json",
  "title": "TC ScriptGen Output",
  "type": "object",
  "additionalProperties": false,

  "required": [
    "schema_version",
    "generation_id",
    "status",
    "summary",
    "implementation_plan",
    "files",
    "registration",
    "database",
    "tests",
    "risks"
  ],

  "properties": {

    "schema_version": {
      "type": "string",
      "const": "1.0"
    },

    "generation_id": {
      "type": "string",
      "format": "uuid"
    },

    "status": {
      "type": "string",
      "enum": [
        "draft",
        "validated",
        "warning",
        "needs_review",
        "failed"
      ]
    },

    "summary": {
      "type": "string"
    },

    "implementation_plan": {
      "$ref": "#/$defs/ImplementationPlan"
    },

    "files": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/File"
      }
    },

    "registration": {
      "$ref": "#/$defs/Registration"
    },

    "database": {
      "$ref": "#/$defs/Database"
    },

    "tests": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/TestCase"
      }
    },

    "risks": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Risk"
      }
    }
  },

  "$defs": {

    "ImplementationPlan": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "script_type",
        "architecture",
        "dependencies",
        "files"
      ],

      "properties": {

        "script_type": {
          "type": "string"
        },

        "architecture": {
          "type": "string"
        },

        "dependencies": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },

        "files": {
          "type": "array",
          "items": {
            "type": "string"
          }
        }
      }
    },

    "File": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "path",
        "language",
        "content",
        "purpose"
      ],

      "properties": {

        "path": {
          "type": "string"
        },

        "language": {
          "type": "string",
          "enum": [
            "cpp",
            "h",
            "sql",
            "text"
          ]
        },

        "content": {
          "type": "string"
        },

        "purpose": {
          "type": "string"
        }
      }
    },

    "Registration": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "required",
        "script_names",
        "content"
      ],

      "properties": {

        "required": {
          "type": "boolean"
        },

        "script_names": {
          "type": "array",
          "items": {
            "type": "string"
          }
        },

        "registration_function": {
          "type": [
            "string",
            "null"
          ]
        },

        "content": {
          "type": "string"
        }
      }
    },

    "Database": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "required",
        "statements"
      ],

      "properties": {

        "required": {
          "type": "boolean"
        },

        "statements": {
          "type": "array",
          "items": {
            "$ref": "#/$defs/SQLStatement"
          }
        }
      }
    },

    "SQLStatement": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "database",
        "sql",
        "purpose",
        "requires_confirmation"
      ],

      "properties": {

        "database": {
          "type": "string",
          "enum": [
            "world",
            "characters",
            "auth",
            "hotfix"
          ]
        },

        "sql": {
          "type": "string"
        },

        "purpose": {
          "type": "string"
        },

        "requires_confirmation": {
          "type": "boolean"
        }
      }
    },

    "TestCase": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "id",
        "category",
        "description",
        "expected_result"
      ],

      "properties": {

        "id": {
          "type": "string"
        },

        "category": {
          "type": "string",
          "enum": [
            "functional",
            "boundary",
            "regression",
            "database",
            "deployment"
          ]
        },

        "description": {
          "type": "string"
        },

        "expected_result": {
          "type": "string"
        }
      }
    },

    "Risk": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "description",
        "severity",
        "requires_manual_review"
      ],

      "properties": {

        "description": {
          "type": "string"
        },

        "severity": {
          "type": "string",
          "enum": [
            "low",
            "medium",
            "high",
            "critical"
          ]
        },

        "requires_manual_review": {
          "type": "boolean"
        }
      }
    }
  }
}
```

---

# 5. Output 示例

```json
{
  "schema_version": "1.0",

  "generation_id": "7a3c1d4e-7c11-4b01-a123-123456789002",

  "status": "warning",

  "summary": "生成一个 CreatureScript，用于提供每日 Buff。",

  "implementation_plan": {
    "script_type": "CreatureScript",

    "architecture": "使用 Gossip 交互检查等级与每日领取状态。",

    "dependencies": [
      "ScriptMgr.h",
      "Creature.h",
      "Player.h"
    ],

    "files": [
      "npc_daily_buff.cpp"
    ]
  },

  "files": [
    {
      "path": "npc_daily_buff.cpp",
      "language": "cpp",
      "purpose": "NPC Script implementation",
      "content": "// generated C++..."
    }
  ],

  "registration": {
    "required": true,
    "script_names": [
      "npc_daily_buff"
    ],
    "registration_function": "AddSC_npc_daily_buff",
    "content": "void AddSC_npc_daily_buff() { ... }"
  },

  "database": {
    "required": true,
    "statements": [
      {
        "database": "world",
        "sql": "UPDATE creature_template SET ScriptName = 'npc_daily_buff' WHERE entry = 12345;",
        "purpose": "Bind NPC to script",
        "requires_confirmation": true
      }
    ]
  },

  "tests": [
    {
      "id": "TC-TEST-001",
      "category": "boundary",
      "description": "Level 59 player interacts with NPC",
      "expected_result": "Buff cannot be claimed"
    },
    {
      "id": "TC-TEST-002",
      "category": "functional",
      "description": "Level 60 player claims buff",
      "expected_result": "Buff is applied"
    },
    {
      "id": "TC-TEST-003",
      "category": "functional",
      "description": "Player claims buff twice in one day",
      "expected_result": "Second claim is rejected"
    }
  ],

  "risks": [
    {
      "description": "Daily persistence strategy requires project-specific verification.",
      "severity": "high",
      "requires_manual_review": true
    }
  ]
}
```

---

# 6. Knowledge Chunk Schema

## 6.1 设计目标

Knowledge Chunk 不是简单的：

```text
文本 + embedding
```

而应该是：

```text
文本
+
来源
+
版本
+
符号
+
知识类型
+
验证状态
+
关系
```

这样 RAG 才能真正做到版本感知。

---

## 6.2 Knowledge Chunk JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://tc-scriptgen.dev/schema/knowledge-chunk/v1.json",
  "title": "TC ScriptGen Knowledge Chunk",
  "type": "object",
  "additionalProperties": false,

  "required": [
    "schema_version",
    "chunk_id",
    "knowledge_type",
    "title",
    "content",
    "source",
    "version",
    "symbols",
    "tags",
    "verification"
  ],

  "properties": {

    "schema_version": {
      "type": "string",
      "const": "1.0"
    },

    "chunk_id": {
      "type": "string"
    },

    "knowledge_type": {
      "type": "string",
      "enum": [
        "api",
        "class",
        "function",
        "enum",
        "constant",
        "macro",
        "script_pattern",
        "registration",
        "sql",
        "configuration",
        "documentation",
        "example"
      ]
    },

    "title": {
      "type": "string"
    },

    "content": {
      "type": "string"
    },

    "source": {
      "$ref": "#/$defs/Source"
    },

    "version": {
      "$ref": "#/$defs/Version"
    },

    "symbols": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Symbol"
      }
    },

    "tags": {
      "type": "array",
      "items": {
        "type": "string"
      }
    },

    "relationships": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/Relationship"
      },
      "default": []
    },

    "verification": {
      "$ref": "#/$defs/Verification"
    },

    "metadata": {
      "type": "object",
      "additionalProperties": true
    }
  },

  "$defs": {

    "Source": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "repository",
        "commit",
        "path"
      ],

      "properties": {

        "repository": {
          "type": "string"
        },

        "commit": {
          "type": "string"
        },

        "branch": {
          "type": [
            "string",
            "null"
          ]
        },

        "path": {
          "type": "string"
        },

        "line_start": {
          "type": [
            "integer",
            "null"
          ]
        },

        "line_end": {
          "type": [
            "integer",
            "null"
          ]
        }
      }
    },

    "Version": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "trinitycore_version",
        "version_status"
      ],

      "properties": {

        "trinitycore_version": {
          "type": "string"
        },

        "version_status": {
          "type": "string",
          "enum": [
            "verified",
            "inherited",
            "unknown"
          ]
        }
      }
    },

    "Symbol": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "name",
        "symbol_type"
      ],

      "properties": {

        "name": {
          "type": "string"
        },

        "symbol_type": {
          "type": "string",
          "enum": [
            "class",
            "method",
            "function",
            "enum",
            "constant",
            "macro",
            "table",
            "column",
            "script"
          ]
        },

        "signature": {
          "type": [
            "string",
            "null"
          ]
        }
      }
    },

    "Relationship": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "type",
        "target"
      ],

      "properties": {

        "type": {
          "type": "string",
          "enum": [
            "inherits",
            "calls",
            "registers",
            "uses",
            "related_to",
            "implemented_by",
            "defined_in"
          ]
        },

        "target": {
          "type": "string"
        }
      }
    },

    "Verification": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "status",
        "verified_at"
      ],

      "properties": {

        "status": {
          "type": "string",
          "enum": [
            "source_verified",
            "parser_verified",
            "manually_verified",
            "unverified"
          ]
        },

        "verified_at": {
          "type": "string",
          "format": "date-time"
        },

        "verified_by": {
          "type": [
            "string",
            "null"
          ]
        }
      }
    }
  }
}
```

---

# 7. Knowledge Chunk 示例

```json
{
  "schema_version": "1.0",

  "chunk_id": "tc335-creaturescript-001",

  "knowledge_type": "script_pattern",

  "title": "CreatureScript Gossip Pattern",

  "content": "Example implementation of a CreatureScript using GossipHello and GossipSelect.",

  "source": {
    "repository": "TrinityCore/TrinityCore",
    "commit": "abc123",
    "branch": "3.3.5",
    "path": "src/server/scripts/Example/example.cpp",
    "line_start": 100,
    "line_end": 180
  },

  "version": {
    "trinitycore_version": "3.3.5",
    "version_status": "verified"
  },

  "symbols": [
    {
      "name": "CreatureScript",
      "symbol_type": "class"
    },
    {
      "name": "OnGossipHello",
      "symbol_type": "method"
    },
    {
      "name": "OnGossipSelect",
      "symbol_type": "method"
    }
  ],

  "tags": [
    "CreatureScript",
    "Gossip",
    "NPC",
    "3.3.5"
  ],

  "relationships": [
    {
      "type": "implements",
      "target": "CreatureScript"
    }
  ],

  "verification": {
    "status": "source_verified",
    "verified_at": "2026-08-08T00:00:00Z",
    "verified_by": null
  }
}
```

---

# 8. Knowledge Retrieval Contract

RAG 不应该直接把 Chunk 原样塞给 LLM。

建议增加统一 Retrieval Result：

```json
{
  "chunk_id": "tc335-creaturescript-001",
  "score": 0.94,
  "rerank_score": 0.91,

  "relevance": "high",

  "reason": [
    "same TrinityCore version",
    "same script type",
    "contains Gossip pattern"
  ],

  "chunk": {
    "...": "Knowledge Chunk"
  }
}
```

AI Context Builder 最终只允许使用：

```text
relevance = high
```

或者：

```text
rerank_score >= threshold
```

的知识。

---

# 9. Validation Rule Schema

## 9.1 设计目标

Validation Rule 必须是：

> 可配置、可版本化、可执行、可解释的规则。

而不是把所有校验逻辑写死在 Prompt 中。

---

## 9.2 Validation Rule JSON Schema

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://tc-scriptgen.dev/schema/validation-rule/v1.json",
  "title": "TC ScriptGen Validation Rule",
  "type": "object",
  "additionalProperties": false,

  "required": [
    "schema_version",
    "rule_id",
    "name",
    "category",
    "severity",
    "scope",
    "description",
    "implementation",
    "version_constraints",
    "enabled"
  ],

  "properties": {

    "schema_version": {
      "type": "string",
      "const": "1.0"
    },

    "rule_id": {
      "type": "string"
    },

    "name": {
      "type": "string"
    },

    "category": {
      "type": "string",
      "enum": [
        "syntax",
        "api",
        "script",
        "registration",
        "database",
        "semantic",
        "security",
        "compatibility"
      ]
    },

    "severity": {
      "type": "string",
      "enum": [
        "info",
        "warning",
        "error",
        "critical"
      ]
    },

    "scope": {
      "type": "string",
      "enum": [
        "cpp",
        "header",
        "registration",
        "sql",
        "requirement",
        "output",
        "cross_file",
        "semantic"
      ]
    },

    "description": {
      "type": "string"
    },

    "implementation": {
      "$ref": "#/$defs/Implementation"
    },

    "version_constraints": {
      "type": "array",
      "items": {
        "$ref": "#/$defs/VersionConstraint"
      }
    },

    "enabled": {
      "type": "boolean"
    },

    "auto_repair": {
      "type": "boolean",
      "default": false
    },

    "repair_strategy": {
      "type": [
        "string",
        "null"
      ]
    }
  },

  "$defs": {

    "Implementation": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "type"
      ],

      "properties": {

        "type": {
          "type": "string",
          "enum": [
            "regex",
            "ast",
            "symbol_lookup",
            "schema_lookup",
            "sql_parser",
            "llm",
            "custom"
          ]
        },

        "config": {
          "type": "object",
          "additionalProperties": true
        }
      }
    },

    "VersionConstraint": {
      "type": "object",
      "additionalProperties": false,

      "required": [
        "version",
        "behavior"
      ],

      "properties": {

        "version": {
          "type": "string"
        },

        "behavior": {
          "type": "string",
          "enum": [
            "allow",
            "deny",
            "override"
          }
        }
      }
    }
  }
}
```

---

# 10. Validation Rule 示例

## TC-API-001

```json
{
  "schema_version": "1.0",

  "rule_id": "TC-API-001",

  "name": "Unknown TrinityCore API",

  "category": "api",

  "severity": "error",

  "scope": "cpp",

  "description": "Generated code references an API symbol that cannot be found in the verified TrinityCore knowledge index.",

  "implementation": {
    "type": "symbol_lookup",
    "config": {
      "index": "trinitycore_api",
      "require_version_match": true
    }
  },

  "version_constraints": [
    {
      "version": "3.3.5",
      "behavior": "allow"
    }
  ],

  "enabled": true,

  "auto_repair": true,

  "repair_strategy": "Replace unknown API only when an equivalent verified API exists."
}
```

---

# 11. Validation Result Schema

Validation Rule 是：

> 「怎么检查」

Validation Result 是：

> 「这次检查发生了什么」

两者必须分开。

---

## 11.1 Result

```json
{
  "validation_id": "val-001",

  "generation_id": "gen-001",

  "status": "warning",

  "summary": {
    "total": 12,
    "passed": 9,
    "warnings": 2,
    "errors": 1,
    "critical": 0
  },

  "issues": [
    {
      "rule_id": "TC-API-001",
      "severity": "error",

      "message": "Unknown TrinityCore API: Player::FooBar",

      "file": "npc_daily_buff.cpp",

      "line": 42,

      "column": 12,

      "code_context": "player->FooBar();",

      "suggestion": "Verify API availability for TrinityCore 3.3.5.",

      "auto_repairable": false
    }
  ]
}
```

---

# 12. 四个 Schema 的关系

最终数据流固定为：

```text
                    User
                     │
                     ▼
             ┌───────────────┐
             │ Requirement   │
             │ Schema        │
             └───────┬───────┘
                     │
                     │
          ┌──────────▼──────────┐
          │ Knowledge Retrieval │
          └──────────┬──────────┘
                     │
                     ▼
             ┌───────────────┐
             │ Knowledge     │
             │ Chunk Schema  │
             └───────┬───────┘
                     │
                     ▼
             ┌───────────────┐
             │ LLM Generator │
             └───────┬───────┘
                     │
                     ▼
             ┌───────────────┐
             │ Output Schema │
             └───────┬───────┘
                     │
                     ▼
             ┌───────────────┐
             │ Validation    │
             │ Rules         │
             └───────┬───────┘
                     │
                     ▼
             ┌───────────────┐
             │ Validation    │
             │ Result        │
             └───────┬───────┘
                     │
              ┌──────┴──────┐
              ▼             ▼
           PASS/WARN       ERROR
              │             │
              │             ▼
              │         AI Repair
              │             │
              │             ▼
              │        Re-validation
              │
              ▼
        Developer Review
```

---

# 13. Schema 间的核心 ID 关系

```text
Project
  │
  └── Generation
        │
        ├── Requirement
        │      └── requirement_id
        │
        ├── Knowledge Retrieval
        │      └── chunk_id[]
        │
        ├── Output
        │      └── generation_id
        │
        └── Validation
               └── rule_id[]
```

因此建议数据库层至少保证：

```text
generation.id
requirement.id
knowledge_chunk.id
validation_rule.rule_id
validation_result.id
```

之间可以完整追溯。

---

# 14. AI Prompt 的输入契约

以后不要再让 Prompt 自己拼一大坨字符串。

统一：

```json
{
  "requirement": {},
  "knowledge": [],
  "output_contract": {},
  "validation_constraints": []
}
```

例如 C++ Generator：

```text
SYSTEM

You are a TrinityCore C++ implementation generator.

You MUST:

1. Follow the Requirement Schema.
2. Use only verified Knowledge Chunks when referencing TrinityCore APIs.
3. Do not invent API names.
4. Follow the Implementation Plan.
5. Return output matching Output Schema.
6. Mark uncertain behavior as a risk.
7. Never execute SQL.
```

然后：

```json
{
  "requirement": "...",

  "knowledge": [
    {
      "chunk_id": "...",
      "content": "..."
    }
  ],

  "implementation_plan": {},

  "output_schema": "TC ScriptGen Output v1.0"
}
```

---

# 15. 四个契约的「禁止事项」

## Requirement

禁止：

```text
❌ 直接包含 C++ 实现
❌ 猜测不存在的 Entry ID
❌ 把 AI 推断当成用户事实
```

---

## Knowledge

禁止：

```text
❌ 没有 TrinityCore version
❌ 没有 commit
❌ 没有 source path
❌ 未验证内容标记为 verified
```

---

## Output

禁止：

```text
❌ 只有代码没有文件路径
❌ SQL 没有 requires_confirmation
❌ 不标记风险
❌ 输出无法被 JSON Schema 校验
```

---

## Validation Rule

禁止：

```text
❌ 只存在 Prompt 中
❌ 无 rule_id
❌ 无 severity
❌ 无 version constraint
❌ 无法定位代码位置
```

---

# 16. MVP v1 冻结规则

这四个 Schema 在 MVP 阶段建议遵守：

### Rule 1

**Breaking Change 不直接修改 Schema。**

必须：

```text
v1.0
v1.1
v2.0
```

明确升级。

### Rule 2

AI 所有结构化输出必须通过 JSON Schema。

### Rule 3

Knowledge 必须带 TrinityCore version + commit。

### Rule 4

任何「AI 猜测」不得伪装成「verified」。

### Rule 5

Validation Rule 与 Validation Result 分离。

### Rule 6

SQL 永远是：

```text
generated
+
requires_confirmation
```

而不是：

```text
generated
+
executed
```

### Rule 7

最终产品状态必须保持：

```text
AI Generated
      ↓
Machine Validated
      ↓
Developer Reviewed
      ↓
Compiled / Tested
```

而不是：

```text
AI Generated
      ↓
Production Ready
```

---

# 17. 最终建议的代码仓库结构

这四个契约本身应该进入代码仓库，而不是只存在 PRD：

```text
contracts/
│
├── requirement/
│   └── v1.json
│
├── output/
│   └── v1.json
│
├── knowledge/
│   └── chunk-v1.json
│
├── validation/
│   ├── rule-v1.json
│   └── result-v1.json
│
└── examples/
    ├── requirement/
    ├── output/
    ├── knowledge/
    └── validation/
```

同时建立：

```text
tests/
└── contracts/
    ├── requirement_test.json
    ├── output_test.json
    ├── knowledge_test.json
    └── validation_test.json
```

CI 每次提交自动执行：

```text
Schema Validation
        ↓
Example Validation
        ↓
Backward Compatibility Check
        ↓
Contract Test
```

---

# 18. 最终冻结版本

MVP 第一版可以正式冻结为：

| Contract          | Version | 核心职责                     |
| ----------------- | ------: | ------------------------ |
| Requirement       |   `1.0` | 描述用户真正想做什么               |
| Knowledge Chunk   |   `1.0` | 描述经过版本确认的 TrinityCore 知识 |
| Output            |   `1.0` | 描述 AI 生成了什么              |
| Validation Rule   |   `1.0` | 描述系统如何检查生成结果             |
| Validation Result |   `1.0` | 描述本次检查发现了什么              |

最关键的一点：

> **Requirement 是产品的“输入语言”，Knowledge 是产品的“事实来源”，Output 是产品的“交付物”，Validation 是产品的“可信度机制”。**

四者确定后，后续 Prompt、RAG、Agent、Validator、API 和 Figma Workspace 都应该围绕这四个契约开发，而不是各自定义一套数据结构。
