// Orders of people, and guard posts.
#pragma once
#include "records/objects.h"
#include "records/orders.h"

extern "C" {
  /** An order nobody uses, 0 if there is none. */
  i16 allocate_person_order();
  /** `target` is what the command needs: a point, a cell with extents, or an object. */
  void fill_order(i16 order, OrderCommand command, u32 *target, u8 flags);
  /** Put it into a place of his queue. -1 makes it the immediate order. */
  void attach_person_order(Object *person, u16 order, i8 place);
  void remove_current_order(Object *person);
  void cancel_invalid_orders();
  void move_point_out_of_building(const Object *person, MapPoint *point);
  void plan_wood_deliveries(Object *helper);

  /** Whether a guard can stand in all four quarters of a cell. */
  u8 guard_cell_valid(const MapPoint *point);
  void step_guard_post(Object *post);
  void free_guard_post(Object *post);
  /** The oldest posts go when there are too many. */
  void evict_guard_posts(Object *post);
}
