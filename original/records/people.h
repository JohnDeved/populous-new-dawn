// What a person has beyond every other object.
#pragma once
#include "records/land.h"

enum class PersonModel : u8 { none, wild, brave, warrior, preacher, spy, firewarrior, shaman, angel };
constexpr int person_models = 9;

enum class PersonState : u8 { taken_by_computer = 14, listening = 23, meeting_someone = 32 };

enum class SelectionFlag : u8 { selected = 0x80 };

#pragma pack(push, 1)

struct PersonPart {
  MapPoint anchor;
  i16 max_life;
  i16 life;
  i16 timer;
  ObjectId target;
  i16 link;
  u16 assignment;  // 4: in training
  i16 cargo;
  u8 selection_flags;
  u8 tree_delay;
  u8 water_delay;
  u8 previous_state;
  i8 animation_turns;
  u8 task_flags;
  PackedCell resting_cell;
  u8 resting_slot;
  u16 order_cell;  // packed cell + 1
  u16 reservation_next;
  u16 idle_turns;
  ObjectId work_target;
  u16 orders[8];  // rows of game_state.orders
  u16 immediate_order;
  ObjectId fight;
  ObjectId vehicle;
  ObjectId saved_vehicle;
  u8 invisible_time;
  u8 burn_trail;
  u8 shield_time;
  u8 order_cursor;  // place of the current order in `orders`
  u8 order_state;
  u8 animation_mode;
  u8 order_aux;
  u8 order_phase;
  u8 formation_delay;
  u8 hypnotise_time;
  u8 real_tribe;
  u8 guard_place;
  u8 task;
  TribeId damage_attacker;
  u8 bloodlust_time;
  u8 disguise;

  bool has(SelectionFlag flag) const { return selection_flags & u8(flag); }
  bool is_in_training() const { return assignment & 4; }
};
static_assert(sizeof(PersonPart) == 0xb3 - 0x68);

enum class AngelStep : u8 { appears = 1, strikes = 6, shrinks = 7, ends = 8 };

/** The Angel of Death is a person, but uses some fields in her own way. */
struct AngelPart {
  u8 unknown_68[0x7b - 0x68];
  u8 anger;  // grows with every hit of a Firewarrior
  u8 unknown_7c[0x93 - 0x7c];
  u16 angel_flags;
  u8 unknown_95[0xb3 - 0x95];

  bool explodes() const { return angel_flags & 1; }
};
static_assert(sizeof(AngelPart) == sizeof(PersonPart));

enum class PersonTypeFlag : u16 { preferred_target = 0x1000 };

struct PersonType {
  u8 unknown_0[0x30];
  u16 flags;

  bool has(PersonTypeFlag flag) const { return flags & u16(flag); }
};
static_assert(sizeof(PersonType) == 0x32);

#pragma pack(pop)

extern "C" {
  extern PersonType person_types[person_models];
  extern Object *wild_people;
  extern u32 wild_people_count;
  extern u32 waiting_souls, all_people;  // counted, but nothing reads them
}
