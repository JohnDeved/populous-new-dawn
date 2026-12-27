// Helpers: formations, fights, bodies and other things that nobody sees as one.
#pragma once
#include "records/people.h"

enum class HelperModel : u8 {
  formation = 1,
  beacon,
  panel_figure,  // what an info panel shows
  unused_soul,   // removed as soon as it is made
  menu_figure,
  formation_2,
  debris,
  fight,
  melee_encounter,
  guard,
  unused_11,  // removed too, like all others called so
  body,
  tower_beacon,
  unused_14,
  unused_15,
  guard_post,
  unused_17,
  wood_deliveries,
  sinking_building,
};

enum class HelperState : u8 {
  formation = 1,
  beacon,
  panel_figure,
  unused_soul,
  menu_figure = 5,
  debris = 7,
  fight,
  body = 12,
  guard_post = 15,
  wood_deliveries = 17,
  sinking_building,
};

/** What a guard does with his place on the circle. */
enum class GuardPhase : u8 { stands, turns, shrinks, grows, looks_around };

/** What a body does. A Shaman or a new wild person comes out of it in the end. */
enum class BodyStep : u8 { falls, lies, ends, rises, waits, returns };
enum class SoulStep : u8 { waits = 8 };

constexpr int most_fighters = 6;
constexpr int most_wood_sites = 16;

#pragma pack(push, 1)

struct BodyPart {
  i32 tribe;  // of a Shaman
  u8 unknown_6c[0x6e - 0x6c];
  i16 turns_left;
  u8 unknown_70[0x74 - 0x70];
  PersonModel model;      // who died
  PersonModel new_model;  // who comes: a Shaman or a wild person
  u8 unknown_76;
  u8 wood;
  u8 unknown_78[0xb3 - 0x78];
};
static_assert(sizeof(BodyPart) == 0xb3 - 0x68);

struct MarchingFormationPart {
  u8 member_count;
  u8 first_free;
  ObjectId members[12];
  i8 offsets[24];  // x and y per place, units of 16
  u8 unknown_9a[0xb3 - 0x9a];
};
static_assert(sizeof(MarchingFormationPart) == 0xb3 - 0x68);

/** One for each guard order. All those in a cell give their people places on one circle. */
struct GuardHelperPart {
  u32 last_turn;
  i16 guards;  // of this order
  i16 previous_guards;
  i16 cell_guards;  // of all orders in the cell
  PackedCell cell;
  i16 radius;
  i8 extent_x, extent_y;  // 2 is one cell
  u8 enemy_seen;
  u8 countdown;
  u8 wave_timer;
  u8 unknown_7b[0xb3 - 0x7b];
};
static_assert(sizeof(GuardHelperPart) == 0xb3 - 0x68);

struct PanelFigurePart {
  i16 panel;  // number of the info panel
  u8 unknown_6a[0xb3 - 0x6a];
};
static_assert(sizeof(PanelFigurePart) == 0xb3 - 0x68);

struct WoodSite {
  ObjectId object;
  u8 carriers_wanted;
  u8 carriers_sent;
};
static_assert(sizeof(WoodSite) == 0x4);

struct WoodHelperPart {
  WoodSite sites[most_wood_sites];
  u8 unknown_a8[0xb3 - 0xa8];
};
static_assert(sizeof(WoodHelperPart) == 0xb3 - 0x68);

struct MeleeEncounterPart {
  ObjectId building;  // none in the open
  ObjectId attacker;
  ObjectId defender;
  TribeId attacker_tribe;
  TribeId defender_tribe;
  u8 unknown_70[0xb3 - 0x70];
};
static_assert(sizeof(MeleeEncounterPart) == 0xb3 - 0x68);

struct FightPart {
  i8 count;
  TribeId tribe_a, tribe_b;
  TribeId winner;
  ObjectId centre;  // the fighter in the middle
  u8 unknown_6e[0x70 - 0x6e];
  ObjectId members[most_fighters];  // with holes
  u8 unknown_7c[0xb3 - 0x7c];
};
static_assert(sizeof(FightPart) == 0xb3 - 0x68);

struct GuardPostPart {
  u8 unknown_68[0x70 - 0x68];
  i16 age;
  u8 unknown_72[0xb3 - 0x72];
};
static_assert(sizeof(GuardPostPart) == 0xb3 - 0x68);

struct UnusedSoulPart {
  u8 unknown_68[0x6c - 0x68];
  i16 turns_left;
  u8 unknown_6e[0xb3 - 0x6e];
};
static_assert(sizeof(UnusedSoulPart) == 0xb3 - 0x68);

#pragma pack(pop)

extern "C" {
  extern Object *fights;
  extern Object *melee_encounters;
  extern i32 guard_post_count;
  extern u8 guard_post_smoke_interval;
}
