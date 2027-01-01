// What people do by themselves who see an enemy: they get the order to attack the area around them.
#include "combat/targets.h"
#include "orders/orders.h"

static PackedCell place_of(const Object &person) { return person.position.point().half_cell().corner().packed(); }

static bool is_free(const Object &person) {
  return person_state_types[person.state].has(PersonStateFlag::free_for_tasks);
}

/** He goes, and with him those like him in his cell. */
static void attack_around(Object &person, PackedCell place, i32 reach, u8 flags) {
  const u16 order = order_to_attack_around(place, u8(reach), flags);
  if (order == 0) return;
  person.set(Flag2::restarts_state);
  attach_person_order(&person, order, -1);
  share_combat_order(&person, order);
}

// 0051e5e0
HOOKABLE void start_combat_response(Object *person) {
  const i32 range = engagement_range(person);
  if (range == 0) return;
  const i32 reach = range / 2 * 2;  // in half cells to each side, whole cells
  const PackedCell place = place_of(*person);
  // Who has nothing to do also goes for buildings, and where enough fight already
  const bool takes_all = is_free(*person) && person->as_person.vehicle == ObjectId::none;
  const Seen seen = detect_combat_threat(person, place, reach, reach, takes_all, takes_all);
  if (seen == Seen::nothing) return;
  u8 flags = u8(OrderBit::by_program);
  if (takes_all) flags |= u8(OrderBit::may_choose_full_fights);
  if (seen == Seen::building) flags |= u8(OrderBit::may_attack_buildings);
  attack_around(*person, place, reach, flags);
}

/** In a boat or balloon he attacks something. There he only looks for the dangerous ones. */
static bool attacks_from_vehicle(const Object &person) {
  const OrderCommand order = OrderCommand(person.as_person.order_state);
  return (order == OrderCommand::attack_area || order == OrderCommand::attack_object) &&
         person.as_person.vehicle != ObjectId::none;
}

// 0051e9a0
HOOKABLE void start_firewarrior_response(Object *person) {
  const i32 range = engagement_range(person);
  if (range == 0) return;
  const i32 reach = range / 2 * 2;  // in half cells to each side, whole cells
  const PackedCell place = place_of(*person);
  const bool only_preferred = attacks_from_vehicle(*person);
  const bool with_buildings = is_free(*person) && !only_preferred;
  const Seen seen =
      detect_firewarrior_target(person, place, reach, reach, with_buildings, only_preferred);
  if (seen == Seen::nothing) return;
  u8 flags = u8(OrderBit::by_program);
  if (seen == Seen::building) flags |= u8(OrderBit::may_attack_buildings);
  attack_around(*person, place, reach, flags);
}
