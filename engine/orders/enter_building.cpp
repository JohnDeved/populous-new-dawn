// The order to enter a building: through the door, or first into the queue before it.
#include "buildings/buildings.h"
#include "buildings/queue.h"
#include "movement/movement.h"
#include "orders/orders.h"
#include "paths/paths.h"
#include "people/people.h"
#include "records/state.h"

// How near is near enough, on each axis
constexpr i32 at_his_place = 12;
constexpr i32 at_the_door = 112;
constexpr i32 near_the_queue = 1336;

constexpr i16 patience = 256;      // turns until he begins anew when he does not reach his place
constexpr u8 pause_of_queue = 16;  // until the next one may go to the door
constexpr u8 door_time = 16;       // turns that somebody counts who is on his way through the door
constexpr i32 most_in_door = 120;

static EntryStep step_of(const Object &person) { return EntryStep(person.substate); }
static void go_on_with(Object &person, EntryStep step) { person.substate = u8(step); }

/** Across 0x8000, where the numbers change their sign, nothing is near. */
static bool is_near_goal(const Object &person, i32 reach) {
  return distance(i16(person.goal.x), i16(person.position.x)) < reach &&
         distance(i16(person.goal.y), i16(person.position.y)) < reach;
}

/** Two who come together can pass the door a turn apart. */
static bool is_at_door(const Object &person) { return person.counter % 2 == 0 && is_near_goal(person, at_the_door); }

/** Only who can build may work in a workshop. */
static bool may_work_in(const Object &building, const Object &person) {
  return !type_of_building(building).has(BuildingTypeFlag::workshop) ||
         order_types[u8(OrderCommand::build)].people & 1 << (person.model & 31);
}

/** The building that a new order leads to, or none if he cannot go there or is in it already. */
static ObjectId wanted_building(const Object &person) {
  ObjectId target = person.as_person.target;
  if (person.has(Flag4::ghost)) {
    const Object *const building = find_living(target);
    if (building && !type_of_building(*building).has(BuildingTypeFlag::school)) target = ObjectId::none;
  }
  if (person.has(Flag2::indoors)) {
    const Object *const building = building_at_person(&person, 0);
    if (building && building->id == person.as_person.target) target = ObjectId::none;
  }
  const Object *const building = find_living(target);
  return building && !may_work_in(*building, person) ? ObjectId::none : target;
}

static bool has_free_place(const Object &building) {
  return building.as_building.inside < type_of_building(building).slots;
}

/** Whether nobody waits, and neither the building nor its door is full. */
static bool can_go_straight_in(const Object &building) {
  return building.as_building.queue_head == ObjectId::none && has_free_place(building) &&
         building.as_building.entering < type_of_building(building).slots;
}

static void walk_to_door(Object &person, const Object &building) {
  MapPoint door;
  building_outside_point(&building, &door);
  set_planned_person_destination(&person, &door);
  start_walking(&person);
}

/** Aim at a place in the queue. */
static void send_to_place(Object &person, const Object &building, u8 place) {
  MapPoint point;
  building_queue_point(&building, i8(place), &point);
  set_planned_person_destination(&person, &point);
}

static void take_place_behind(Object &person, const Object *before) {
  u8 &place = person.as_person.order_phase;
  place = 0;  // first of all, because the last one in the queue can be himself
  if (before) place = before->as_person.order_phase + 1;
}

/** Whether he stands in the queue, and his place in it. */
static bool find_place(const Object &person, const Object &building, u8 &place) {
  place = 0;
  for (const Object *other = first_in_queue(building); other; other = behind(*other), place++)
    if (other == &person) return true;
  return false;
}

/** His order has begun anew while he was in the queue, so he goes back to his place. */
static void return_to_queue(Object &person, const Object &building) {
  PersonPart &part = person.as_person;
  part.order_phase = 0;
  go_on_with(person, EntryStep::waits);
  if (u8 place; find_place(person, building, place)) {
    part.order_phase = place;
    if (is_near_goal(person, at_his_place)) stop_person_movement(&person);
  } else {
    part.order_aux = 1;
  }
  send_to_place(person, building, part.order_phase);
}

static void begin(Object &person, const Object &building) {
  PersonPart &part = person.as_person;
  const BuildingType &type = type_of_building(building);
  part.work_target = part.target;
  part.timer = patience;
  go_on_with(person, EntryStep::walks_to_door);
  if (type.has(BuildingTypeFlag::school)) part.set(Assignment::goes_to_work);
  if (person.has(Flag3::in_queue)) return return_to_queue(person, building);
  const bool is_there = building_at_person(&person, 0) == &building;
  if (is_there && (!type.has(BuildingTypeFlag::has_queue) || can_go_straight_in(building)))
    go_on_with(person, EntryStep::goes_in);
  else walk_to_door(person, building);
}

/** `queue_moves`: the end of the queue may be somewhere else now, so aim at it again. */
static void approach(Object &person, const Object &building, bool queue_moves) {
  person.as_person.set(Assignment::may_march);
  const Object *const last = queue_moves ? building_queue_person(&building, -1) : nullptr;
  if (last) send_to_place(person, building, last->as_person.order_phase);
  if (person.counter % 2 != 0) return;
  if (type_of_building(building).has(BuildingTypeFlag::has_queue) && is_near_goal(person, near_the_queue) &&
      !can_go_straight_in(building)) {
    go_on_with(person, EntryStep::joins_queue);
  } else if (is_near_goal(person, at_the_door)) {
    go_on_with(person, EntryStep::goes_in);
    drop_carried_wood(&person, false);
  }
}

static void join_queue(Object &person, Object &building) {
  go_on_with(person, EntryStep::waits);
  person.as_person.order_aux = 0;
  take_place_behind(person, building_queue_person(&building, -1));
  append_building_queue(&person, &building);
  send_to_place(person, building, person.as_person.order_phase);
  start_walking(&person);
}

/** Those before him have closed up. He does the same, and tells the next one. */
static void close_up(Object &person, const Object &building) {
  if (Object *const next = behind(person)) next->as_person.order_aux = 2;
  take_place_behind(person, building_queue_predecessor(&person, &building));
  send_to_place(person, building, person.as_person.order_phase);
  start_walking(&person);
}

/** Stand still and look at the one before him, or at the door. */
static void stop_at_place(Object &person, const Object &building) {
  stop_person_movement(&person);
  const u8 place = person.as_person.order_phase;
  MapPoint ahead;
  if (place == 0) building_inside_point(&building, &ahead);
  else building_queue_point(&building, i8(place) - 1, &ahead);
  const u16 angle = direction_to(person.position.point(), ahead);
  face(person, angle);
  release_route(&person);
  person.turn_to.x = angle;
  person.set(Flag2::turns_to_angle);
  person.set(Flag2::turns_now);
}

/** Who has nothing to learn here changes places with the next one, if that one has. */
static void let_next_pass(Object &person, Object &building) {
  const u8 product = type_of_building(building).product;
  if (person.model != product) return;
  Object *const next = behind(person);
  if (!next || next->model == product) return;
  Object *const before = building_queue_predecessor(&person, &building);
  if (before) before->as_person.reservation_next = u16(next_in_queue(person));
  else building.as_building.queue_head = next_in_queue(person);
  person.as_person.reservation_next = u16(next_in_queue(*next));
  next->as_person.reservation_next = u16(person.id);
  send_to_place(person, building, next->as_person.order_phase);
  start_walking(&person);
  send_to_place(*next, building, person.as_person.order_phase);
  start_walking(next);
  person.as_person.order_aux = next->as_person.order_aux = 1;  // both look up their place in the next turn
}

static void stand_in_queue(Object &person, Object &building) {
  PersonPart &part = person.as_person;
  if (part.order_aux != 0 && --part.order_aux == 0) close_up(person, building);
  if (is_near_goal(person, at_his_place)) {
    if (person.speed != 0) stop_at_place(person, building);
    if (person.counter % 16 == 0 && part.order_aux == 0) let_next_pass(person, building);
  } else if (person.speed == 0) {
    start_walking(&person);
    part.timer = patience;
  } else if (--part.timer < 1) {
    go_on_with(person, EntryStep::begins);
  }
  if (person.has(Flag2::is_pushed) || person.has(Flag2::ground_changed)) go_on_with(person, EntryStep::joins_queue);
}

static void wait(Object &person, Object &building) {
  person.set(Flag2::turns_at_once);
  BuildingPart &part = building.as_building;
  if (has_free_place(building) && part.entry_delay == 0 && part.queue_head == person.id && person.speed == 0) {
    go_on_with(person, EntryStep::is_called);
    part.entry_delay = pause_of_queue;
  } else {
    stand_in_queue(person, building);
  }
  if (step_of(person) != EntryStep::waits) prune_building_queue(&building);
}

/** Walk through the door. False when it is full. */
static bool step_into_door(Object &person, Object &building) {
  go_on_with(person, EntryStep::is_in_door);
  start_walking(&person);
  MapPoint inside;
  building_inside_point(&building, &inside);
  face(person, direction_to(person.position.point(), inside));
  person.clear(Flag4::may_enter_building);
  person.set(Flag4::enters_finished_building);
  set_direct_person_destination(&person, &inside);
  BuildingPart &part = building.as_building;
  const i32 slots = type_of_building(building).slots;
  if (part.entering >= slots) return false;
  if (building.has(Flag3::closed)) return true;
  part.entry_timer = door_time;
  // Neither limit is ever reached: there were less than `slots`, and no building has 120
  if (part.entering < most_in_door) part.entering++;
  if (part.entering > slots) building.set(Flag3::closed);
  return true;
}

/** Take a place inside. Returns whether the order is done; in schools and workshops it goes on. */
static bool take_place_inside(Object &person, Object &building) {
  enter_building(&person, &building);
  const BuildingType &type = type_of_building(building);
  if (type.has(BuildingTypeFlag::workshop)) {
    go_on_with(person, EntryStep::begins_work);
  } else if (type.has(BuildingTypeFlag::school)) {
    go_on_with(person, EntryStep::begins_training);
  } else {
    person.as_person.clear(SelectionFlag::selected_at_last_order);
    return true;
  }
  return false;
}

/** Returns whether the order is done. That is so too when a building without a queue is full. */
static bool go_in(Object &person, Object &building) {
  const bool has_room =
      has_free_place(building) && (step_of(person) != EntryStep::goes_in || step_into_door(person, building));
  if (has_room) return is_at_door(person) && take_place_inside(person, building);
  if (!type_of_building(building).has(BuildingTypeFlag::has_queue)) return true;
  go_on_with(person, EntryStep::is_turned_away);
  return false;
}

/** Back to the point before the door. Here he starts before he has a goal, in walk_to_door after it. */
static void walk_off(Object &person, const Object &building, EntryStep step) {
  go_on_with(person, step);
  start_walking(&person);
  MapPoint door;
  building_outside_point(&building, &door);
  set_planned_person_destination(&person, &door);
}

// 00434610
HOOKABLE u8 step_enter_building_order(Object *person) {
  PersonPart &part = person->as_person;
  part.clear(Assignment::may_march);
  const bool is_new = step_of(*person) == EntryStep::begins;
  Object *const building = find_living(is_new ? wanted_building(*person) : part.work_target);
  if (!building || !building->as_building.has(BuildingFlag::finished)) return true;

  bool queue_moves = false;
  if (building->as_building.has(BuildingFlag::queue_must_close_up)) {
    queue_moves = true;
    building->as_building.clear(BuildingFlag::queue_must_close_up);
    Object *const first = building_queue_person(building, building->as_building.queue_from);
    if (first) first->as_person.order_aux = 2;
  }
  if (is_new) {
    if (!person->has(Flag3::in_queue) && type_of_building(*building).has(BuildingTypeFlag::has_queue))
      queue_moves = true;
    begin(*person, *building);
  }

  // Some steps go on with the next one in the same turn
  switch (step_of(*person)) {
    case EntryStep::begins: break;
    case EntryStep::walks_to_door: approach(*person, *building, queue_moves); break;
    case EntryStep::joins_queue: join_queue(*person, *building); [[fallthrough]];
    case EntryStep::waits: wait(*person, *building); break;
    case EntryStep::goes_in:
    case EntryStep::is_in_door: return go_in(*person, *building);
    case EntryStep::is_called: walk_off(*person, *building, EntryStep::walks_from_queue); [[fallthrough]];
    case EntryStep::walks_from_queue:
      if (!is_at_door(*person)) break;
      go_on_with(*person, EntryStep::goes_in);
      drop_carried_wood(person, false);
      break;
    case EntryStep::is_turned_away:
      person->clear(Flag4::may_enter_building);
      walk_off(*person, *building, EntryStep::walks_back);
      [[fallthrough]];
    case EntryStep::walks_back:
      if (is_at_door(*person)) go_on_with(*person, EntryStep::begins);
      break;
    case EntryStep::begins_work:
      part.order_aux = 0;
      part.set(Assignment::order_aux_begins);
      go_on_with(*person, EntryStep::works);
      [[fallthrough]];
    case EntryStep::works: return step_workshop_worker(person);
    case EntryStep::begins_training:
      go_on_with(*person, EntryStep::is_in_training);
      stop_person_movement(person);
      break;
    case EntryStep::is_in_training: break;
  }
  return false;
}
// Compared once, see issue 1872
