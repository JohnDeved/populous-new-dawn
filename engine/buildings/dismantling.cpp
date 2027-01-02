// Taking a building apart, and who does it.
#include "buildings/buildings.h"
#include "movement/movement.h"
#include "orders/orders.h"
#include "people/people.h"

static bool is_for(const Order &order, const Object &building) {
  const OrderType &type = order_types[order.command];
  if (!type.has(OrderFlag::changes_to_dismantle)) return false;
  return building.id ==
         (type.has(OrderFlag::targets_cell) ? cell_at(PackedCell(order.b)).building_id() : ObjectId(order.a));
}

/** All who carry out this order now begin it anew. */
static void restart(const Order &order, Object *people) {
  const i32 number = &order - game_state.orders;
  i32 left = order.references;
  for (Object *person = people; person && left != 0; person = person->next_in_list) {
    if (person->person_state != PersonState::follows_orders) continue;
    const PersonPart &part = person->as_person;
    if ((part.immediate_order ? part.immediate_order : part.orders[part.order_cursor]) != number) continue;
    person->set(Flag2::restarts_state);
    left--;
  }
}

/** The people in the building come out and help. They share one order. */
static void call_out(Object &building, PackedCell place) {
  const u16 order = allocate_person_order();
  if (order == 0) return;
  u32 target = u32(building.id) | u32(place) << 16;
  fill_order(order, OrderCommand::dismantle, &target, u8(OrderBit::by_program));
  const BuildingPart &part = building.as_building;
  constexpr int places = 6;
  // The original looks at one place more than there are, which holds the number of the smoke
  for (int i = 0; i <= places; i++) {
    Object *const person = find_living(i < places ? part.occupants[i] : part.smoke);
    if (!person) continue;
    leave_building_slot(&building, person);
    clear_person_orders(person);
    attach_person_order(person, order, 0);
    cancel_obstacle_steering(person);
    change_state(*person, state_after_interruption(*person));
  }
}

// 0040a0c0
HOOKABLE void set_dismantling(Object *building, i8 on) {
  if (!on) {
    building->as_building.clear(BuildingFlag::is_dismantled);
    each_order(game_state.orders, [building](Order &order) {
      if (order.is(OrderCommand::dismantle) && ObjectId(order.a) == building->id)
        order.flags |= u8(OrderBit::cancelled);
    });
    return;
  }
  building->as_building.set(BuildingFlag::is_dismantled);
  const PackedCell place = place_inside(*building).half_cell().corner().packed();
  each_order(game_state.orders, [building, place](Order &order) {
    if (!is_for(order, *building)) return;
    order.command = u8(OrderCommand::dismantle);
    order.a = u16(building->id);
    order.b = u16(place);
    restart(order, tribe_of(building->tribe).people);
  });
  if (building->as_building.inside != 0) call_out(*building, place);
}
