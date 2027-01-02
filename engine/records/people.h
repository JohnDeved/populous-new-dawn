// What a person has beyond every other object.
#pragma once
#include "records/land.h"

enum class PersonModel : u8 { none, wild, brave, warrior, preacher, spy, firewarrior, shaman, angel };
constexpr int person_models = 9;

enum class PersonState : u8 {
  waits = 1,
  drowns,
  dies,
  walks_to_tree = 5,  // 5 to 8, 15, 16 and 34 are for wild people
  walks_to_shore,
  wanders = 8,
  follows_orders = 10,
  taken_by_computer = 14,
  chops,
  stands_at_shore,
  walks_to_rest,
  rests = 19,
  indoors = 21,
  casts,
  listening,
  in_tornado,
  fights,
  panics,
  killed_by_swamp,
  angel,
  meets_enemy,
  passenger,
  on_fire,
  meeting_someone,
  route_blocked,
  greets,
  looks_at_camera,
  shoots,
  walks_to_cast = 38,
  final_battle,
  seized_by_angel,
  celebrates,
  in_prison,
  scatters,
  struck_by_lightning,
};
constexpr int person_states = 46;

enum class SelectionFlag : u8 { selected_at_last_order = 0x1, selected = 0x80 };

enum class Assignment : u16 {
  has_resting_place = 0x1,
  in_training = 0x4,
  may_march = 0x8,
  work_step_begins = 0x10,
  in_formation = 0x20,
  has_listeners = 0x40,
  shows_jump = 0x80,  // into or out of a vehicle
  order_aux_begins = 0x100,
  keeps_pose = 0x200,    // in a vehicle
  goes_to_work = 0x800,  // on the way into a school or workshop
  keeps_wood = 0x8000,   // for the next order to fetch some
};

/** What the byte `disguise` holds for a Shaman. step_shaman_guards uses it. */
enum class ShamanFlag : u8 {
  in_enemy_building = 0x1,
  is_hemmed_in = 0x2,  // no room for guards around her
  has_moved = 0x4,
};

#pragma pack(push, 1)

struct PersonPart {
  MapPoint anchor;
  i16 max_life;
  i16 life;
  i16 timer;
  ObjectId target;
  i16 link;
  u16 assignment;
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
  void clear(SelectionFlag flag) { selection_flags &= ~u8(flag); }
  bool has(Assignment flag) const { return assignment & u16(flag); }
  void set(Assignment flag) { assignment |= u16(flag); }
  void clear(Assignment flag) { assignment &= ~u16(flag); }
  bool has(ShamanFlag flag) const { return disguise & u8(flag); }
  void set(ShamanFlag flag) { disguise |= u8(flag); }
  void clear(ShamanFlag flag) { disguise &= ~u8(flag); }
  bool is_in_training() const { return has(Assignment::in_training); }
};
static_assert(sizeof(PersonPart) == 0xb3 - 0x68);

/** How far a person is with the order to enter a building. His `substate`. */
enum class EntryStep : u8 {
  begins,
  walks_to_door,
  joins_queue,
  waits,
  goes_in,
  is_in_door,
  is_called,  // out of the queue
  walks_from_queue,
  is_turned_away,
  walks_back,
  begins_work,
  works,
  begins_training,
  is_in_training,
};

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

enum class PersonTypeFlag : u16 {
  takes_orders = 0x2,
  heals = 0x8,
  convertible = 0x20,
  reloads = 0x40,
  ducks = 0x80,
  no_fire_panic = 0x100,
  stands_firm = 0x200,
  rests_in_place = 0x400,
  obeys_insisted_orders = 0x800,
  preferred_target = 0x1000,
  may_chase_passengers = 0x2000,
  joins_shaman_in_enemy_building = 0x4000,
};

struct PersonType {
  u8 unknown_0[0x4 - 0x0];
  PersonState default_state;  // after an interruption
  PersonState idle_state;     // after the last order
  u8 physics;
  u8 tree_delay;
  u8 water_delay;
  u8 search_radius;
  i16 sink_speed;
  i16 drown_height;
  u16 mana;
  u32 life;
  u16 wood;  // he can carry
  u8 building_damage;
  u8 fight_rank;
  u8 idle_range;
  u8 ordered_range;
  u8 healing;
  u16 fight_damage;
  u8 unknown_1d;
  u8 kill_value;
  u16 population_value;
  u8 unknown_21;
  u8 tower_radius;
  u8 spell_weight;
  u32 train_mana_human;
  u32 train_mana_computer;
  u16 shot_damage;
  u8 unknown_2e;
  u8 scan_mask;
  u16 flags;

  bool has(PersonTypeFlag flag) const { return flags & u16(flag); }
};
static_assert(sizeof(PersonType) == 0x32);

enum class PersonStateFlag : u16 {
  no_health_visit = 0x1,
  idle = 0x2,
  leaves_resting_place = 0x4,
  free_for_tasks = 0x8,
  keeps_fight = 0x10,
  not_convertible = 0x20,
  starts_no_fight = 0x40,
  scans_after = 0x100,
  keeps_speed = 0x200,
  no_target = 0x400,
  may_return_fire = 0x800,
  may_be_called = 0x1000,  // by a tower with a Warrior
  not_in_last_stand = 0x2000,
};

struct PersonStateType {
  u8 hud_category;
  u16 flags;
  u8 unknown_3[0x5 - 0x3];

  bool has(PersonStateFlag flag) const { return flags & u16(flag); }
};
static_assert(sizeof(PersonStateType) == 0x5);

#pragma pack(pop)

extern "C" {
  /** Of circles for 1 to 8 people: x and y of the middle and of each place, in units from the middle of a cell. */
  extern i16 *resting_circles[9];
  extern PersonType person_types[person_models];
  extern PersonStateType person_state_types[person_states];
  extern Object *wild_people;
  extern u32 wild_people_count;
  extern u32 waiting_souls, all_people;  // counted, but nothing reads them
}
