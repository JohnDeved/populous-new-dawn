#pragma once
#include "records/objects.h"

extern "C" {
  /** The point before the door. */
  void building_outside_point(const Object *building, MapPoint *point);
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
  u32 change_plan_wood(Object *plan, i32 amount);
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
  void open_activity_panel(Object *object);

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
