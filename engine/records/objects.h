// Everything on the map is an object: one record of 179 bytes. The bytes from 0x68 on belong to its kind.
#pragma once
#include "records/buildings.h"
#include "records/effects.h"
#include "records/helpers.h"
#include "records/models.h"
#include "records/people.h"
#include "records/scenery.h"
#include "records/triggers.h"
#include "records/vehicles.h"

/** The original calls it class, which is a word of C++. */
enum class Kind : u8 {
  none,  // free or dying
  person,
  building,
  creature,
  vehicle,
  scenery,
  general,
  effect,
  shot,
  plan,
  helper,  // formations, fights, bodies and other things nobody sees
  spell,
};

constexpr int object_kinds = 12;
constexpr int most_objects = 2000;       // with number 0, which is none
constexpr int most_in_crowd = 24576;     // the same with SessionFlag2::crowd
constexpr int first_high_object = 640;   // below it lie buildings, plans and trees, whose numbers must be small
constexpr int first_short_lived = 1840;  // smoke, splashes and the like

// Three words of the record hold flags. The type of a flag says in which word it is

enum class Flag2 : u32 {
  dead = 0x1,
  sinks_into_ground = 0x2,
  ground_changed = 0x4,
  was_hit = 0x8,  // by something that burns
  restarts_state = 0x10,
  keeps_angle = 0x20,  // it does not follow the heading
  has_shadow = 0x40,
  turns_to_angle = 0x80,   // turn_to.x is an angle and not a point
  stops_at_point = 0x200,  // the last step goes only as far as turn_to
  has_creation_args = 0x400,
  steers = 0x800,  // around an obstacle
  turns_now = 0x1000,
  is_pushed = 0x2000,
  frozen = 0x4000,  // in a seat
  walks_backwards = 0x8000,
  out_of_reach = 0x10000,  // dying or busy in a Vault
  in_cell = 0x20000,       // in the list of a cell
  weightless = 0x40000,
  airborne = 0x80000,  // thrown, or falling
  state_is_locked = 0x100000,
  turns_at_once = 0x200000,
  indoors = 0x800000,
  plans_routes = 0x2000000,  // else he walks straight
  ignores_its_ground = 0x2000000,  // the same bit on a building: a Vault that sinks
  has_light = 0x4000000,
  forgets_orders_on_landing = 0x8000000,
  waits_for_ground_plan = 0x8000000,  // the same bit on a building: its first step puts it on the ground cells
  unknown_10000000 = 0x10000000,  // set for lights, triggers and most effects, but no rule reads it
  leaves_building = 0x20000000,
  step_begins = 0x40000000,  // first turn of this substate
  needs_route = 0x80000000,
};

enum class Flag3 : u32 {
  may_be_taken_again = 0x1,  // he only walks somewhere to keep busy
  set_up = 0x4,
  hit_by_push = 0x8,
  visited = 0x10,  // mark for the walk of one function over a list
  in_queue = 0x20,  // people: before a school or workshop
  // A building that lets nobody else in: too many are on their way, or it goes now because it was a template.
  // However it ends, release_building is then left out.
  // On a person: hypnosis has put a copy in his place, and affect_nearest_targets deletes him
  closed = 0x40,
  measures_velocity = 0x100,    // velocity is the way of the last move
  measures_whole_turn = 0x200,  // its step function measures it instead of move_object
  has_depth_bias = 0x400,       // in `morph`
  low = 0x1000,                 // life at a quarter, or a school with hardly any mana
  never_boards = 0x2000,        // by himself
  linked = 0x4000,              // hangs on another object
  has_shield = 0x8000,
  shoots_on_landing = 0x10000,
  animates_per_turn = 0x40000,  // and not per picture
  bloodlust = 0x80000,
  ignores_ground_change = 0x100000,  // when it is drawn
  makes_splashes = 0x200000,
  raises_dust = 0x400000,
  staged_ignores_ground_change = 0x4000000,
  leaves_fight = 0x8000000,  // his jump out of it may end at the shore
};

enum class Flag4 : u32 {
  may_enter_building = 0x10007,     // any of the four reasons that follow
  enters_own_building = 0x1,        // his tribe's, or the one he builds
  enters_finished_building = 0x2,   // his work target, once it stands
  enters_work_target = 0x4,         // also when it is damaged
  follows_target_inside = 0x10000,  // the building where his target is
  stays_ashore = 0x8,            // guards
  makes_sound = 0x10,
  not_selectable = 0x80,
  can_be_pushed = 0x100,
  ordered_without_shift = 0x200,  // by a human player
  above_ground = 0x400,
  ghost = 0x800,
  invisible = 0x1000,
  keeps_state_on_landing = 0x2000,
  hypnotised = 0x4000,
  unknown_20000 = 0x20000,      // smoke of a flame that still grows
  newly_converted = 0x40000,    // to this tribe, and not sent home yet
  reserved = 0x100000,          // enough attackers or carriers
  reserved_by_shooter = 0x200000,
  unknown_400000 = 0x400000,    // what fire and storms leave behind
  may_wade_to_boat = 0x800000,  // people
  wades_from_boat = 0x1000000,  // until he stands on firm ground
  boarding = 0x2000000,         // on the jump into a balloon
  goal_was_moved = 0x4000000,
  works_from_vehicle = 0x8000000,
  route_failed = 0x10000000,
  counted = 0x20000000,      // set up, and part of all lists
  is_template = 0x40000000,  // linked to a trigger, which makes copies of it
};

enum class RenderFlag : u16 {
  queued = 0x1,
  animation_stops = 0x2,
  morphs = 0x8,
  hidden = 0x10,
  stays_level = 0x20,  // no pitch and no roll
  can_be_picked = 0x80,
  drawn_anew = 0x100,  // set_object_model sets it
  own_scale = 0x200,
  morph_held = 0x400,
  morph_runs_on = 0x800,  // to the held frame
  one_off_morph = 0x1000,
  jumps = 0x2000,
  see_through = 0x4000,  // ghosts, for the player who has made them
  casts_shadow = 0x8000,
};

/** Sprite that shows nothing. Some pictures end with it. */
constexpr u16 empty_sprite = 0x650;

#pragma pack(push, 1)

struct Object {
  Object *previous;
  Object *next;
  Object *next_in_list;
  u32 flags2;
  u32 flags4;
  u32 flags3;
  u32 visit_stamp;
  i16 support_height;
  u8 unknown_1e[0x20 - 0x1e];
  ObjectId cell_next;
  ObjectId cell_previous;
  ObjectId id;
  u16 angle;
  i16 angle_change;
  Kind kind;
  union {
    u8 model;
    PersonModel person_model;
    BuildingModel building_model;
    VehicleModel vehicle_model;
    SceneryModel scenery_model;
    GeneralModel general_model;
    EffectModel effect_model;
    ShotModel shot_model;
    HelperModel helper_model;
  };
  union {
    u8 state;
    PersonState person_state;
    BuildingState building_state;
    VehicleState vehicle_state;
    SceneryState scenery_state;
    GeneralState general_state;
    HelperState helper_state;
  };
  union {
    u8 substate;
    AngelStep angel_substate;
    BodyStep body_substate;
    SoulStep soul_substate;
    StoneStep stone_substate;
    GuardPhase guard_substate;
  };
  u8 counter;
  TribeId tribe;
  u8 physics;
  u8 reaction_timer;
  u8 reaction_duration;
  u16 sprite;
  u16 render_flags;
  i16 frame_time;
  u8 frame;
  u8 draw_type;
  i8 morph;
  u8 palette;
  Position position;
  i16 velocity_x, velocity_y, velocity_height;
  i16 push_x, push_height, push_y;
  MapPoint goal;
  MapPoint waypoint;
  MapPoint turn_to;
  i16 turn_to_height;  // shots and effects fly to a point in the air
  u16 heading;
  i16 speed;
  i16 motion_timer;
  i16 route;  // row of game_state.routes, 0 none
  u8 recovery_counter;
  u8 motion_mode;
  i8 route_step;
  // Only the part of its own kind has a meaning
  union {
    PersonPart as_person;
    AngelPart as_angel;
    BuildingPart as_building;
    BuildingPlanPart as_plan;
    VehiclePart as_vehicle;
    SceneryPart as_scenery;
    RegrowingTreePart as_regrowing_tree;
    EffectPart as_effect;
    LavaPart as_lava;
    // General
    TriggerPart as_trigger;
    RewardPart as_reward;
    RewardPicturePart as_reward_picture;
    AlignedModelPart as_aligned_model;
    LinkedObjectPart as_linked_object;
    HutAnnexPart as_hut_annex;
    // Helpers
    BodyPart as_body;
    MarchingFormationPart as_marching_formation;
    GuardHelperPart as_guard_helper;
    PanelFigurePart as_panel_figure;
    WoodHelperPart as_wood_helper;
    MeleeEncounterPart as_melee_encounter;
    FightPart as_fight;
    GuardPostPart as_guard_post;
    UnusedSoulPart as_unused_soul;
    // Whatever is drawn as a 3D object
    DrawnModelPart as_drawn_model;
  };

  bool has(Flag2 flag) const { return flags2 & u32(flag); }
  bool has(Flag3 flag) const { return flags3 & u32(flag); }
  bool has(Flag4 flag) const { return flags4 & u32(flag); }
  bool has(RenderFlag flag) const { return render_flags & u16(flag); }
  void set(Flag2 flag) { flags2 |= u32(flag); }
  void set(Flag3 flag) { flags3 |= u32(flag); }
  void set(Flag4 flag) { flags4 |= u32(flag); }
  void set(RenderFlag flag) { render_flags |= u16(flag); }
  void clear(Flag2 flag) { flags2 &= ~u32(flag); }
  void clear(Flag3 flag) { flags3 &= ~u32(flag); }
  void clear(Flag4 flag) { flags4 &= ~u32(flag); }
  void clear(RenderFlag flag) { render_flags &= ~u16(flag); }

  bool is(SceneryModel wanted) const { return kind == Kind::scenery && scenery_model == wanted; }
  bool is(GeneralModel wanted) const { return kind == Kind::general && general_model == wanted; }
  bool is(HelperModel wanted) const { return kind == Kind::helper && helper_model == wanted; }
};
static_assert(sizeof(Object) == 0xb3);

/** Rows of `movement_types` that code asks for by number. People have their row in PersonType. */
enum class Movement : u8 { boat = 12, balloon = 13 };

enum class MovementFlag : u16 {
  never_drowns = 0x2,
  passes_obstacles = 0x4,  // when it is pushed
  own_slope_limit = 0x8,   // instead of the walk map
};

struct MovementType {
  i16 turn_rate;
  u8 unknown_2[0x4 - 0x2];
  i16 speed;
  i16 second_speed;
  i16 walk_limit;
  i16 climb_limit;
  i16 push_limit;
  i16 push_height_limit;
  i16 slope_limit;  // most height between the corners of a triangle
  i16 sink_limit;   // gravity
  i16 land_friction;
  i16 water_friction;
  u16 flags;

  bool has(MovementFlag flag) const { return flags & u16(flag); }
};
static_assert(sizeof(MovementType) == 0x1a);

enum class KindFlag : u8 { keeps_counter = 0x10 };  // new objects do not move class_counters on
enum class BankFlag : u8 {
  low = 0x1,
  low_when_high_is_full = 0x2,
  low_when_high_is_empty = 0x4,  // no free record left there. No row has it
  asks_scenery_type = 0x40,
};

struct ObjectClassInfo {
  u8 model_count;
  u8 flags;
  u8 bank_flags;

  bool has(KindFlag flag) const { return flags & u8(flag); }
  bool has(BankFlag flag) const { return bank_flags & u8(flag); }
};
static_assert(sizeof(ObjectClassInfo) == 0x3);

/** What a maker tells a new object. The meaning belongs to its kind and model. */
struct CreationArgs {
  i32 values[5];
};
static_assert(sizeof(CreationArgs) == 0x14);

#pragma pack(pop)

extern "C" {
  extern Object *object_by_id[most_objects];
  extern MovementType movement_types[21];
  extern ObjectClassInfo object_class_info[object_kinds];

  extern Object *objects_active;
  extern Object *secondary_objects_active;
  extern Object *late_step_objects;  // take their step after all others
  extern Object *creatures_by_model[8];

  // Records wait in a list until they are used again. A removed object first waits among the dying
  extern Object *free_objects_low, *free_objects_high, *free_secondary_objects;
  extern Object *objects_dying;
  extern i32 object_count, object_count_low;  // of the ordinary objects, and of those with a low number
  extern i32 secondary_object_count;
  // Bounds of game_state.objects. init_object_table sets them
  extern Object *first_object, *first_primary_object, *first_secondary_object;
  extern Object *primary_objects_end;
  extern void *objects_end, *secondary_objects_end;

  // A stack. create_object takes note of what lies on top when has_creation_args is set
  extern CreationArgs creation_args[32];
  extern CreationArgs *creation_args_top, *creation_args_start, *creation_args_end;
  extern u8 has_creation_args;
  extern u8 create_bare_object;  // 1: the next object gets no setup by its kind

  extern i32 fall_damage;
}

/**
 * Ours: the objects of a crowd from number `most_objects` on. They lie behind the memory of the original and behind the
 * table `object_by_id`, which has another place in the browser because it is longer there, see wasm.py.
 */
inline Object *more_objects() { return reinterpret_cast<Object *>(0xd28000); }

/** The object with this number, or none. It may be dead already. */
inline Object *find(ObjectId id) { return object_by_id[u16(id)]; }

/** The object with this number, if it still lives. */
inline Object *find_living(ObjectId id) {
  if (id == ObjectId::none) return nullptr;
  Object *const found = find(id);
  return found->has(Flag2::dead) || found->kind == Kind::none ? nullptr : found;
}

/** The first object in the list of a cell. */
inline Object *first_in(const Cell &cell) { return find(cell.first_object); }
inline Object *next_in_cell(const Object &object) { return find(object.cell_next); }

/** Tell the next object that is made. Whatever is not given is 0. */
inline void give_creation_args(i32 a, i32 b = 0, i32 c = 0, i32 d = 0, i32 e = 0) {
  *creation_args_top++ = {{a, b, c, d, e}};
  has_creation_args = 1;
}

/** What the maker of this object gave, or none. Only the first call gets it. */
inline const CreationArgs *take_creation_args(Object &object) {
  if (!object.has(Flag2::has_creation_args)) return nullptr;
  object.clear(Flag2::has_creation_args);
  return --creation_args_top;
}

/** Put an object at the front of the list of its tribe or kind. */
inline void add_to(Object *&list, Object &object) {
  object.next_in_list = list;
  list = &object;
}

inline const VehicleType &type_of_vehicle(const Object &vehicle) { return vehicle_types[vehicle.model]; }
inline const SceneryType &type_of_scenery(const Object &scenery) { return scenery_types[scenery.model]; }
inline const BuildingType &type_of_building(const Object &building) { return building_types[building.model]; }
inline const PersonType &type_of_person(const Object &person) { return person_types[person.model]; }
inline const MovementType &movement_of(const Object &object) { return movement_types[object.physics]; }
inline const Model &model_of(const Object &object) { return models[i16(object.sprite)]; }

/** In a seat, not still on the jump into the vehicle. */
inline bool is_aboard(const Object &person) {
  return person.as_person.vehicle != ObjectId::none && !person.has(Flag4::boarding);
}
