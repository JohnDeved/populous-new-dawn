// Everything on the map is an object: one record of 179 bytes. The bytes from 0x68 on belong to its kind.
#pragma once
#include "buildings.h"
#include "people.h"
#include "scenery.h"
#include "vehicles.h"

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

enum class GeneralModel : u8 { trigger = 6 };
enum class EffectModel : u8 { dust = 3, swamp = 18, splash = 65, late = 90 };
enum class ShotModel : u8 { firewarrior = 6 };
enum class HelperModel : u8 {
  formation = 1,
  beacon = 2,
  unused_soul = 4,
  formation_2 = 6,
  fight = 8,
  melee_encounter = 9,
  guard = 10,
  body = 12,
  tower_beacon = 13,
  guard_post = 16,
};

// Three words of the record hold flags. The type of a flag says in which word it is

enum class Flag2 : u32 {
  dead = 0x1,
  sinks_into_ground = 0x2,
  ground_changed = 0x4,
  restarts_state = 0x10,
  turns_to_angle = 0x80,  // turn_to.x is an angle and not a point
  turns_now = 0x1000,
  frozen = 0x4000,         // in a seat
  out_of_reach = 0x10000,  // dying or busy in a Vault
  airborne = 0x80000,
  indoors = 0x800000,
  plans_routes = 0x2000000,  // else he walks straight
  forgets_orders_on_landing = 0x8000000,
  leaves_building = 0x20000000,
  step_begins = 0x40000000,  // first turn of this substate
  needs_route = 0x80000000,
};

enum class Flag3 : u32 {
  hit_by_push = 0x8,
  never_boards = 0x2000,  // by himself
};

enum class Flag4 : u32 {
  may_enter_building = 0x10007,   // any of four reasons to walk into a building
  stays_ashore = 0x8,             // guards
  ordered_without_shift = 0x200,  // by a human player
  ghost = 0x800,
  invisible = 0x1000,
  boarding = 0x2000000,  // on the jump into the vehicle
  goal_was_moved = 0x4000000,
  works_from_vehicle = 0x8000000,
  route_failed = 0x10000000,
  counted = 0x20000000,  // set up, and part of all lists
};

enum class RenderFlag : u16 { queued = 0x1, balloon_rests = 0x20 };

#pragma pack(push, 1)

struct GuardPostPart {
  u8 unknown_68[0x70 - 0x68];
  i16 age;
  u8 unknown_72[0xb3 - 0x72];
};
static_assert(sizeof(GuardPostPart) == sizeof(PersonPart));

struct EffectPart {
  u8 unknown_68[0x88 - 0x68];
  u8 camera_turn;
  u8 unknown_89[0xb3 - 0x89];
};
static_assert(sizeof(EffectPart) == sizeof(PersonPart));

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
  };
  union {
    u8 substate;
    AngelStep angel_substate;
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
  MapPoint turn;  // where to turn to
  u8 unknown_5b[0x5d - 0x5b];
  u16 heading;
  i16 speed;
  i16 motion_timer;
  i16 route;  // row of game_state.routes, 0 none
  u8 recovery_counter;
  u8 motion_mode;
  i8 route_step;
  union {
    PersonPart person;
    AngelPart angel;
    BuildingPart building;
    BuildingPlanPart plan;
    VehiclePart vehicle;
    SceneryPart scenery;
    EffectPart effect;
    GuardPostPart guard_post;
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

  bool is(HelperModel wanted) const { return kind == Kind::helper && helper_model == wanted; }
};
static_assert(sizeof(Object) == 0xb3);
static_assert(offsetof(Object, cell_next) == 0x20 && offsetof(Object, heading) == 0x5d);
static_assert(offsetof(Object, person) == 0x68);

struct MovementType {
  i16 turn_rate;
  u8 unknown_2[0x4 - 0x2];
  i16 speed;
  i16 second_speed;
  i16 walk_limit;
  i16 climb_limit;
  i16 push_limit;
  i16 push_height_limit;
  u8 unknown_10[0x12 - 0x10];
  i16 sink_limit;  // gravity
  i16 land_friction;
  i16 water_friction;
  u8 unknown_18[0x1a - 0x18];
};
static_assert(sizeof(MovementType) == 0x1a && offsetof(MovementType, land_friction) == 0x14);

#pragma pack(pop)

extern "C" {
  extern Object *object_by_id[];  // from the number of an object to its record
  extern const MovementType movement_types[12];

  extern Object *objects_active;
  extern Object *secondary_objects_active;
}

/** The object with this number, or none. It may be dead already. */
inline Object *find(ObjectId id) { return object_by_id[u16(id)]; }

/** The object with this number, if it still lives. */
inline Object *find_living(ObjectId id) {
  if (id == ObjectId::none) return nullptr;
  Object *const found = find(id);
  return found->has(Flag2::dead) || found->kind == Kind::none ? nullptr : found;
}

inline Object *next_in_cell(const Object &object) { return find(object.cell_next); }

/** Put an object at the front of the list of its tribe or kind. */
inline void add_to(Object *&list, Object &object) {
  object.next_in_list = list;
  list = &object;
}

inline const UnitTypeVehicle &type_of_vehicle(const Object &vehicle) { return unit_type_array_vehicle[vehicle.model]; }

/** In a seat, not still on the jump into the vehicle. */
inline bool is_aboard(const Object &person) {
  return person.person.vehicle != ObjectId::none && !person.has(Flag4::boarding);
}
