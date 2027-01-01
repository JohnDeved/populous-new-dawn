// What all objects have in common: how they begin and end, their lists, their pictures. And one turn.
#pragma once
#include "records/objects.h"
#include "world/world.h"

extern "C" {
  /** One turn. */
  void main_loop_inner();
#ifdef __wasm__
  /** Ours, for a crowd: the same turn in parts. So many objects take their step, and who is next comes back. */
  Object *begin_turn(i32 many);
  Object *go_on_with_turn(Object *next, i32 many);
#endif
  /** Build all lists and counts anew, and pay mana every fourth turn. What runs before it sees the last count. */
  void recount_tribes();
  void clear_queued_flags();

  // Beginning and end, pool.cpp

  /** None when there is no room. The object takes its first step in the next turn, unless the maker lets it. */
  Object *create_object(Kind kind, u8 model, u8 tribe, const Position *place);
  /** The same for smoke, splashes and other things of short life. They have a few numbers of their own. */
  Object *create_secondary_object(Kind kind, u8 model, u8 tribe, const Position *place);
  /** Whether there is room for it. Some numbers are kept for more important things. */
  u8 secondary_pool_has_room(Kind kind, u8 model);
  /** Take an object off the map. It stays in the list of its tribe until the next recount. */
  void remove_object(Object *object);
  /** The same with all that belongs to its kind, such as the crew of a boat. */
  void delete_object(Object *object);
  /** remove_object for things of short life. Their number is free at once. */
  void free_secondary_object(Object *object);
  /** Steps of remove_object: only move the record to those that are dying, and then to those that are free. */
  void unlink_object(Object *object);
  void free_object(Object *object);
  void free_secondary_record(Object *object);
  void remove_object_light(Object *object);
  void remove_beacon(Object *beacon);

  void init_object_table();
  void number_objects();
  void reset_creation_args();
  void clear_objects_and_cells();
  /** After loading. The lists are then sorted by number, highest first. */
  void rebuild_object_lists();

  // What depends on the kind, kinds.cpp

  void init_object_type(Object *object);
  /** Do this before `state` changes, and init_object_state after it. Better call enter_state. */
  void empty_unit_function(void *unused);
  void init_object_state(Object *object);
  /** enter_state as a function. */
  void change_object_state(Object *object, u8 state);
  void step_object(Object *object);
  /** Always 1. Nobody calls it. */
  u8 empty_402e20();
  /** Copy everything but number, place, lists, state and counter. */
  void copy_object_template(Object *object, const Object *source);
  /** After loading: take the objects that triggers will give out off the map. They only wait to be copied. */
  void suspend_trigger_templates();

  // Places and cells, cells.cpp

  /** Whether it came into another cell. There it is the first in the list. */
  u32 move_object(Object *object, const Position *to);
  void insert_object_in_cell(Object *object, const MapPoint *place);
  /** The object must be in the list of its cell. */
  void remove_object_from_cell(Object *object);
  /** place_on_ground as a function. */
  void put_object_on_ground(Object *object);
  bool object_outside_building(const Object *object);
  /** Another object of the same kind and model in the same cell, or none. */
  Object *same_model_in_cell(const Object *object);
  /** Whether a trigger makes another one where there is one already. */
  u8 model_may_share_cell(i16 model, i16 kind);

  // Pictures, animations.cpp

  /** `picture` is the address of the object's sprite. The time goes on if it fits the new draw type. */
  void set_object_model(u16 *picture, u8 draw_type, u16 sprite);
  /** Once per picture, for all objects. */
  void step_animations();
  void step_object_animation(Object *object);
  void step_flame_frame(Object *object);
  /** Stop a morph, now or at a step. */
  void hold_animation(Object *object);
  void hold_animation_at(Object *object, u8 frame);
  /** Let a morph go on until this step. */
  void run_animation_to(Object *object, u8 frame);
  void release_animation(Object *object);
  u32 is_animation_held(const Object *object);
  /** Change once from one 3D object into another. */
  void start_one_off_morph(Object *object, u16 from, u16 to, u8 steps);
  void start_model_morph(Object *object, i32 model, u16 from, u16 to, u8 steps);

  // Kind general, general.cpp

  void init_general_object(Object *object);
  void init_general_state(Object *object);
  void step_general_object(Object *object);
  void align_model_to_cell(Object *object);
  void init_hut_annex(Object *annex);
  void init_workpiece(Object *workpiece);
  void step_workpiece(Object *workpiece);
  /** Let an object hang on another one. `link` is where it keeps the number, none for now. */
  void init_object_link(Object *object, ObjectId *link);
  /** Follow the height of the other one, and go when it goes. */
  void follow_linked_object(Object *object, ObjectId *link);
  void detach_linked_object(Object *object, ObjectId *link);

  // Kind helper, helpers.cpp

  void init_internal_object(Object *helper);
  void init_internal_object_state(Object *helper);
  void step_internal_object(Object *helper);

  // Rewards, rewards.cpp

  void init_reward(Object *reward);
  void deliver_reward(Object *reward);
  void step_reward_picture(Object *picture);
  /** Where a reward shows, for an object at its site. The answer is the height over the ground. */
  i16 reward_display_point(const Object *object, MapPoint *point);

  // Triggers and their Stone Heads, triggers.cpp

  void init_trigger(Object *trigger);
  void step_trigger(Object *trigger);
  /** Let the first trigger in this cell fire at its next step, without anybody who prays. */
  void force_trigger(PackedCell cell);
  void remove_trigger_in_cell(u8 x, u8 y);
  /** A trigger that has nothing left to give goes. */
  void delete_empty_triggers();
  /** Whether another trigger gives the same object. */
  u8 trigger_link_shared(const Object *trigger, ObjectId id);
  /** The Stone Head in the cell of an object, or none. One that sinks away does not count. */
  Object *find_stone_head_in_cell(const Object *object, u8 on_map_only);
  /**
   * Show at the Stone Head what its trigger does. Without a head it takes the one in the cell. `has_fired` lets the
   * head of a Shaman run to its end, `anew` also sets its 3D object.
   */
  void update_stone_head(const Object *trigger, Object *head, i8 has_fired, i32 anew);

  // Guards, guards.cpp

  /** Places for all who guard an area. */
  void step_guard_orders();
  /** Places for all who guard their Shaman. */
  void step_shaman_guards();

  // The camera and the alarm of a tower, player.cpp

  /** Angle from a place to a point far behind the camera of a tribe. */
  u16 tribe_camera_heading(TribeId tribe, const Position *place);
  /** Turn a person to the player who looks at him. */
  void face_player_camera(Object *person);
  void step_tower_alarm();
  void clear_tower_alarm();

  /** The names that the makers of the game used. */
  void get_unit_name(u16 kind, u16 model, wchar_t *kind_name, wchar_t *model_name);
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

inline void insert_in_own_cell(Object &object) { insert_object_in_cell(&object, object.position.own_point()); }

/** Set picture and draw type. The time goes on if it fits the new draw type. */
inline void set_picture(Object &object, u8 draw_type, u16 sprite) {
  const DrawType &type = draw_types[draw_type];
  object.sprite = sprite;
  object.draw_type = draw_type;
  object.morph = 0;
  object.render_flags = type.render_flags;
  object.palette = type.palette;
  object.set(RenderFlag::drawn_anew);
  if (type.restart || u16(object.frame_time) >= type.frame_count * 4) object.frame_time = 0;
}
inline void set_object_model(Object &object, Drawing drawing, u16 sprite) {
  set_object_model(&object.sprite, u8(drawing), sprite);
}
