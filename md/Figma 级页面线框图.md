# TC ScriptGen — Figma 级 MVP 页面设计规范

## 0. Design System

### 0.1 Desktop Frame

默认设计尺寸：

* Frame：1440 × 900
* 最小支持：1280 × 800
* Content Max Width：1280px
* Sidebar：240px
* Header：64px
* Page Padding：24px

### 0.2 Layout

```text
┌──────────────────────────────────────────────────────────────┐
│ Header                                                       │
├───────────────┬──────────────────────────────────────────────┤
│               │                                              │
│ Sidebar       │ Main Content                                 │
│ 240px         │                                              │
│               │                                              │
│               │                                              │
└───────────────┴──────────────────────────────────────────────┘
```

### 0.3 UI 风格

整体定位：

> Developer Tool / AI Coding Workspace

视觉关键词：

* 深色代码工作区
* 浅色管理界面
* 高信息密度
* 少装饰
* 强调代码与状态
* 类似 GitHub / VS Code / Linear 的开发者产品体验

### 0.4 核心颜色

```text
Primary      #6366F1
Success      #22C55E
Warning      #F59E0B
Error        #EF4444
Info         #3B82F6

Background   #F8FAFC
Surface      #FFFFFF
Border       #E2E8F0
Text         #0F172A
Muted        #64748B

Code BG      #0F172A
Code Text    #E2E8F0
```

---

# 1. App Shell

## 1.1 Sidebar

```text
┌───────────────────────┐
│ ⚡ TC ScriptGen        │
├───────────────────────┤
│                       │
│  Dashboard            │
│  + New Generation     │
│                       │
│  Workspace             │
│  History              │
│                       │
│  ───────────────────  │
│                       │
│  Project               │
│  My TrinityCore       │
│                       │
│  3.3.5                 │
│                       │
│  ───────────────────  │
│                       │
│  Settings              │
│                       │
│                       │
│  👤 Developer          │
└───────────────────────┘
```

### Sidebar 状态

Active Item：

```text
background: #EEF2FF
color: #4F46E5
```

---

# 2. Dashboard

## 2.1 目标

用户打开产品后的第一操作：

> 输入需求 → Generate

---

## 2.2 Wireframe

```text
┌──────────────────────────────────────────────────────────────┐
│ Dashboard                                      + New Script  │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│  Build your TrinityCore script                               │
│                                                              │
│  Describe what you want to build.                            │
│  TC ScriptGen will generate a reviewable first draft.        │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │                                                        │  │
│  │  创建一个 NPC，当玩家达到 60 级后可以领取 Buff。       │  │
│  │  每天只能领取一次。                                    │  │
│  │                                                        │  │
│  │                                                        │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  TrinityCore Version       Script Type                       │
│  ┌───────────────────┐     ┌──────────────────────────┐     │
│  │ 3.3.5          ▼  │     │ Auto Detect           ▼  │     │
│  └───────────────────┘     └──────────────────────────┘     │
│                                                              │
│                                      [ Generate Script ]     │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│ Recent Generations                                           │
│                                                              │
│ NPC Daily Buff       3.3.5     ✓ Passed       2 min ago     │
│ Custom Aura          3.3.5     ⚠ Warning      1 hour ago    │
│ Quest Reward         master    ✓ Passed       Yesterday     │
└──────────────────────────────────────────────────────────────┘
```

---

## 2.3 Requirement Input

Textarea：

* Height：180px
* Placeholder：

```text
Describe your TrinityCore script...

Example:
Create an NPC that gives players a buff when
they reach level 60. The buff can only be
obtained once per day.
```

底部显示：

```text
Markdown supported
0 / 5000
```

---

## 2.4 Generate Button

默认：

```text
Generate Script
```

点击后：

```text
Analyzing Requirement...
```

按钮 disabled。

---

# 3. Requirement Review

## 3.1 页面目标

在 AI 写代码之前，让开发者确认：

> AI 到底理解了什么。

---

## 3.2 Wireframe

```text
┌──────────────────────────────────────────────────────────────┐
│ ← Back                     Requirement Review                │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│ Original Requirement                                         │
│ ┌────────────────────────────────────────────────────────┐  │
│ │ 创建一个 NPC，当玩家达到 60 级后可以领取 Buff。       │  │
│ │ 每天只能领取一次。                                    │  │
│ └────────────────────────────────────────────────────────┘  │
│                                                              │
│ AI Understanding                                             │
│                                                              │
│ ┌────────────────────────────────────────────────────────┐  │
│ │ Script Type      CreatureScript                       │  │
│ │ Confidence       96%                                  │  │
│ │                                                        │  │
│ │ Level Condition  >= 60                                │  │
│ │ Action           Cast Spell                           │  │
│ │ Limit            Once per day                         │  │
│ └────────────────────────────────────────────────────────┘  │
│                                                              │
│ Missing Information                                          │
│                                                              │
│ ⚠ NPC Entry is missing                                     │
│ ⚠ Buff Spell ID is missing                                 │
│                                                              │
│ NPC Entry                                                   │
│ ┌──────────────────────────┐                                │
│ │ 12345                    │                                │
│ └──────────────────────────┘                                │
│                                                              │
│ Buff Spell ID                                               │
│ ┌──────────────────────────┐                                │
│ │ 67890                    │                                │
│ └──────────────────────────┘                                │
│                                                              │
│                         [ Cancel ] [ Confirm & Generate ]   │
└──────────────────────────────────────────────────────────────┘
```

---

## 3.3 Interaction

### AI 没有发现缺失信息

直接：

```text
[ Confirm & Generate ]
```

### 存在关键缺失信息

显示：

```text
⚠ Required information missing
```

但允许：

```text
[ Generate with placeholders ]
```

---

# 4. Generation Progress

## 4.1 Wireframe

```text
┌──────────────────────────────────────────────────────────────┐
│ Generating Script                                            │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│                    Creating your script                      │
│                                                              │
│  ✓ Analyze requirement                                      │
│  ✓ Identify Script type                                     │
│  ✓ Search TrinityCore knowledge                             │
│  ✓ Create implementation plan                               │
│  ● Generate C++                                             │
│  ○ Generate registration                                    │
│  ○ Generate SQL                                             │
│  ○ Validate code                                            │
│  ○ Generate tests                                           │
│                                                              │
│              ─────────────────────────                       │
│                         62%                                  │
│                                                              │
│                  This may take ~30 sec                       │
└──────────────────────────────────────────────────────────────┘
```

---

# 5. Generation Workspace

这是整个产品最核心页面。

## 5.1 Frame

```text
┌──────────────────────────────────────────────────────────────┐
│ NPC Daily Buff                       #GEN-1024   ● Warning   │
├──────────────────────────────────────────────────────────────┤
│ Overview │ C++ │ Registration │ SQL │ Validation │ Test      │
├──────────┬─────────────────────────────────────┬─────────────┤
│          │                                     │             │
│ Context  │                                     │ Validation  │
│          │                                     │             │
│ Script   │          CODE EDITOR                │ ✓ Structure │
│ Creature │                                     │ ✓ API       │
│          │                                     │ ✓ Register  │
│ Version  │                                     │ ⚠ SQL       │
│ 3.3.5    │                                     │             │
│          │                                     │             │
│ Files    │                                     │             │
│ cpp      │                                     │             │
│ sql      │                                     │             │
│          │                                     │             │
└──────────┴─────────────────────────────────────┴─────────────┘
│ [Copy] [Download] [Regenerate]              [Review Complete] │
└──────────────────────────────────────────────────────────────┘
```

---

# 6. Workspace Header

左：

```text
← Back

NPC Daily Buff
```

中：

```text
3.3.5
```

右：

```text
● WARNING
```

操作：

```text
Regenerate
Export
Copy All
```

---

# 7. Workspace Tabs

```text
Overview
C++
Registration
SQL
Validation
Test
```

Active：

```text
color: Primary
bottom border: 2px
```

---

# 8. Overview Tab

```text
Implementation Summary

Script Type
CreatureScript

Approach
CreatureScript + GossipHello + GossipSelect

Files
┌─────────────────────────────┐
│ npc_daily_buff.cpp          │
│ npc_daily_buff.sql          │
└─────────────────────────────┘

Dependencies
SPELL_CUSTOM_BUFF

Database
creature_template.ScriptName

Risks

⚠ Daily cooldown persistence
requires project-specific confirmation.
```

---

# 9. C++ Tab

## 9.1 Layout

```text
┌──────────────────────────────────────────────────────────────┐
│ npc_daily_buff.cpp                    [Edit] [Copy] [⋮]      │
├──────────────────────────────────────────────────────────────┤
│ 1  #include "ScriptMgr.h"                                   │
│ 2  #include "Creature.h"                                    │
│ 3                                                           │
│ 4  class npc_daily_buff : public CreatureScript             │
│ 5  {                                                        │
│ 6  public:                                                  │
│ 7      npc_daily_buff()                                     │
│ 8          : CreatureScript("npc_daily_buff")               │
│ 9      {}                                                   │
│10                                                           │
│11      bool OnGossipHello(...)                              │
│12      {                                                     │
│13          ...                                               │
│14      }                                                     │
│15  };                                                        │
└──────────────────────────────────────────────────────────────┘
```

采用 Monaco Editor。

---

# 10. Validation Panel

右侧固定。

```text
VALIDATION

✓ Structure
✓ Includes
✓ API
✓ Registration
⚠ Database
⚠ Persistence

────────────────────

2 warnings

[ View Issues ]
```

点击：

```text
⚠ Database
```

代码编辑器跳转到对应 SQL。

---

# 11. Validation Detail Drawer

```text
┌─────────────────────────────────────┐
│ Validation Issue                    │
│                                     │
│ ⚠ TC-DB-001                         │
│                                     │
│ ScriptName binding could not be     │
│ verified against the provided Entry│
│                                     │
│ Suggested action                    │
│ Verify creature_template entry.    │
│                                     │
│ [ Locate ] [ Dismiss ]              │
└─────────────────────────────────────┘
```

---

# 12. SQL Tab

顶部：

```text
⚠ SQL is generated for review only.
It has not been executed.
```

代码区域：

```sql
UPDATE creature_template
SET ScriptName = 'npc_daily_buff'
WHERE entry = 12345;
```

底部：

```text
[ Copy SQL ] [ Download SQL ]
```

---

# 13. Test Tab

```text
Test Checklist

Functional

☐ Player level 59 cannot use
☐ Player level 60 can use
☐ Buff is applied

Cooldown

☐ First use succeeds
☐ Second use fails
☐ Daily reset works

Regression

☐ NPC remains interactable
☐ No server errors
☐ Existing behavior unaffected
```

支持：

```text
Mark all
Unmark all
Copy checklist
```

---

# 14. Regenerate Modal

```text
┌─────────────────────────────────────────┐
│ Regenerate                              │
├─────────────────────────────────────────┤
│ What should be changed?                 │
│                                         │
│ ○ Entire implementation                 │
│ ● C++ only                              │
│ ○ Registration                          │
│ ○ SQL                                   │
│ ○ Test                                  │
│                                         │
│ Additional instruction                  │
│ ┌─────────────────────────────────────┐ │
│ │ Use a simpler implementation.       │ │
│ └─────────────────────────────────────┘ │
│                                         │
│ [ Cancel ]          [ Regenerate ]      │
└─────────────────────────────────────────┘
```

---

# 15. Empty / Error States

## Knowledge unavailable

```text
⚠ TrinityCore knowledge unavailable

We could not find enough verified information
for this version.

You can still generate a draft, but manual
verification is required.

[ Generate Draft ]
```

## AI Failure

```text
Generation failed

The AI service could not complete this request.

[ Retry ]
```

## Validation failure

```text
Validation incomplete

The code was generated, but automatic validation
could not be completed.

[ Retry Validation ]
```

---

# 16. Figma Component List

建议设计文件建立以下 Component：

```text
Button
Button / Primary
Button / Secondary
Button / Danger
Button / Ghost

Input
Textarea
Select
Combobox

Badge
Badge / Success
Badge / Warning
Badge / Error

Status
Status / Pending
Status / Running
Status / Success
Status / Warning
Status / Failed

CodeEditor
CodeTab
FileTree
ValidationItem
ValidationDrawer

GenerationStepper
RequirementCard
KnowledgeCard
TestChecklist

Modal
Drawer
Toast
Tooltip
```

---

# 17. Prototype Flow

Figma Prototype 至少连接：

```text
Dashboard
   ↓
Requirement Review
   ↓
Generation Progress
   ↓
Workspace / Overview
   ↓
Workspace / C++
   ↓
Validation Drawer
   ↓
Workspace / SQL
   ↓
Workspace / Test
```

这个 Flow 就可以作为第一版产品 Demo。
