// How people come out of a building.
#include "buildings/buildings.h"
#include "movement/movement.h"
#include "people/people.h"
#include "records/state.h"
#include "world/world.h"

constexpr i32 places = 6;

/** Which place of a building somebody has, or `places` when he has none. */
static i32 place_of(const Object &building, const Object &person) {
  i32 place = 0;
  while (place < places && building.as_building.occupants[place] != person.id) place++;
  return place;
}

static i32 first_taken_place(const Object &building) {
  i32 place = 0;
  while (place < places && building.as_building.occupants[place] == ObjectId::none) place++;
  return place;
}

static Object *home_among(Object *buildings, const Object &person) {
  for (Object *building = buildings; building; building = building->next_in_list)
    if (place_of(*building, person) < places) return building;
  return nullptr;
}

/**
 * The building that has him among its people, wherever he is. The original only searches those of his tribe. But who
 * dies hypnotised gets his own tribe back before that, and he can be in a building of the other one.
 */
static Object *home_of(const Object &person) {
  Object *home = home_among(tribe_of(person.tribe).buildings, person);
  if (!has(SessionFlag2::improved)) return home;
  for (Tribe &tribe : game_state.tribes)
    if (!home) home = home_among(tribe.buildings, person);
  return home;
}

/** Note with each one in a school whether he learns there. Only in one of the two cases the original calls live_object. */
static void mark_trainees(const Object &school, bool learn) {
  for (i32 i = 0; i < type_of_building(school).slots; i++) {
    const ObjectId id = school.as_building.occupants[i];
    Object *const person = learn ? live_object(id) : find_living(id);
    if (!person || person->tribe != school.tribe) continue;
    if (learn) person->as_person.set(Assignment::in_training);
    else person->as_person.clear(Assignment::in_training);
  }
}

/** Somebody has left: does the training go on, and what does it cost? */
static void count_trainees_again(Object &school) {
  BuildingPart &part = school.as_building;
  school.clear(Flag3::low);
  part.training_timer = 0;
  const bool goes_on = training_occupant_weight(&school) != 0;
  if (goes_on) {
    part.set(BuildingFlag::trains);
    reprice_training(&school);
  } else {
    part.clear(BuildingFlag::trains);
  }
  mark_trainees(school, goes_on);
}

void forget_strangers(Object &school) {
  bool is_changed = false;
  for (ObjectId &place : school.as_building.occupants) {
    if (place == ObjectId::none) continue;
    const Object *const person = find_living(place);
    if (person && person->kind == Kind::person && person->has(Flag2::indoors)) continue;
    place = ObjectId::none;
    school.as_building.inside--;
    is_changed = true;
  }
  if (is_changed) count_trainees_again(school);
}

/** He looks to the place beside the door, and rests there later. */
static void turn_to_door(Object &person, const Object &building) {
  MapPoint door;
  if (building.kind == Kind::plan) building_plan_outside_point(&building, &door);
  else building_outside_point(&building, &door);
  Position beside = {door.x, door.y, 0};
  move_by_angle(&beside, (building.angle + 512) & 2047, 512);
  PersonPart &part = person.as_person;
  part.anchor = centre_of_cell(beside.point().half_cell());
  part.resting_slot = 0;
  face(person, direction_to(person.position.point(), beside.point()));
  person.set(Flag2::restarts_state);
}

// 00407490
HOOKABLE Object *leave_building_slot(Object *building, Object *person) {
  if (!building) {
    if (person) leave_building(person);
    return nullptr;
  }
  // A Blast or an enemy can throw him out, and he keeps his place. The original only looks where he is now. If he dies
  // at another building, his number stays here, and the school later throws out what has got it: see the README
  if (person && has(SessionFlag2::improved) && place_of(*building, *person) == places) building = home_of(*person);
  if (!building) return nullptr;
  BuildingPart &part = building->as_building;
  if (part.inside <= 0) return nullptr;
  const i32 place = person ? place_of(*building, *person) : first_taken_place(*building);
  if (place == places) return nullptr;

  Object *const leaver = find(part.occupants[place]);
  part.inside--;
  part.occupants[place] = ObjectId::none;
  part.clear(BuildingFlag::unknown_4);
  set_person_occupancy(leaver, Occupancy::outside);
  if (building->building_model == BuildingModel::guard_tower)
    game_state.tower_coverage_dirty |= 1 << (i32(building->tribe) & 31);
  if (type_of_building(*building).has(BuildingTypeFlag::school)) count_trainees_again(*building);
  update_occupancy_smoke(building);
  turn_to_door(*leaver, *building);
  part.entry_delay = 12;
  part.clear(BuildingFlag::has_just_trained);
  if (type_of_building(*building).has(BuildingTypeFlag::housing)) part.last_activity = game_state.turn;
  return leaver;
}

// 00409ed0
HOOKABLE void leave_building(Object *person) {
  Object *building = find(cell_of(*person).building_id());
  // On the cell of a plan the original does nothing, so the building that has him keeps him
  if (!building) building = home_of(*person);
  else if (building->kind != Kind::building) building = has(SessionFlag2::improved) ? home_of(*person) : nullptr;
  if (building) leave_building_slot(building, person);
}
