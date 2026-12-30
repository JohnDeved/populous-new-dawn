// Spells, and what each tribe knows and has stored.
#pragma once
#include "records/basics.h"

enum class SpellModel : u8 {
  none,
  burn,
  blast,
  lightning,
  tornado,
  swarm,
  invisibility,
  hypnotise,
  firestorm,
  ghost_army,
  erode,
  swamp,
  land_bridge,
  angel_of_death,
  earthquake,
  flatten,
  volcano,
  convert,
  armageddon,
  shield,
  bloodlust,
  teleport,
};
/** The rows behind the last spell are tools for land shaping. */
constexpr int spell_models = 31;
constexpr int charging_spells = 22;

enum class SpellKind : i16 { unavailable, normal, special };

#pragma pack(push, 1)

struct SpellType {
  SpellKind kind;
  i16 network_only;
  i32 cost;
  u16 id;
  u8 unknown_a[0xc - 0xa];
  u16 cursor;
  u16 reward_sprite;
  u16 icon;
  u16 icon_inactive;
  u16 icon_pressed;
  u16 tooltip_text;
  u16 shaping_tooltip_text;
  u8 flags;
  u8 flags2;
  u8 unknown_1c[0x1e - 0x1c];
  i32 range;
  i32 shaping_range;
  u8 sky_shot;  // model of the shot when there is no Shaman
  u8 shot;
  u8 effects[5];
  u8 max_stock;
  u8 shaping_max_stock;
  u8 reflected;
  u8 unknown_30[0x35 - 0x30];
  u8 announce;
  u16 announce_time;
  u16 help_text;
  u16 ideal_seconds;  // to charge it
  u8 cursor_x, cursor_y;
};
static_assert(sizeof(SpellType) == 0x3e);

struct TribeProfile {
  u32 spells;     // known ones, bit per model
  u32 buildings;  // the same for buildings
  u32 buildings_extra;
  u32 buildings_single_use;
  u32 paused_spells;   // bit model - 1
  u8 spell_stock[32];  // low half shots, high half how many of them were gifts
  u16 vehicles;
  u8 unknown_36[0x38 - 0x36];
};
static_assert(sizeof(TribeProfile) == 0x38);

#pragma pack(pop)

extern "C" {
  extern SpellType spell_table[spell_models];
}
