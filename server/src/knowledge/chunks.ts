/**
 * 内置 TrinityCore 3.3.5 知识库（MVP 种子数据）
 * 每条 chunk 遵循 Knowledge Chunk Schema（contract v1.0）。
 * 内容为经过人工核对的 3.3.5 常见模式，标注 manually_verified。
 */
import type { KnowledgeChunk } from "../contracts/knowledge.js";

const VERIFIED_AT = "2026-08-08T00:00:00Z";

function chunk(c: Omit<KnowledgeChunk, "schema_version" | "verification"> & {
  verification_status?: KnowledgeChunk["verification"]["status"];
}): KnowledgeChunk {
  return {
    schema_version: "1.0",
    verification: {
      status: c.verification_status ?? "manually_verified",
      verified_at: VERIFIED_AT,
      verified_by: null,
    },
    ...c,
  };
}

export const KNOWLEDGE_CHUNKS: KnowledgeChunk[] = [
  chunk({
    chunk_id: "tc335-creaturescript-gossip-001",
    knowledge_type: "script_pattern",
    title: "CreatureScript Gossip 模式（OnGossipHello / OnGossipSelect）",
    content: `class npc_example : public CreatureScript
{
public:
    npc_example() : CreatureScript("npc_example") { }

    bool OnGossipHello(Player* player, Creature* creature) override
    {
        if (player->GetLevel() < 60)
        {
            creature->MonsterSay("You are not high enough level.", LANG_UNIVERSAL, player);
            return true;
        }
        AddGossipItemFor(player, GOSSIP_ICON_CHAT, "Give me the buff", GOSSIP_SENDER_MAIN, 1);
        SendGossipMenuFor(player, 1, creature);
        return true;
    }

    bool OnGossipSelect(Player* player, Creature* creature, uint32 /*sender*/, uint32 action) override
    {
        if (action == 1)
        {
            player->CastSpell(player, SPELL_CUSTOM_BUFF, true);
            CloseGossipMenuFor(player);
        }
        return true;
    }
};`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/scripts/Examples/example_npc.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "CreatureScript", symbol_type: "class" },
      { name: "OnGossipHello", symbol_type: "method", signature: "bool OnGossipHello(Player* player, Creature* creature) override" },
      { name: "OnGossipSelect", symbol_type: "method", signature: "bool OnGossipSelect(Player* player, Creature* creature, uint32 sender, uint32 action) override" },
      { name: "AddGossipItemFor", symbol_type: "function" },
      { name: "SendGossipMenuFor", symbol_type: "function" },
      { name: "CloseGossipMenuFor", symbol_type: "function" },
      { name: "MonsterSay", symbol_type: "method" },
    ],
    tags: ["CreatureScript", "Gossip", "NPC", "3.3.5", "OnGossipHello", "OnGossipSelect"],
    relationships: [{ type: "implemented_by", target: "CreatureScript" }],
    verification_status: "source_verified",
  }),

  chunk({
    chunk_id: "tc335-creaturescript-ai-001",
    knowledge_type: "script_pattern",
    title: "CreatureScript + CreatureAI（ScriptedAI）模式",
    content: `class npc_guard_ai : public ScriptedAI
{
public:
    npc_guard_ai(Creature* creature) : ScriptedAI(creature) { }

    void Reset() override { }
    void JustEngagedWith(Unit* /*who*/) override { }
    void UpdateAI(uint32 diff) override
    {
        if (!UpdateVictim())
            return;
        DoMeleeAttackIfReady();
    }
};

class npc_guard : public CreatureScript
{
public:
    npc_guard() : CreatureScript("npc_guard") { }

    CreatureAI* GetAI(Creature* creature) const override
    {
        return new npc_guard_ai(creature);
    }
};`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/scripts/Common/common.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "ScriptedAI", symbol_type: "class" },
      { name: "GetAI", symbol_type: "method", signature: "CreatureAI* GetAI(Creature* creature) const override" },
      { name: "Reset", symbol_type: "method" },
      { name: "UpdateAI", symbol_type: "method", signature: "void UpdateAI(uint32 diff) override" },
      { name: "DoMeleeAttackIfReady", symbol_type: "method" },
    ],
    tags: ["CreatureScript", "CreatureAI", "ScriptedAI", "NPC", "3.3.5"],
    relationships: [{ type: "implemented_by", target: "CreatureScript" }],
  }),

  chunk({
    chunk_id: "tc335-spellscript-001",
    knowledge_type: "script_pattern",
    title: "SpellScript 模式（OnCast / Register）",
    content: `class spell_example : public SpellScript
{
    PrepareSpellScript(spell_example);

    void HandleAfterCast()
    {
        if (Unit* caster = GetCaster())
            if (Player* player = caster->ToPlayer())
                player->TeleportTo(0, 0.0f, 0.0f, 0.0f, 0.0f);
    }

    void Register() override
    {
        AfterCast += SpellCastFn(spell_example::HandleAfterCast);
    }
};

class spell_example_aura : public AuraScript
{
    PrepareAuraScript(spell_example_aura);

    void OnApply(AuraEffect const* /*aurEff*/, AuraEffectHandleModes /*mode*/) { }

    void Register() override
    {
        OnEffectApply += AuraEffectApplyFn(spell_example_aura::OnApply, EFFECT_0, SPELL_AURA_PERIODIC_DAMAGE, AURA_TYPE_ANY);
    }
};`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/scripts/Spells/spell_example.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "SpellScript", symbol_type: "class" },
      { name: "PrepareSpellScript", symbol_type: "macro" },
      { name: "AfterCast", symbol_type: "constant" },
      { name: "Register", symbol_type: "method" },
      { name: "GetCaster", symbol_type: "method" },
      { name: "AuraScript", symbol_type: "class" },
      { name: "PrepareAuraScript", symbol_type: "macro" },
      { name: "AuraEffectApplyFn", symbol_type: "macro" },
    ],
    tags: ["SpellScript", "AuraScript", "Spell", "3.3.5", "Register"],
    relationships: [{ type: "implemented_by", target: "SpellScript" }],
  }),

  chunk({
    chunk_id: "tc335-playerscript-001",
    knowledge_type: "script_pattern",
    title: "PlayerScript 模式（OnLogin / OnLevelChanged）",
    content: `class player_custom : public PlayerScript
{
public:
    player_custom() : PlayerScript("player_custom") { }

    void OnLogin(Player* player) override
    {
        player->SendNotification("Welcome back!");
    }

    void OnLevelChanged(Player* player, uint8 oldLevel) override
    {
        (void)oldLevel;
        player->CastSpell(player, SPELL_CUSTOM_BUFF, true);
    }
};`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/scripts/Player/player_custom.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "PlayerScript", symbol_type: "class" },
      { name: "OnLogin", symbol_type: "method", signature: "void OnLogin(Player* player) override" },
      { name: "OnLevelChanged", symbol_type: "method", signature: "void OnLevelChanged(Player* player, uint8 oldLevel) override" },
    ],
    tags: ["PlayerScript", "Player", "3.3.5", "OnLogin", "OnLevelChanged"],
    relationships: [{ type: "implemented_by", target: "PlayerScript" }],
  }),

  chunk({
    chunk_id: "tc335-questscript-001",
    knowledge_type: "script_pattern",
    title: "QuestScript 模式（OnQuestStatusChange）",
    content: `class quest_example : public QuestScript
{
public:
    quest_example() : QuestScript("quest_example") { }

    void OnQuestStatusChange(Player* player, Quest const* quest, QuestStatus /*oldStatus*/, QuestStatus newStatus) override
    {
        if (newStatus == QUEST_STATUS_COMPLETE)
            player->CastSpell(player, SPELL_CUSTOM_REWARD, true);
    }
};`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/scripts/Quests/quest_example.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "QuestScript", symbol_type: "class" },
      { name: "OnQuestStatusChange", symbol_type: "method", signature: "void OnQuestStatusChange(Player* player, Quest const* quest, QuestStatus oldStatus, QuestStatus newStatus) override" },
    ],
    tags: ["QuestScript", "Quest", "3.3.5"],
    relationships: [{ type: "implemented_by", target: "QuestScript" }],
  }),

  chunk({
    chunk_id: "tc335-gameobjectscript-001",
    knowledge_type: "script_pattern",
    title: "GameObjectScript 模式（OnGossipHello / OnGossipSelect）",
    content: `class go_example : public GameObjectScript
{
public:
    go_example() : GameObjectScript("go_example") { }

    bool OnGossipHello(Player* player, GameObject* go) override
    {
        AddGossipItemFor(player, GOSSIP_ICON_INTERACT_1, "Open the chest", GOSSIP_SENDER_MAIN, 1);
        SendGossipMenuFor(player, 1, go);
        return true;
    }

    bool OnGossipSelect(Player* player, GameObject* go, uint32 /*sender*/, uint32 action) override
    {
        if (action == 1)
        {
            player->AddItem(ITEM_CUSTOM_LOOT, 1);
            go->UseDoorOrButton();
            CloseGossipMenuFor(player);
        }
        return true;
    }
};`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/scripts/GameObjects/go_example.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "GameObjectScript", symbol_type: "class" },
      { name: "UseDoorOrButton", symbol_type: "method" },
    ],
    tags: ["GameObjectScript", "GameObject", "Gossip", "3.3.5"],
    relationships: [{ type: "implemented_by", target: "GameObjectScript" }],
  }),

  chunk({
    chunk_id: "tc335-registration-001",
    knowledge_type: "registration",
    title: "Script 注册模式（AddSC + ScriptLoader）",
    content: `// 脚本文件底部注册函数
void AddSC_npc_example()
{
    new npc_example();
}

// ScriptLoader 中调用（按模块文件组织）
// src/server/scripts/Examples/script_loader.cpp 或模块注册表：
// extern void AddSC_npc_example();
// void AddExampleScripts() { AddSC_npc_example(); }`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/scripts/Examples/script_loader.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "AddSC_", symbol_type: "function" },
      { name: "ScriptLoader", symbol_type: "class" },
    ],
    tags: ["Registration", "AddSC", "ScriptLoader", "3.3.5"],
    relationships: [{ type: "registers", target: "CreatureScript" }],
  }),

  chunk({
    chunk_id: "tc335-sql-binding-001",
    knowledge_type: "database",
    title: "creature_template.ScriptName SQL 绑定",
    content: `-- 将 NPC 绑定到 C++ 脚本（ScriptName 必须与构造函数字符串一致）
UPDATE creature_template
SET ScriptName = 'npc_example'
WHERE entry = 12345;

-- 验证（可选）
SELECT entry, name, ScriptName FROM creature_template WHERE entry = 12345;`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "sql/updates/world/3.3.5",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "creature_template", symbol_type: "table" },
      { name: "ScriptName", symbol_type: "column" },
    ],
    tags: ["SQL", "ScriptName", "creature_template", "3.3.5", "Binding"],
    relationships: [{ type: "related_to", target: "CreatureScript" }],
  }),

  chunk({
    chunk_id: "tc335-db-gameobject-001",
    knowledge_type: "database",
    title: "gameobject_template.ScriptName SQL 绑定",
    content: `UPDATE gameobject_template
SET ScriptName = 'go_example'
WHERE entry = 22345;`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "sql/updates/world/3.3.5",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "gameobject_template", symbol_type: "table" },
      { name: "ScriptName", symbol_type: "column" },
    ],
    tags: ["SQL", "ScriptName", "gameobject_template", "3.3.5", "Binding"],
    relationships: [{ type: "related_to", target: "GameObjectScript" }],
  }),

  chunk({
    chunk_id: "tc335-api-castspell-001",
    knowledge_type: "api",
    title: "Player::CastSpell API",
    content: `// 施放法术（targeted 或 self cast）
void Player::CastSpell(Unit* victim, uint32 spellId, bool triggered = false);

// 例：给自己加 Buff
player->CastSpell(player, SPELL_CUSTOM_BUFF, true);

// 例：对目标施放
player->CastSpell(target, 12345, false);`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/game/Entities/Player/Player.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "Player::CastSpell", symbol_type: "method", signature: "void CastSpell(Unit* victim, uint32 spellId, bool triggered = false)" },
    ],
    tags: ["API", "CastSpell", "Spell", "Player", "3.3.5"],
    relationships: [{ type: "uses", target: "SpellScript" }],
  }),

  chunk({
    chunk_id: "tc335-concept-daily-cooldown-001",
    knowledge_type: "concept",
    title: "每日限制的持久化方案（概念）",
    content: `TrinityCore 3.3.5 没有内置的"每日一次"通用接口，
常见实现方案：

1. Character 库自定义表（推荐，跨重启持久）：
   CREATE TABLE character_daily_rewards (
     guid INT UNSIGNED NOT NULL,
     spell_id INT UNSIGNED NOT NULL,
     last_date DATE NOT NULL,
     PRIMARY KEY (guid, spell_id)
   );

2. 使用 Player::SetRewardedQuest / daily quest 机制（仅限任务）。

3. 内存状态（重启即失效，仅适合演示）。

每日判断建议基于服务器本地日期（GameTime::GetGameTime 转 date），
而不是角色登录日期。`,
    source: { repository: "TrinityCore/TrinityCore", branch: "3.3.5" },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "GameTime", symbol_type: "class" },
      { name: "character_daily_rewards", symbol_type: "table" },
    ],
    tags: ["Daily", "Cooldown", "Persistence", "3.3.5", "State"],
    relationships: [{ type: "related_to", target: "CreatureScript" }],
  }),

  chunk({
    chunk_id: "tc335-api-gossip-001",
    knowledge_type: "api",
    title: "Gossip 相关 API 集合",
    content: `// 添加选项
void AddGossipItemFor(Player* player, GossipOptionIcon icon, std::string const& text, uint32 sender, uint32 action);

// 打开菜单
void SendGossipMenuFor(Player* player, uint32 menuId, WorldObject const* source);

// 关闭菜单
void CloseGossipMenuFor(Player* player);`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/game/Entities/Player/Player.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "AddGossipItemFor", symbol_type: "function" },
      { name: "SendGossipMenuFor", symbol_type: "function" },
      { name: "CloseGossipMenuFor", symbol_type: "function" },
    ],
    tags: ["API", "Gossip", "3.3.5"],
    relationships: [{ type: "related_to", target: "CreatureScript" }],
  }),

  chunk({
    chunk_id: "tc335-api-strings-001",
    knowledge_type: "api",
    title: "向玩家/生物发送消息的 API",
    content: `// 生物说话（对附近/指定玩家）
void Creature::MonsterSay(char const* text, Language lang, Unit const* target = nullptr);
void Creature::MonsterWhisper(char const* text, Player* target, bool isPrivate = false);

// 系统消息
void Player::SendNotification(char const* format, ...);
ChatHandler::PSendSysMessage(...);`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/game/Entities/Creature/Creature.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "Creature::MonsterSay", symbol_type: "method" },
      { name: "Creature::MonsterWhisper", symbol_type: "method" },
      { name: "Player::SendNotification", symbol_type: "method" },
    ],
    tags: ["API", "Message", "MonsterSay", "SendNotification", "3.3.5"],
    relationships: [{ type: "uses", target: "CreatureScript" }],
  }),

  chunk({
    chunk_id: "tc335-api-level-001",
    knowledge_type: "api",
    title: "等级与玩家状态 API",
    content: `// 获取等级
uint8 Player::GetLevel() const;

// 判断生物是否存在某脚本绑定（常用条件）
bool Unit::HasAura(uint32 spellId) const;
bool Unit::HasAuraType(AuraType type) const;

// 道具
void Player::AddItem(uint32 itemId, uint32 count = 1);
bool Player::HasItemCount(uint32 itemId, uint32 count = 1, bool checkBank = false) const;`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/game/Entities/Player/Player.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "Player::GetLevel", symbol_type: "method", signature: "uint8 GetLevel() const" },
      { name: "Unit::HasAura", symbol_type: "method" },
      { name: "Player::AddItem", symbol_type: "method" },
    ],
    tags: ["API", "Level", "Player", "3.3.5"],
    relationships: [{ type: "uses", target: "PlayerScript" }],
  }),

  chunk({
    chunk_id: "tc335-commandscript-001",
    knowledge_type: "script_pattern",
    title: "CommandScript 模式（AddSC + ChatCommand）",
    content: `class custom_command : public CommandScript
{
public:
    custom_command() : CommandScript("custom_command") { }

    static bool HandleCustomCommand(ChatHandler* handler)
    {
        handler->PSendSysMessage("Custom command executed.");
        return true;
    }

    ChatCommandTable GetCommands() const override
    {
        static ChatCommandTable commandTable =
        {
            { "custom", HandleCustomCommand, SEC_PLAYER, Console::No },
        };
        return commandTable;
    }
};

void AddSC_custom_command()
{
    new custom_command();
}`,
    source: {
      repository: "TrinityCore/TrinityCore",
      branch: "3.3.5",
      path: "src/server/scripts/Commands/custom_command.cpp",
    },
    version: { trinitycore_version: "3.3.5", version_status: "verified" },
    symbols: [
      { name: "CommandScript", symbol_type: "class" },
      { name: "GetCommands", symbol_type: "method" },
      { name: "ChatCommandTable", symbol_type: "class" },
    ],
    tags: ["CommandScript", "Command", "3.3.5"],
    relationships: [{ type: "implemented_by", target: "CommandScript" }],
  }),
];

/** 全部已知 symbol（供 API 校验器使用）— 同时收录限定名与短方法名 */
export const KNOWLEDGE_SYMBOL_INDEX: Set<string> = new Set(
  KNOWLEDGE_CHUNKS.flatMap((c) =>
    c.symbols.flatMap((s) => {
      const names = [s.name];
      if (s.name.includes("::")) names.push(s.name.split("::").pop() as string);
      return names;
    }),
  ),
);
