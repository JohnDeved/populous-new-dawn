// Places for guards: on a circle around the middle of their area, or around their Shaman.
#include "ai/ai.h"
#include "buildings/buildings.h"
#include "movement/movement.h"
#include "objects/lists.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "paths/paths.h"
#include "people/people.h"
#include "scenery/scenery.h"

/** The cells around a cell, clockwise from the corner at -x and +y, and then the cell itself. In half cells. */
static constexpr i8 cells_around[9][2] = {{-2, 2}, {0, 2}, {2, 2}, {2, 0}, {2, -2}, {0, -2}, {-2, -2}, {-2, 0}, {0, 0}};

// The circle of a guard order

constexpr int most_places = 100;
constexpr i32 wide_circle = 608, narrow_circle = 152, blocked_circle = 224;
constexpr i32 circle_step = 57;   // per turn, when it shrinks or grows
constexpr i32 circle_turn = 45;   // angle per turn
constexpr u8 turns_of_phase = 6;  // that it stands or turns
constexpr i32 at_place = 12;

/** What a guard does, in `order_aux`. */
enum class GuardAction : u8 { attacks, walks_to_place, stands, looks_around };

struct Place {
  MapPoint point;
  bool is_free;
};

/** All guards of one tribe in one cell. */
struct Circle {
  Object &helper;  // the one whose order came first. It decides for all
  i32 guards;
  Object *last_guard;  // the others follow over PersonPart::link
};

static const Order *current_order(const Object &person) {
  const PersonPart &part = person.as_person;
  const u16 order = part.immediate_order ? part.immediate_order : part.orders[part.order_cursor];
  return order ? &game_state.orders[order] : nullptr;
}

/** Whether a person belongs to this helper and has come to its area. */
static bool is_guard_of(const Object &helper, const Object &person) {
  if (person.kind != Kind::person || person.tribe != helper.tribe) return false;
  if (person.person_state != PersonState::follows_orders) return false;
  const Order *const order = current_order(person);
  if (!order || order->has(OrderBit::cancelled) || !order->is(OrderCommand::guard)) return false;
  const PersonPart &part = person.as_person;
  return game_state.orders[part.orders[part.order_cursor]].object == helper.id &&
         part.order_aux != u8(GuardAction::attacks);
}

/** Look for the guards of one order, in its area and one cell around it. */
static void find_guards(Circle &circle, Object &helper) {
  GuardHelperPart &part = helper.as_guard_helper;
  i32 guards = 0;
  for (i32 y = -part.extent_y - 2; y <= part.extent_y + 2; y += 2) {
    for (i32 x = -part.extent_x - 2; x <= part.extent_x + 2; x += 2) {
      const Cell &cell = cell_at(unpacked(part.cell).moved(x, y));
      for (Object *person = first_in(cell); person; person = next_in_cell(*person)) {
        if (!is_guard_of(helper, *person)) continue;
        guards++;
        person->as_person.link = circle.last_guard ? i16(circle.last_guard->id) : 0;
        circle.last_guard = person;
      }
    }
  }
  part.guards = guards;
  circle.guards += guards;
}

/** Guard orders of one tribe in one cell share their circle. */
static Circle gather_guards(Object &helper) {
  Circle circle{helper, 0, nullptr};
  const Cell &cell = cell_of(helper);
  for (Object *other = first_in(cell); other; other = next_in_cell(*other)) {
    if (!other->is(HelperModel::guard) || other->tribe != helper.tribe) continue;
    GuardHelperPart &part = other->as_guard_helper;
    other->set(Flag3::visited);
    part.previous_guards = part.guards;
    if (!part.enemy_seen) find_guards(circle, *other);  // else they attack
    part.last_turn = game_state.turn;
  }
  for (Object *other = first_in(cell); other; other = next_in_cell(*other)) {
    if (!other->has(Flag3::visited)) continue;
    other->clear(Flag3::visited);
    other->as_guard_helper.cell_guards = circle.guards;
  }
  return circle;
}

static void begin_phase(Object &helper, GuardPhase phase) {
  helper.guard_substate = phase;
  helper.set(Flag2::step_begins);
}

/** Mostly the circle turns after a rest. With enough guards it may also do something else. */
static GuardPhase choose_phase(i32 guards) {
  const u32 chance = next_random(game_state.random) % 32;
  if (chance < 2 && guards > 5) return GuardPhase::looks_around;
  if (chance < 4 && guards > 3) return GuardPhase::shrinks;
  return GuardPhase::turns;
}

static void turn_circle(Object &helper) { helper.angle = (helper.angle + circle_turn) & 2047; }

/** One turn of what the circle does. The answer is whether the guards must move or look around for it. */
static bool step_circle(const Circle &circle) {
  Object &helper = circle.helper;
  GuardHelperPart &part = helper.as_guard_helper;
  const bool begins = helper.has(Flag2::step_begins);
  helper.clear(Flag2::step_begins);
  switch (helper.guard_substate) {
    case GuardPhase::stands:
      if (begins) part.countdown = turns_of_phase;
      if (--part.countdown == 0) begin_phase(helper, choose_phase(circle.guards));
      return false;
    case GuardPhase::turns:
      if (begins) part.countdown = turns_of_phase;
      turn_circle(helper);
      if (--part.countdown == 0) begin_phase(helper, GuardPhase::stands);
      return true;
    case GuardPhase::shrinks:
      part.radius -= circle_step;
      if (part.radius <= narrow_circle) {
        part.radius = narrow_circle;
        begin_phase(helper, GuardPhase::grows);
      }
      turn_circle(helper);
      return true;
    case GuardPhase::grows:
      part.radius += circle_step;
      if (part.radius >= wide_circle) {
        part.radius = wide_circle;
        begin_phase(helper, GuardPhase::turns);
      }
      turn_circle(helper);
      return true;
    case GuardPhase::looks_around:
      // One after the other looks around, every second turn the next one. `countdown` is his place
      if (begins) {
        part.countdown = u8(-1);
        part.wave_timer = 1;
      }
      if (--part.wave_timer == 0) {
        part.wave_timer = 2;
        part.countdown++;
        if (i8(part.countdown) > circle.guards || i8(part.countdown) > most_places)
          begin_phase(helper, GuardPhase::turns);
      }
      return true;
  }
  return true;
}

/** How far the circle reaches along +y, +x, -y and -x. */
struct Reach {
  i32 quarters[4];
  bool is_round;
};

/** It is smaller toward cells where a guard cannot stand. */
static Reach find_reach(const Object &helper) {
  const HalfCell middle = helper.position.point().half_cell();
  bool is_free[9];
  Reach reach{{}, true};
  for (int i = 0; i < 9; i++) {
    const MapPoint corner = corner_of_cell(middle.moved(cells_around[i][0], cells_around[i][1]));
    is_free[i] = guard_cell_valid(&corner);
    if (!is_free[i]) reach.is_round = false;
  }
  for (int i = 0; i < 4; i++) {
    // The three cells on this side
    const bool is_side_free = is_free[i * 2] && is_free[i * 2 + 1] && is_free[(i * 2 + 2) % 8];
    reach.quarters[i] = is_side_free ? helper.as_guard_helper.radius : blocked_circle;
  }
  return reach;
}

/** Keep an offset from going further than `most` toward one side. */
static void keep_within(i32 &x, i32 &y, i32 side, i32 most) {
  switch (side) {
    case 0: y = smaller(y, most); break;
    case 1: x = smaller(x, most); break;
    case 2: y = larger(y, -most); break;
    case 3: x = larger(x, -most); break;
  }
}

/** The point of the circle at an angle. */
static MapPoint point_on_circle(const Object &helper, const Reach &reach, u32 angle) {
  const MapPoint middle = helper.position.point();
  if (reach.is_round) return moved_toward(middle, angle, helper.as_guard_helper.radius);
  const i32 side = angle / 512, next_side = (side + 1) % 4;
  const i32 from = reach.quarters[side], to = reach.quarters[next_side];
  if (from == to) return moved_toward(middle, angle, from);
  const i32 radius = from + (to - from) * i32(angle % 512) / 512;
  i32 x = sine(angle) * radius >> 16, y = cosine(angle) * radius >> 16;
  if (from < to) keep_within(x, y, side, from);
  else keep_within(x, y, next_side, to);
  return middle.moved(x, y);
}

static void lay_out_places(const Object &helper, i32 number, Place *places) {
  const Reach reach = find_reach(helper);
  const i32 step = 2048 / number;
  for (i32 i = 0; i < number; i++) places[i] = {point_on_circle(helper, reach, (helper.angle + i * step) & 2047), true};
}

/** The nearest free place. When there are more people than places, somebody has to share. */
static u8 choose_place(const Object &guard, Place *places, i32 number) {
  i32 best = -1, best_distance = 0xfffffff;
  for (i32 i = 0; i < number; i++) {
    if (!places[i].is_free) continue;
    const Position place = {places[i].point.x, places[i].point.y, 0};
    const i32 distance = calc_squared_distance_toroidal(&guard.position, &place);
    if (distance >= best_distance) continue;
    best = i;
    best_distance = distance;
  }
  if (best < 0) best = next_random(game_state.random) % number;
  places[best].is_free = false;
  return best;
}

/** The original does not think of the edge of the map here. */
static bool is_near(const Object &guard, MapPoint point) {
  return absolute(i16(point.x) - i16(guard.position.x)) < at_place &&
         absolute(i16(point.y) - i16(guard.position.y)) < at_place;
}

static void begin_action(Object &guard, GuardAction action) {
  guard.as_person.order_aux = u8(action);
  guard.as_person.set(Assignment::order_aux_begins);
}

static void send_guard(Object &guard, const Object &helper, bool looks_around, MapPoint place) {
  guard.set(Flag2::stops_at_point);
  if (!is_near(guard, place)) set_direct_person_destination(&guard, &place);
  if (!is_near(guard, guard.goal)) return begin_action(guard, GuardAction::walks_to_place);
  const bool is_his_turn = i8(helper.as_guard_helper.countdown) == guard.as_person.guard_place;
  if (looks_around && is_his_turn && !guard.as_person.has(Assignment::shows_jump))
    begin_action(guard, GuardAction::looks_around);
}

/**
 * Guards keep their place as long as their number stays the same. So one who comes for one who leaves may still
 * have a place of an older circle: then `places` has what the last circle of this turn has left there, or nothing.
 */
static void place_guards(Object &helper, Place *places) {
  const i16 previous = helper.as_guard_helper.cell_guards;
  const Circle circle = gather_guards(helper);
  if (circle.guards == 0) return;
  const bool looks_around = helper.guard_substate == GuardPhase::looks_around;
  const bool moves = step_circle(circle);
  const bool has_changed = circle.guards != previous;
  if (!moves && !has_changed) return;

  const i32 number = smaller(circle.guards, most_places);
  lay_out_places(helper, number, places);
  for (Object *guard = circle.last_guard; guard; guard = find(ObjectId(guard->as_person.link))) {
    u8 &place = guard->as_person.guard_place;
    if (has_changed) place = choose_place(*guard, places, number);
    send_guard(*guard, helper, looks_around, place < most_places ? places[place].point : MapPoint{0, 0});
  }
}

// 004ef7f0
GAME_FUNCTION void step_guard_orders() {
  Place places[most_places] = {};
  i32 orders_left = i16(game_state.order_count);
  for (const Order *order = game_state.orders + 1; orders_left != 0; order++) {
    if (order->references == 0) continue;
    orders_left--;
    if (!order->is(OrderCommand::guard) || order->object == ObjectId::none) continue;
    Object &helper = *find(order->object);
    if (helper.as_guard_helper.last_turn != game_state.turn) place_guards(helper, places);
  }
}

// Around the Shaman

constexpr i16 shaman_circle = 200;
constexpr i32 shaman_circle_turn = 56;  // angle per turn
constexpr i32 no_speed = 0xffffff;
constexpr i32 slowest_shaman = 16;

static bool guards_shaman(const Object &person) { return has_active_order(&person, u32(OrderCommand::guard_shaman)); }

/** Give all her guards a new number, and count them. */
static void number_guards(Tribe &tribe) {
  tribe.shaman_guards_changed = 0;
  i16 number = 0;
  for (Object *person = tribe.people; person; person = person->next_in_list)
    if (guards_shaman(*person)) person->as_person.guard_place = number++;
  tribe.shaman_guard_count = number;
}

/** What draw_walk_speed does. The original does not call it here. */
static void draw_speed(Object &person) {
  const i32 lowest = movement_of(person).speed;
  const u32 range = lowest >> 2;
  person.speed = lowest + next_random(game_state.random) % (range ? range : 1);
  if (person.has(Flag3::bloodlust)) person.speed *= 2;
}

/** The middle of the circle: she, the door of the building where she is, or the place before her Stone Head. */
static MapPoint middle_of_guards(const Object &shaman, const Object *building) {
  if (building) {
    MapPoint door;
    building_outside_point(building, &door);
    return centre_of_cell(door.half_cell());
  }
  Position middle = shaman.position;
  if (is_worshipping(&shaman)) worship_approach_point(find(current_order(shaman)->object), &middle);
  return middle.point();
}

/** End the attack on the building where she was. */
static void call_guards_back(const Tribe &tribe) {
  for (Object *person = tribe.people; person; person = person->next_in_list) {
    const PersonPart &part = person->as_person;
    const u16 waiting = part.orders[part.order_cursor];
    if (!part.immediate_order || !waiting || !game_state.orders[waiting].is(OrderCommand::guard_shaman)) continue;
    remove_current_order(person);
    person->set(Flag2::restarts_state);
    person->clear(Flag3::may_be_taken_again);
  }
}

/** Whether there is no room for the circle where she stands. It is looked up once after each walk. */
static void note_room(Object &shaman, MapPoint middle) {
  PersonPart &part = shaman.as_person;
  if (shaman.speed != 0) return part.clear(ShamanFlag::is_hemmed_in);
  if (!part.has(ShamanFlag::has_moved)) return;
  part.clear(ShamanFlag::has_moved);
  part.clear(ShamanFlag::is_hemmed_in);
  for (int i = 0; i < 8; i++) {
    Position place = {middle.x, middle.y, 0};
    move_by_angle(&place, i * 256, shaman_circle);
    const MapPoint point = place.point();
    if (!standing_collision(&point, false)) continue;
    part.set(ShamanFlag::is_hemmed_in);
    return;
  }
}

/** Where her guards go: to a place on the circle, or against the building of an enemy where she is. */
struct GuardPlan {
  TribeId tribe;
  MapPoint middle;
  i32 angle = 0, step = 0;
  bool attacks_building = false;
  i16 attack_order = 0;  // all share one, 0 until the first one needs it
};

static void place_shaman_guard(Object &guard, GuardPlan &plan, const Object &shaman) {
  if (!plan.attacks_building || type_of_person(guard).has(PersonTypeFlag::joins_shaman_in_enemy_building)) {
    Position place = {plan.middle.x, plan.middle.y, 0};
    move_by_angle(&place, (guard.as_person.guard_place * plan.step + plan.angle) & 2047, shaman_circle);
    const MapPoint point = place.point();
    set_direct_person_destination(&guard, &point);
    guard.set(Flag2::turns_at_once);
    return;
  }
  if (plan.attack_order == 0) {
    plan.attack_order = allocate_person_order();
    if (plan.attack_order == 0) return;
    u32 target = u32(shaman.position.point().half_cell().corner().packed());
    fill_order(plan.attack_order, OrderCommand::attack_area_by_itself, &target, u8(OrderBit::may_attack_buildings));
  }
  guard.set(Flag2::restarts_state);
  attach_person_order(&guard, plan.attack_order, -1);
}

/** The answer is the speed of the slowest guard who is with her. */
static i32 place_shaman_guards(GuardPlan &plan, HalfCell middle, const Object &shaman) {
  i32 slowest = no_speed;
  for (const auto &offset : cells_around) {
    const Cell &cell = cell_at(middle.moved(offset[0], offset[1]));
    for (Object *guard = first_in(cell); guard; guard = next_in_cell(*guard)) {
      if (guard->kind != Kind::person || guard->tribe != plan.tribe || !guards_shaman(*guard)) continue;
      slowest = smaller(slowest, guard->speed);
      place_shaman_guard(*guard, plan, shaman);
    }
  }
  return slowest;
}

/** She does not walk away from her guards. */
static void wait_for_guards(Object &shaman, i32 slowest) {
  if (shaman.speed == 0 || slowest < 1 || slowest >= no_speed) return;
  shaman.speed = larger(slowest - slowest / 8, slowest_shaman);
}

static void guard_shaman(TribeId tribe_id, Object &shaman) {
  Tribe &tribe = tribe_of(tribe_id);
  PersonPart &part = shaman.as_person;
  if (shaman.speed != 0) part.set(ShamanFlag::has_moved);
  const bool was_in_enemy_building = part.has(ShamanFlag::in_enemy_building);
  part.clear(ShamanFlag::in_enemy_building);
  if (tribe.shaman_guard_count == 0) return;
  if (tribe.shaman_guards_changed) {
    number_guards(tribe);
    if (tribe.shaman_guard_count == 0) {
      if (shaman.speed != 0) draw_speed(shaman);
      return;
    }
  }

  const Object *const building = building_at_person(&shaman, 0);
  GuardPlan plan{.tribe = tribe_id, .middle = middle_of_guards(shaman, building)};
  if (building && building->tribe != tribe_id) {
    plan.attacks_building = true;
    part.set(ShamanFlag::in_enemy_building);
  }
  if (was_in_enemy_building && !plan.attacks_building) call_guards_back(tribe);
  const HalfCell cell = plan.middle.half_cell();
  note_room(shaman, plan.middle);
  if (part.has(ShamanFlag::is_hemmed_in)) plan.middle = centre_of_cell(cell);
  if (shaman.speed == 0 || building) tribe.shaman_guard_angle = (tribe.shaman_guard_angle + shaman_circle_turn) & 2047;
  plan.angle = tribe.shaman_guard_angle;
  // When call_guards_back took the order of the last one, the original divides by 0 here, and stops
  if (tribe.shaman_guard_count) plan.step = 2048 / i16(tribe.shaman_guard_count);
  wait_for_guards(shaman, place_shaman_guards(plan, cell, shaman));
}

// 004f0460
GAME_FUNCTION void step_shaman_guards() {
  for (int i = 0; i < max_tribes; i++) {
    const Tribe &tribe = game_state.tribes[i];
    if (tribe.active && tribe.shaman) guard_shaman(TribeId(i), *tribe.shaman);
  }
}
