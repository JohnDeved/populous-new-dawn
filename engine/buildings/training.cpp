// How a school makes Warriors, Firewarriors, Preachers and Spies out of others.
#include "buildings/buildings.h"
#include "buildings/queue.h"
#include "movement/movement.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "people/people.h"
#include "records/state.h"
#include "tribes/tribes.h"

/** As many as the original has room for. Nobody checks it: more would write past the end, there too. */
constexpr int most_new_people = 16;

/** The Shaman can go in too, but nothing comes of it. */
static bool has_nothing_to_learn(const Object &person, PersonModel product) {
  return person.person_model == product || person.person_model == PersonModel::shaman;
}

/** Whether somebody waits who is not of this kind yet. Here the Shaman counts too. */
static bool others_wait(const Object &school, PersonModel product) {
  for (const Object *person = first_in_queue(school); person; person = behind(*person))
    if (person->person_model != product) return true;
  return false;
}

/** Who has nothing to learn leaves when somebody waits who has, and lets him pass in the queue. */
static void make_room(Object &school, PersonModel product) {
  BuildingPart &part = school.as_building;
  if (school.counter % 16 != 0 || part.inside == 0) return;
  Object *const first = find_living(part.occupants[0]);
  if (!first || !has_nothing_to_learn(*first, product) || part.queue_head == ObjectId::none) return;
  const Object *const waiting = first_in_queue(school);
  // The original can ask the same person twice to leave
  if (waiting && !has_nothing_to_learn(*waiting, product)) leave_building_slot(&school, first);
  if (!others_wait(school, product)) return;
  for (Object *person = first_in_queue(school); person && person->person_model == product; person = behind(*person)) {
    person->substate = u8(EntryStep::begins);
    person->set(Flag2::step_begins);
  }
  part.set(BuildingFlag::queue_must_close_up);
  leave_building_slot(&school, first);
}

/** What all trainees are worth together, or 0 when that is not enough for one new person. */
static i32 value_of_trainees(const Object &school, PersonModel product) {
  const BuildingPart &part = school.as_building;
  if (part.inside == 0) return 0;
  i32 value = 0;
  for (i32 i = 0; i < type_of_building(school).slots; i++) {
    const Object *const person = find_living(part.occupants[i]);
    if (person && person->person_model != product) value += i16(type_of_person(*person).population_value);
  }
  return value < i16(person_types[u8(product)].population_value) ? 0 : value;
}

static i32 count_ghosts(const Object &school) {
  const BuildingPart &part = school.as_building;
  if (part.inside == 0) return 0;
  i32 ghosts = 0;
  for (i32 i = 0; i < type_of_building(school).slots; i++) {
    const Object *const person = find_living(part.occupants[i]);
    if (person && person->has(Flag4::ghost)) ghosts++;
  }
  return ghosts;
}

static void find_cost(Object &school, PersonModel product) {
  const i32 value = i16(person_types[u8(product)].population_value);
  i32 cost = 0;
  training_cost(&school, &cost, u8(product), value_of_trainees(school, product) / value);
  school.as_building.training_cost = smaller(cost, 0xffff);
}

/** An order to walk to the place beside the door, for all who have no other. 0 when none is free. */
static u16 order_to_leave(const Object &school) {
  const u16 order = allocate_person_order();
  if (order == 0) return 0;
  MapPoint door;
  building_outside_point(&school, &door);
  Position beside = {door.x, door.y, 0};
  move_by_angle(&beside, (school.angle + 512) & 2047, 512);
  u32 target = beside.x | beside.y << 16;
  fill_order(order, OrderCommand::walk, &target, u8(OrderBit::by_program));
  return order;
}

/** What a school puts out: people of its kind, and a Brave for each value that is left over. */
struct Graduates {
  Object *people[most_new_people];
  i32 trained, wanted;
  i32 made = 0;
};

static void make_people(Graduates &graduates, const Object &school, PersonModel product, bool are_ghosts) {
  const MapPoint inside = place_inside(school);
  const Position start = {inside.x, inside.y, 0};
  while (graduates.made < graduates.wanted) {
    const PersonModel model = graduates.made < graduates.trained ? product : PersonModel::brave;
    give_creation_args(i16(start.x), i16(start.y), i16(school.angle));
    Object *const person = create_object(Kind::person, u8(model), u8(school.tribe), &start);
    if (!person) return;
    graduates.people[graduates.made++] = person;
    if (!are_ghosts) continue;
    person->set(Flag4::ghost);
    if (person->tribe == player_tribe) person->set(RenderFlag::see_through);
  }
}

/** Give somebody the orders that waited behind the one to come here. */
static void copy_waiting_orders(Object &to, const Object &from) {
  const PersonPart &part = from.as_person;
  i32 cursor = part.order_cursor;
  for (i32 place = 0; place < 7; place++) {
    cursor = cursor < 7 ? cursor + 1 : 0;
    if (part.orders[cursor] != 0) attach_person_order(&to, part.orders[cursor], place);
  }
}

static void give_orders(const Graduates &graduates, const Object &school, u16 leave_order) {
  const BuildingPart &part = school.as_building;
  const BuildingType &type = type_of_building(school);
  i32 slot = 0;
  for (i32 i = 0; i < graduates.made; i++) {
    Object &person = *graduates.people[i];
    // This stays at the first trainee, so all get his orders. If they go on at the first place of the ring, they are
    // lost: has_following_person_order does not see them
    while (slot < type.slots && part.occupants[slot] == ObjectId::none) slot++;
    const Object *const trainee = slot < type.slots ? find_living(part.occupants[slot]) : nullptr;
    if (trainee && has_following_person_order(trainee)) copy_waiting_orders(person, *trainee);
    else if (leave_order != 0) attach_person_order(&person, leave_order, 0);
    person.set(Flag2::restarts_state);
  }
}

static void remove_trainees(Object &school, PersonModel product) {
  for (i32 i = 0; i < type_of_building(school).slots; i++) {
    Object *const person = find_living(school.as_building.occupants[i]);
    if (!person || person->person_model == product) continue;
    leave_building_slot(&school, person);
    clear_person_orders(person);
    delete_object(person);
  }
}

/** A number of somebody who is not inside: he died when the game did not repair this yet, see leave_building_slot. */
static void forget_strangers(BuildingPart &school) {
  for (ObjectId &place : school.occupants) {
    if (place == ObjectId::none) continue;
    const Object *const person = find_living(place);
    if (person && person->kind == Kind::person && person->has(Flag2::indoors)) continue;
    place = ObjectId::none;
    school.inside--;
  }
}

// 00405b80
// The original also asks whether this is a plan, but only finished buildings come here
HOOKABLE void step_training_conversion(Object *school) {
  BuildingPart &part = school->as_building;
  const auto product = PersonModel(type_of_building(*school).product);
  if (has(SessionFlag2::improved)) forget_strangers(part);
  if (!part.has(BuildingFlag::trains)) return make_room(*school, product);

  open_activity_panel(school);
  const bool cost_is_new = part.training_cost == 0 || school->counter % 16 == 0;
  if (cost_is_new) find_cost(*school, product);
  if (part.stored_mana < part.training_cost) return;
  part.stored_mana = part.training_cost;
  const i32 value = value_of_trainees(*school, product);
  if (value == 0) return;

  const u16 leave_order = order_to_leave(*school);
  const i32 ghosts = count_ghosts(*school);
  const i32 value_of_one = i16(person_types[u8(product)].population_value);
  Graduates graduates;
  graduates.trained = value / value_of_one;
  graduates.wanted = graduates.trained + value % value_of_one;
  if (!cost_is_new) find_cost(*school, product);
  if (ghosts == 0 && part.stored_mana < part.training_cost) return;  // it has become dearer
  make_people(graduates, *school, product, ghosts != 0);
  if (graduates.made < graduates.wanted) {
    for (i32 i = 0; i < graduates.made; i++) delete_object(graduates.people[i]);
    return;
  }

  // Ghosts cost nothing. A computer tribe gets its mana back
  if (ghosts == 0) {
    Tribe &tribe = tribe_of(school->tribe);
    if (tribe.player_type == PlayerType::computer) add_mana(&tribe, part.stored_mana);
    part.stored_mana = 0;
  }
  give_orders(graduates, *school, leave_order);
  remove_trainees(*school, product);
  part.training_cost = 0;
  part.set(BuildingFlag::has_just_trained);
  part.last_activity = game_state.turn;
}
