// How many people and buildings a tribe may have, and small questions about its people.
#include "movement/movement.h"
#include "people/people.h"
#include "tribes/tribes.h"

constexpr i32 most_people = 200;
constexpr i32 most_buildings = 80;

/** Both numbers have a sign in the original. */
static i32 times(u16 count, u16 value) { return i16(count) * i16(value); }

/** Braves and those they were trained to be, each with what he counts. */
static i32 population(const Tribe &tribe) {
  i32 sum = 0;
  for (i32 model = i32(PersonModel::brave); model <= i32(PersonModel::firewarrior); model++)
    sum += times(tribe.counts.people_by_model[model], person_types[model].population_value);
  return sum;
}

static i32 housing(const Tribe &tribe) {
  i32 sum = tribe.base_housing;
  for (i32 hut = i32(BuildingModel::small_hut); hut <= i32(BuildingModel::large_hut); hut++)
    sum += times(tribe.counts.completed_buildings_by_model[hut], building_types[hut].population);
  return sum;
}

// 0041b240
HOOKABLE u8 birth_allowed(TribeId tribe, i8 ignores_huts) {
  const Tribe &one = tribe_of(tribe);
  if (one.has(TribeFlag2::forced_attack)) return false;
  const i32 most = ignores_huts ? most_people : smaller(housing(one), most_people);
  return population(one) + 1 < most;
}

// 0041b3f0
HOOKABLE i32 birth_work_needed(TribeId tribe, i8 hut_model) {
  constexpr i32 bands = 20, most_people = 200;
  const i32 band = limited((population(tribe_of(tribe)) + 1) * bands / most_people, 0, bands - 1);
  return share_of_256(birth_work_bands[band], i16(building_types[hut_model].birth_work));
}

// 0041b4c0
HOOKABLE u8 tribe_can_build_more(TribeId tribe) {
  return i32(tribe_of(tribe).building_count + tribe_of(tribe).plan_count) < most_buildings;
}

// 00416d70
HOOKABLE u8 objects_allied(const Object *object, const Object *other) {
  if (object->tribe == other->tribe || object->tribe == TribeId::nobody || other->tribe == TribeId::nobody) return 1;
  return game_state.alliances[i32(other->tribe)] & 1 << (u8(object->tribe) & 31);
}

// 0041b180
HOOKABLE void release_selected_of_models(Tribe *tribe, i8 state, i32 model_1, i32 model_2, i32 model_3) {
  for (Object *person = tribe->people; person; person = person->next_in_list) {
    const i32 model = person->model;
    if (person->state != state || (model != model_1 && model != model_2 && model != model_3)) continue;
    cancel_obstacle_steering(person);
    change_state(*person, state_after_interruption(*person));
  }
}

// 0041b230
HOOKABLE void empty_41b230() {}
