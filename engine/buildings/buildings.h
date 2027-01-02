#pragma once
#include "records/objects.h"

extern "C" {
  /** The point before the door. */
  void building_outside_point(const Object *building, MapPoint *point);
  /** The point just inside the door. */
  void building_inside_point(const Object *building, MapPoint *point);
  void building_plan_outside_point(const Object *plan, MapPoint *point);
  /** The building at a person, of this BuildingModel or of any (0). */
  Object *building_at_person(const Object *person, i8 model);
  /** What a building or plan costs in wood, and what it has. The last two answers may be left out. */
  i32 missing_wood(const Object *building, u32 *cost, i32 *delivered, i32 *carried, u8 *is_complete);
  /** The object with this number, or none if it is gone. */
  Object *live_object(ObjectId id);
  /** The cell of a point, as a PackedCell. */
  u32 anchor_to_cell(const MapPoint *point);

  void init_building(Object *building);
  void init_building_state(Object *building);
  /** One turn: the door, damage, the queue, and then what it does in its state. */
  void step_building(Object *building);
  void destroy_building(Object *building);
  /** Take a building off the map with all that belongs to it. */
  void release_building(Object *building);
  void damage_building(Object *building, i16 damage, i8 attacker);
  void record_building_attacker(Object *building, i8 attacker);
  void step_sinking_building(Object *helper);
  void init_building_debris(Object *debris);
  void step_building_debris(Object *debris);

  void init_building_plan(Object *plan);
  void init_building_plan_state(Object *plan);
  void step_building_plan(Object *plan);
  void remove_building_plan(Object *plan);
  i8 change_plan_wood(Object *plan, i32 amount);
  /** Whether it is the plan of a tower that belongs to another tribe. */
  u8 is_foreign_tower_plan(const Object *plan, i8 tribe);

  /** Point on the line through the door that is closest to a place. */
  void building_approach_point(const Object *building, const Position *from, MapPoint *point);
  /** Place of one of the six sockets. The answer is its height over the ground. */
  i32 building_socket_point(const Object *building, i8 socket, Position *point);
  /** How far a manned tower sees, in cells. 0 when nobody is in it. */
  i32 tower_view_radius(const Object *tower);
  /** List all cells of a ground plan, a row of `shapes`, with its border. */
  void shape_cells(u32 shape, PackedCell place, FoundCell *cells, i32 *count);
  void allow_building(u8 model, i32 tribe);
  void allow_building_once(u8 model, i32 tribe, i8 allowed);
  /** Begin to take it apart, or stop that. People who have an order for it change over. */
  void set_dismantling(Object *building, i8 on);
  void open_activity_panel(Object *object);

  // Steps of step_building

  /** Move a building to the middle of its model. It is in the list of that cell only. */
  void building_model_position(Object *building);
  /** Write a building into all cells that it covers, or take it out again with mode 0. */
  void register_building_footprint(Object *building, i8 mode);
  void level_building_ground(Object *building);
  void step_building_terrain(Object *building);
  /** Every fourth turn, see whether enemies are still on its cells. */
  void clear_ended_assault(Object *building);
  /** Take the damage of this turn. This can delete the building. */
  void process_building_damage(Object *building);
  void call_people_inside(Object *building);
  void step_workshop(Object *building);
  void step_hut_upgrade(Object *building);
  void step_hut_birth(Object *building);
  void update_occupancy_smoke(Object *building);
  void step_building_collapse(Object *building);
  void step_building_burn(Object *building);
  void step_vault_sinking(Object *building);

  // Who is inside

  /**
   * Give a person the first free place. Nothing happens in an unfinished building, in most of another tribe, and in a
   * full one. But for a Shaman the first one inside has to leave a full one.
   */
  void enter_building(Object *person, Object *building);
  /**
   * Let a person out, or the first one inside if none is given. He stays where he is and turns to the place beside the
   * door. The answer is who has come out. With improved gameplay he leaves the one that has him if this one does not.
   */
  Object *leave_building_slot(Object *building, Object *person);
  /** Let a person out of the building in his cell, or of the one that has him when there is none. */
  void leave_building(Object *person);
  /** What the trainees in a school are worth together, or 0 when that is not enough for one new person. */
  i32 training_occupant_weight(const Object *school);
  void reprice_training(Object *school);

  // The queue before a school or workshop, queue.cpp

  /** Whether a person is at his place in the queue of this building, and still wants to go in. */
  u8 is_queued_at_building(const Object *building, const Object *person);
  /** Take everybody out of the queue who does not wait here any more. The others then close up. */
  void prune_building_queue(Object *building);
  void append_building_queue(Object *person, Object *building);
  void leave_queue(Object *person, Object *building);
  /** For somebody who begins a new state: he leaves the queue unless he still wants to go in. */
  void leave_queue_if_reordered(Object *person);
  /** Who stands before this person, or none. If he is not in the queue it is the last one. */
  Object *building_queue_predecessor(const Object *person, const Object *building);
  /** Who has this place in the queue, from 0 on. -1 is the last place. None if nobody living is there. */
  Object *building_queue_person(const Object *building, i32 place);
  /** Where this place of the queue is on the map. */
  void building_queue_point(const Object *building, i32 place, MapPoint *point);

  /**
   * One turn of a school. At full cost the trainees go, and new people of its kind come out with their orders.
   * Between two trainings somebody who has nothing to learn makes room for others.
   */
  void step_training_conversion(Object *school);

  void init_body(Object *body);
  void step_body(Object *body);
  void init_guard_helper(Object *guard);
  /** Every second turn a guard order looks for enemies in its area. */
  void scan_order_area(Object *guard);
  /** Lean one step toward one of eight directions, up to a limit. */
  void tilt_toward_sector(u16 direction, u16 *pitch, u16 *roll);
  /**
   * Let faces of a 3D object fly away as debris, and count them. `stage` 0 to 3 takes those that are lost with
   * that stage, 255 takes all. A Tornado can carry them. `gently`: slower, and with a spin at random.
   * `most` and `after` pick a part of the faces, by their number. -1 takes all.
   */
  i32 collapse_building_faces(Object *object, i8 gains_stage, i8 is_building, u8 stage, const Object *tornado,
                              i8 gently, i32 most, i32 after, i8 for_statue);
}

/** Take numbers out of a school that belong to nobody inside. An older save can have them, see leave_building_slot. */
void forget_strangers(Object &school);

/** The point inside the door, where the original does not call building_inside_point. */
inline MapPoint place_inside(const Object &building) {
  const ShapeEntry &shape = shapes[model_of(building).shapes[i16(building.angle) / 512]];
  return building.as_building.anchor.moved(shape.inside_x * 64 - shape.origin_x * 256,
                                           shape.inside_y * 64 - shape.origin_y * 256);
}
