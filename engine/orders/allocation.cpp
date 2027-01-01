// Which record a new order gets.
#include "orders/orders.h"
#include "people/people.h"

/**
 * In a crowd so many people give themselves orders, to fight or to rest, that none of the 800 would be left for the
 * player. `early_visit` is set exactly while the objects take their step, and there people do that. The few orders that
 * a building gives in its step come from there too.
 */
static bool orders_itself() { return has(SessionFlag2::crowd) && has(LevelFlag1::early_visit); }

/** The last ones would take a long search each time. */
constexpr int kept_free = 200;

static i16 allocate_more() {
  if (i16(game_state.order_count) >= more_orders - kept_free) return 0;
  Order *const more = game_state.orders + first_more_order;
  u16 &last = more->a;
  for (int tried = 1; tried < more_orders; tried++) {
    last = last + 1 < more_orders ? last + 1 : 1;
    if (more[last].references != 0) continue;
    more[last].flags = 0;
    more[last].command = 0;
    more[last].object = ObjectId::none;
    return first_more_order + last;
  }
  return 0;
}

#ifdef __wasm__  // the judge has no address for it
void begin_crowd() {
  forget_full_cells();
  for (int i = 0; i < more_orders; i++) game_state.orders[first_more_order + i] = {};
}
#endif

// 00436c20
HOOKABLE i16 allocate_person_order() {
  if (orders_itself()) return allocate_more();
  i32 number = i16(game_state.order_cursor);
  for (int tried = 0; tried < most_orders; tried++, number++) {
    if (number >= most_orders) number = 1;
    Order &order = game_state.orders[number];
    if (order.references != 0) continue;
    order.flags = 0;
    order.command = 0;
    order.object = ObjectId::none;
    game_state.order_cursor = number + 1 < most_orders ? number + 1 : 1;
    return number;
  }
  return 0;
}
