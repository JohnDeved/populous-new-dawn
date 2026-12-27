// What effects, shots and spells have beyond every other object.
#pragma once
#include "records/land.h"

enum class EffectModel : u8 {
  blast_wave = 1,
  blast_picture,
  dust,
  bolt_trail,
  burn_cell,
  sink_cell,
  place_stone,
  site_wave,  // levels a reincarnation site
  spark_burst,
  fireball_trail,
  spark_sphere,
  ghost_army,
  invisibility,
  damage_building,
  volcano,
  hypnotise,
  lightning_strike,
  swamp,
  angel_controller,
  tornado,
  swarm,
  firestorm,
  erosion,
  land_bridge,
  earthquake = 26,
  insect,
  firestorm_impact,
  big_fire,
  bolt,
  flatten,
  flash,
  lava = 34,
  raise_or_lower_cell = 36,
  explosion = 38,
  second_explosion,
  hot_ground,
  tornado_part,
  bolt_segment,
  tornado_dust,
  ground_dust = 51,  // where stones and vaults move
  clear_cell,
  place_shaman,
  place_wild_people,
  leaves = 57,
  conversion_flash,
  hypnotise_flash,
  orbit_spark,
  sparkle,
  lava_smoke = 64,
  splash,
  convert = 73,
  hut_smoke,
  hut_smoke_puff,
  building_smoke,
  sink_stones,
  spell_blast,
  fireball_halo,
  reveal_area = 81,
  shield,
  cut_channel,
  armageddon = 86,
  bloodlust,
  teleport,
  store_island,
  rising_island,
  angel_statue,
  fill_spells,
};

enum class ShotModel : u8 {
  spell = 1,
  second_spell,
  tailed,
  fireball,
  jagged_bolt,
  firewarrior,
  small_volcano_rock,
  big_volcano_rock,
};

#pragma pack(push, 1)

struct EffectPart {
  i16 scale_x, scale_y;  // 256 is the full size
  i16 life;              // turns left, -1 for ever. Some effects count up
  ObjectId next_part;    // of a swarm, wave or sphere
  u8 unknown_70[0x88 - 0x70];
  u8 camera_turn;  // in the final battle, angle per turn
  u8 unknown_89[0xb3 - 0x89];
};
static_assert(sizeof(EffectPart) == 0xb3 - 0x68);

struct LavaPart {
  u8 unknown_68[0x70 - 0x68];
  i16 turns_left;
  u8 unknown_72[0x74 - 0x72];
  i16 radius;  // cells, grows with the lava
  i32 amount;
  u8 unknown_7a[0xb3 - 0x7a];
};
static_assert(sizeof(LavaPart) == 0xb3 - 0x68);

#pragma pack(pop)

extern "C" {
  extern Object *swamps;
}
