// How an order ends for somebody.
#include "combat/targets.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "people/people.h"

static u16 order_in(const PersonPart &part, i8 place) { return place < 0 ? part.immediate_order : part.orders[place]; }

static void empty(PersonPart &part, i8 place) {
  if (place < 0) part.immediate_order = 0;
  else part.orders[place] = 0;
}

/** The others close the circle around the Shaman. Without any she no longer waits for them, and walks as fast as before. */
static void leave_shaman(Tribe &tribe) {
  tribe.shaman_guards_changed = 1;
  tribe.shaman_guard_count--;
  if (i16(tribe.shaman_guard_count) > 0) return;
  tribe.shaman_guard_count = 0;
  Object *const shaman = tribe.shaman;
  if (shaman && shaman->speed != 0) draw_speed(*shaman);
}

/** The last one who has it gives it back. */
static void release(Order &order) {
  if (--order.references != 0) return;
  game_state.order_count--;
  if (order.object != ObjectId::none) delete_object(find(order.object));
}

/**
 * Who goes from tree to tree keeps his wood for the next one. He can carry no more, so he works there for nothing. With
 * improved gameplay he puts it down before he goes on: see `keeps_wood` in configure_person_order.
 */
static bool keeps_wood_for_next() { return !has(SessionFlag2::improved); }

// 004364d0
HOOKABLE void remove_person_order(Object *person, i8 place) {
  PersonPart &part = person->as_person;
  if (const u16 number = order_in(part, place)) {
    if (has_attack_reservation(person))
      if (Object *const target = find_living(part.work_target)) release_attack_reservation(target);
    Order &order = game_state.orders[number];
    if (order.is(OrderCommand::guard_shaman)) leave_shaman(tribe_of(person->tribe));
    else if (order.is(OrderCommand::fetch_wood) && keeps_wood_for_next()) part.set(Assignment::keeps_wood);
    release(order);
    empty(part, place);
  }
  part.order_state = 0;
  leave_marching_formation(person);
}
