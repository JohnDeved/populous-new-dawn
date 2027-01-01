// Orders of people, and guard posts.
#pragma once
#include "records/objects.h"
#include "records/state.h"

extern "C" {
  /** An order nobody uses, 0 if there is none. With a crowd some are kept from people who ask for themselves. */
  i16 allocate_person_order();
  /** `target` is what the command needs: a point, a cell with extents, or an object. */
  void fill_order(i16 order, OrderCommand command, u32 *target, u8 flags);
  /** Put it into a place of his queue. -1 makes it the immediate order. */
  void attach_person_order(Object *person, u16 order, i8 place);
  void remove_current_order(Object *person);
  u32 order_walk_to(Object *person, MapPoint *goal);
  void order_build(Object *person, Object *plan);
  /** `building` is its address. */
  u32 order_enter_building(Object *person, i32 building);
  /** Whether a valid order waits behind the current one. It looks up to the last place and does not go on at the first. */
  u32 has_following_person_order(const Object *person);
  void cancel_invalid_orders();
  void move_point_out_of_building(const Object *person, MapPoint *point);
  void plan_wood_deliveries(Object *helper);
  /** One turn of the order to enter a building. 1 when the order is done, or cannot be done. */
  u8 step_enter_building_order(Object *person);
  /** One turn of who works in a workshop. 1 when he is done. */
  u8 step_workshop_worker(Object *person);

  /** Whether a guard can stand in all four quarters of a cell. */
  u8 guard_cell_valid(const MapPoint *point);
  void step_guard_post(Object *post);
  void free_guard_post(Object *post);
  /** The oldest posts go when there are too many. */
  void evict_guard_posts(Object *post);
}

/** The order that a person follows now, or none. An immediate one comes before the others. */
inline const Order *current_order(const Object &person) {
  const PersonPart &part = person.as_person;
  const u16 order = part.immediate_order ? part.immediate_order : part.orders[part.order_cursor];
  return order ? &game_state.orders[order] : nullptr;
}
