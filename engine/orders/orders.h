// Orders of people, and guard posts.
#pragma once
#include "records/objects.h"
#include "records/state.h"

extern "C" {
  /** An order nobody uses, 0 if there is none. With a crowd people who ask for themselves get one of `more_orders`. */
  i16 allocate_person_order();
  /** `target` is what the command needs: a point, a cell with extents, or an object. */
  void fill_order(i16 order, OrderCommand command, u32 *target, u8 flags);
  /** Put it into a place of his queue. -1 makes it the immediate order. */
  void attach_person_order(Object *person, u16 order, i8 place);
  /** People like him in his cell, who do the same, get this order too, as an immediate one. */
  void share_combat_order(const Object *person, u32 order);
  void remove_current_order(Object *person);
  /** Takes an order from a place of his queue, -1 for the immediate one. The record is free when nobody has it any more. */
  void remove_person_order(Object *person, i8 place);
  u32 order_walk_to(Object *person, MapPoint *goal);
  void order_build(Object *person, Object *plan);
  /** `building` is its address. */
  u32 order_enter_building(Object *person, i32 building);
  /** Whether a valid order waits behind the current one. It looks up to the last place and does not go on at the first. */
  u32 has_following_person_order(const Object *person);
  /** Cancels orders whose target or place is gone, also those that wait to be given. */
  void cancel_invalid_orders();
  /** Where an order leads to. */
  u8 order_target_position(const Order *order, MapPoint *place);
#ifdef __wasm__
  /** Ours: a mission with a crowd begins. Nothing of the last one may be left in what only a crowd has. */
  void begin_crowd();
#endif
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

/**
 * The order of somebody who attacks the area around him by himself, so many half cells to each side. 0: none is left.
 * With a crowd it can be one that others have.
 */
u16 order_to_attack_around(PackedCell centre, u8 reach, u8 flags);

/** The record behind this one. With a crowd the others follow after the last one of the original. */
inline Order *next_order(Order *order) {
  const bool goes_on = order == &game_state.orders[most_orders - 1] && has(SessionFlag2::crowd);
  return goes_on ? game_state.orders + first_more_order + 1 : order + 1;
}

/** Visits every order that somebody has, from this record on. */
template <class Visit>
void each_order(Order *order, Visit visit) {
  i32 left = i16(game_state.order_count);
  for (; left != 0; order = next_order(order)) {
    if (order->references == 0) continue;
    left--;
    visit(*order);
  }
}
