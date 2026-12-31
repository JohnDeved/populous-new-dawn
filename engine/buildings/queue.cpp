// Who waits before a school or workshop, and in which order.
#include "buildings/queue.h"

#include "buildings/buildings.h"
#include "orders/orders.h"

/** The last one before a queue comes back to where it has been, or none when it ends. */
static Object *closes_circle(Object *first) {
  // One goes two steps while the other goes one. They only meet in a circle
  Object *slow = first, *fast = first;
  do {
    for (int i = 0; i < 2; i++) {
      if (fast) fast = behind(*fast);
    }
    if (!fast) return nullptr;
    slow = behind(*slow);
  } while (slow != fast);
  // From there it is as far to the beginning of the circle as from the first one
  Object *begin = first;
  for (; begin != slow; begin = behind(*begin)) slow = behind(*slow);
  Object *last = begin;
  while (behind(*last) != begin) last = behind(*last);
  return last;
}

void end_queue(Object &building) {
  Object *const first = has(SessionFlag2::improved) ? first_in_queue(building) : nullptr;
  Object *const last = first ? closes_circle(first) : nullptr;
  if (last) last->as_person.reservation_next = 0;
}

/** Whether a person still wants to go in here, and has come to his place in the queue. */
static bool waits_at(const Object &building, const Object &person) {
  if (person.kind != Kind::person) return false;
  if (person.person_state != PersonState::follows_orders && person.person_state != PersonState::taken_by_computer)
    return false;
  const Order *const order = current_order(person);
  return order && !order->has(OrderBit::cancelled) && order->is(OrderCommand::enter_building) &&
         order->a == u16(building.id) && person.substate == u8(EntryStep::waits);
}

// 00409500
HOOKABLE u8 is_queued_at_building(const Object *building, const Object *person) { return waits_at(*building, *person); }

/** Let `next` follow behind a person, or stand first when there is nobody before it. */
static void link(Object &building, Object *before, ObjectId next) {
  if (before) before->as_person.reservation_next = u16(next);
  else building.as_building.queue_head = next;
}

static void forget_place(Object &person) {
  person.as_person.reservation_next = 0;
  person.clear(Flag3::in_queue);
}

// 00409580
HOOKABLE void prune_building_queue(Object *building) {
  end_queue(*building);
  BuildingPart &part = building->as_building;
  if (!first_in_queue(*building)) part.queue_head = ObjectId::none;
  i32 place = 0, first_gap = -1;
  Object *before = nullptr;
  for (Object *person = first_in_queue(*building), *next; person; person = next, place++) {
    next = behind(*person);
    const ObjectId next_id = next_in_queue(*person);
    if (waits_at(*building, *person)) {
      if (next_id == ObjectId::none) person->as_person.reservation_next = 0;  // also instead of a number of no object
      before = person;
      continue;
    }
    // A dead one behind him stays in the queue
    link(*building, before, next_id);
    if (first_gap < 0) first_gap = place;
    forget_place(*person);
  }
  part.set(BuildingFlag::queue_must_close_up);
  part.queue_from = limited(first_gap, 0, 255);
}

/** Stand behind the last one. If he is dead nobody is linked: this one then waits, but the queue does not know him. */
static void link_to_last(Object &building, Object &person) {
  for (Object *last = first_in_queue(building); last; last = behind(*last)) {
    if (next_in_queue(*last) != ObjectId::none) continue;
    last->as_person.reservation_next = u16(person.id);
    return;
  }
}

/** Whether the last one has a number that no object can have, see next_in_queue. A dead one behind him does not count. */
static bool leads_nowhere(const Object &building) {
  const Object *last = first_in_queue(building);
  while (last && next_in_queue(*last) != ObjectId::none) last = behind(*last);
  return last && last->as_person.reservation_next != 0;
}

// 00409b10
HOOKABLE void append_building_queue(Object *person, Object *building) {
  end_queue(*building);
  if (leads_nowhere(*building)) prune_building_queue(building);
  BuildingPart &part = building->as_building;
  if (part.queue_head == ObjectId::none) part.queue_head = person->id;
  else link_to_last(*building, *person);
  person->set(Flag3::in_queue);
  person->as_person.reservation_next = 0;
}

// 00409bb0
HOOKABLE void leave_queue(Object *person, Object *building) {
  prune_building_queue(building);
  forget_place(*person);
}

// 00409bd0
HOOKABLE Object *building_queue_predecessor(const Object *person, const Object *building) {
  Object *before = nullptr;
  for (Object *other = first_in_queue(*building); other && other != person; other = behind(*other)) before = other;
  return before;
}

// 00409c50
HOOKABLE Object *building_queue_person(const Object *building, i32 place) {
  Object *person = first_in_queue(*building);
  if (place < 0) {
    while (person && next_in_queue(*person) != ObjectId::none) person = behind(*person);
    return person;
  }
  for (; person && place > 0; place--) person = behind(*person);
  return person;
}

static bool still_wants_in(const Object &person) {
  if (person.person_state == PersonState::taken_by_computer) return true;
  if (person.person_state != PersonState::follows_orders) return false;
  const Order *const order = current_order(person);
  return order && order->is(OrderCommand::enter_building) && order->a == i16(person.as_person.target);
}

// 00409d40
HOOKABLE void leave_queue_if_reordered(Object *person) {
  if (still_wants_in(*person)) return;
  prune_building_queue(object_by_id[i16(person->as_person.target)]);
  forget_place(*person);
}
