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

/**
 * With a crowd: the last order to attack around a cell, by what it says. All who see enemies from the same cell do the
 * same, so one order is enough for them. Else thousands would need one each, and there are not so many. Two can have the
 * same place in this table. Then the later one counts.
 */
constexpr int place_bits = 14;
static u16 attack_orders[1 << place_bits];

#ifdef __wasm__  // the judge has no address for it
void begin_crowd() {
  forget_full_cells();
  for (int i = 0; i < more_orders; i++) game_state.orders[first_more_order + i] = {};
  for (u16 &order : attack_orders) order = 0;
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

static u16 &last_attack_order(u32 target, u8 flags) {
  constexpr u32 spreads = 0x9e3779b1;  // neighbours get places far apart
  return attack_orders[(target ^ flags << 24) * spreads >> (32 - place_bits)];
}

static bool says(const Order &order, u32 target, u8 flags) {
  return order.references > 0 && order.is(OrderCommand::attack_area_by_itself) && order.flags == flags &&
         order.a == u16(target) && order.b == target >> 16;
}

u16 order_to_attack_around(PackedCell centre, u8 reach, u8 flags) {
  u32 target = reach << 24 | reach << 16 | u16(centre);
  const bool is_crowd = orders_itself();
  if (is_crowd) {
    const u16 known = last_attack_order(target, flags);
    if (known && says(game_state.orders[known], target, flags)) return known;
  }
  const i16 order = allocate_person_order();
  if (order == 0) return 0;
  fill_order(order, OrderCommand::attack_area_by_itself, &target, flags);
  if (is_crowd) last_attack_order(target, flags) = order;
  return order;
}
