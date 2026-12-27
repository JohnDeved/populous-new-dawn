#pragma once
#include "records/objects.h"
#include "world/world.h"

extern "C" {
  Object *create_object(Kind kind, u8 model, u8 tribe, const Position *place);
  u32 move_object(Object *object, const Position *to);
  /** Build all lists and counts anew, and pay mana every fourth turn. What runs before it sees the last count. */
  void recount_tribes();
  void insert_object_in_cell(Object *object, const MapPoint *place);
  /** Do this before `state` changes, and init_object_state after it. Better call enter_state. */
  void empty_unit_function(void *unused);
  void init_object_state(Object *object);
  /** Take an object off the map. It stays in the list of its tribe until the next recount. */
  void remove_object(Object *object);
  /** The same with all that belongs to its kind, such as the crew of a boat. */
  void delete_object(Object *object);
  /** `picture` is the address of the object's sprite. The time goes on if it fits the new draw type. */
  void set_object_model(u16 *picture, u8 draw_type, u16 sprite);
  u32 is_animation_held(const Object *object);
  void step_flame_frame(Object *object);
  /** Let an object hang on another one. `link` is where it keeps the number, none for now. */
  void init_object_link(Object *object, ObjectId *link);
  void follow_linked_object(Object *object, ObjectId *link);
  /** Angle from a place to a point far behind the camera of a tribe. */
  u16 tribe_camera_heading(TribeId tribe, const Position *place);
}

/** Change the state of an object unless it is locked. The original has this in most places instead of a call. */
inline void enter_state(Object &object, u8 state) {
  if (object.has(Flag2::state_is_locked)) return;
  empty_unit_function(&object);
  object.state = state;
  init_object_state(&object);
}
inline void enter_state(Object &object, PersonState state) { enter_state(object, u8(state)); }
inline void enter_state(Object &object, BuildingState state) { enter_state(object, u8(state)); }
inline void enter_state(Object &object, VehicleState state) { enter_state(object, u8(state)); }
inline void enter_state(Object &object, SceneryState state) { enter_state(object, u8(state)); }
inline void enter_state(Object &object, GeneralState state) { enter_state(object, u8(state)); }
inline void enter_state(Object &object, HelperState state) { enter_state(object, u8(state)); }

/** Set an object down. The original has this in most places instead of a call. */
inline void place_on_ground(Object &object) {
  object.position.height = calc_point_height(object.position.x, object.position.y);
  object.clear(Flag4::above_ground);
}
