// Which record a new order gets.
#include "orders/orders.h"

/**
 * In a crowd so many people give themselves orders, such as to rest or to fight, that no record would be left. So many
 * stay free for all other orders, first of all those of the player.
 */
constexpr int kept_in_crowd = 100;

/**
 * `early_visit` is set exactly while the objects take their step, and there people give themselves orders. The few
 * orders that a building gives in its step wait too.
 */
static bool is_kept() {
  return has(SessionFlag2::crowd) && has(LevelFlag1::early_visit) &&
         i16(game_state.order_count) >= most_orders - kept_in_crowd;
}

// 00436c20
HOOKABLE i16 allocate_person_order() {
  if (is_kept()) return 0;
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
