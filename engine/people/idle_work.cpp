// What people do by themselves when nobody has given them anything to do for long.
#include "orders/orders.h"
#include "people/people.h"
#include "world/world.h"

/** Turns without work after which somebody looks for some, and how many of them still count if there is none. */
constexpr i32 patience = 256, rest_after_search = 128;
/** In cells: how far people go for it, and Braves of a computer tribe to a building site. */
constexpr i32 near = 16, far = 48;

static bool is_computer(const Object &person) { return tribe_of(person.tribe).player_type == PlayerType::computer; }

/**
 * A Brave looks through all objects. In a crowd thousands come to rest in the same turn, and would search in the same
 * turn again and again, which takes longer than all else. So there each has a little more patience than the next one.
 */
static i32 patience_of(const Object &person) {
  return has(SessionFlag2::crowd) ? patience + (u16(person.id) & 63) : patience;
}

static bool looks_for_work(const Object &person) {
  if (game_state.has(GameFlag::land_shaping) || person.person_model == PersonModel::shaman) return false;
  if (!person_state_types[person.state].has(PersonStateFlag::idle)) return false;
  if (person.as_person.vehicle != ObjectId::none || person.as_person.idle_turns < patience_of(person)) return false;
  // A player has his own plans with a Spy
  return person.person_model != PersonModel::spy || is_computer(person);
}

/** Whether a site needs one more, and is no repair that has to wait. */
static bool wants_builder(const Object &plan) {
  const BuildingPlanPart &part = plan.as_plan;
  if (part.worker_count >= building_types[u8(part.building_model)].builders_wanted) return false;
  const Object *const building = find_living(part.building);
  return !building || building->building_state == BuildingState::damaged;
}

static PackedCell corner_of(const Object &object) { return object.position.point().half_cell().corner().packed(); }

static Object *find_site(const Object &person) {
  const i32 reach = is_computer(person) ? far : near;
  for (Object *o = objects_active; o; o = o->next) {
    if (o->kind != Kind::plan || o->tribe != person.tribe || !wants_builder(*o)) continue;
    if (cell_distance_squared(corner_of(person), corner_of(*o)) <= reach * reach) return o;
  }
  return nullptr;
}

static Object *find_hut(const Object &person) {
  for (Object *o = tribe_of(person.tribe).buildings; o; o = o->next_in_list) {
    const BuildingType &type = building_types[o->model];
    if (!type.has(BuildingTypeFlag::housing) || o->as_building.inside >= type.slots) continue;
    if (o->building_model == BuildingModel::guard_tower || o->building_state != BuildingState::finished) continue;
    if (cell_distance_squared(corner_of(person), corner_of(*o)) <= near * near) return o;
  }
  return nullptr;
}

static bool may_enter_hut(const Object &person) {
  return is_computer(person) && (!game_state.has(GameFlag::only_braves_enter_huts) ||
                                 person.person_model == PersonModel::brave || person.person_model == PersonModel::shaman);
}

static bool walks_home(Object &person) {
  if (has(LoadFlag::tutorial) || !person.has(Flag4::newly_converted)) return false;
  person.clear(Flag4::newly_converted);
  MapPoint home;
  if (!find_home_for_convert(&person, &home)) return false;
  person.set(Flag3::may_be_taken_again);
  order_walk_to(&person, &home);
  return true;
}

static bool joins_site(Object &person) {
  if (game_state.has(GameFlag::idle_braves_stay) || person.person_model != PersonModel::brave) return false;
  Object *const site = find_site(person);
  if (!site) return false;
  person.set(Flag3::may_be_taken_again);
  order_build(&person, site);
  return true;
}

static bool enters_hut(Object &person) {
  Object *const hut = may_enter_hut(person) ? find_hut(person) : nullptr;
  if (!hut) return false;
  person.set(Flag3::may_be_taken_again);
  order_enter_building(&person, reinterpret_cast<i32>(hut));
  return true;
}

// 004d9bd0
HOOKABLE void find_idle_work(Object *person) {
  if (!looks_for_work(*person)) return;
  if (!walks_home(*person) && !joins_site(*person) && !enters_hut(*person))
    person->as_person.idle_turns = rest_after_search;
}
