// Orders that can not be carried out any more.
#include "objects/objects.h"
#include "orders/orders.h"
#include "world/world.h"

/** An order for a cell names the object there too, such as the tree or the building. */
static bool needs_object(const Order &order) {
  const OrderType &type = order_types[order.command];
  return type.has(OrderFlag::targets_cell) || type.has(OrderFlag::targets_thing) ||
         type.has(OrderFlag::targets_building) || type.has(OrderFlag::targets_enemy);
}

static void cancel(Order &order) { order.flags |= u8(OrderBit::cancelled); }

static void cancel_without_target(Order &order) {
  if (needs_object(order) && !order.has(OrderBit::cancelled) && !find_living(ObjectId(order.a))) cancel(order);
}

/** Nobody can guard there any more. The guard posts in the cell go too. */
static void cancel_guard(Order &order) {
  MapPoint place;
  order_target_position(&order, &place);
  if (guard_cell_valid(&place)) return;
  cancel(order);
  // Of a deleted post the original still reads who comes next
  for (Object *o = first_in(cell_at(place.half_cell())); o; o = next_in_cell(*o))
    if (o->is(HelperModel::guard_post)) delete_object(o);
}

static void check(Order &order) {
  cancel_without_target(order);
  if (order.has(OrderBit::cancelled)) return;
  switch (OrderCommand(order.command)) {
    case OrderCommand::guard:
    case OrderCommand::patrol: cancel_guard(order); break;
    case OrderCommand::unknown_26: cancel(order); break;
    case OrderCommand::pray:
      if (find(ObjectId(order.a))->scenery_state == SceneryState::sinks_away) cancel(order);
      break;
    default: break;
  }
}

// 00436db0
HOOKABLE void cancel_invalid_orders() {
  each_order(game_state.orders, check);
  for (Tribe &tribe : game_state.tribes)
    for (i32 i = 0; i < tribe.staged_total; i++) {
      Order &order = tribe.staged_orders[i];
      cancel_without_target(order);
      if (order.is(OrderCommand::unknown_26)) cancel(order);
    }
}
