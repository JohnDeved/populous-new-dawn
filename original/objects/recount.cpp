#include "../people/people.h"
#include "../records/state.h"
#include "../world/world.h"

extern "C" {
  extern Object *wild_people;
  extern Object *creatures_by_model[8];
  extern Object *fights;
  extern Object *melee_encounters;
  extern Object *late_step_objects;  // take their step after all others
  extern Object *balloons;
  extern Object *boats;
  extern Object *triggers;
  extern Object *stone_heads;
  extern Object *swamps;
  extern Object *prison;

  extern u32 wild_people_count;
  extern u32 boat_count;
  extern u32 balloon_count;
  extern u32 waiting_souls, all_people;  // nothing reads them

  extern const u32 mana_turn_mask;
  extern const i32 human_mana_adjust, computer_mana_adjust;

  void show_hint(u32 flag, i32 text);
  void person_mana(const Object *person, i32 *mana);
  void add_mana(Tribe *tribe, i32 amount);
}

constexpr u32 crowded_hint = 0x1000000;
constexpr i32 crowded_text = 0x24f;
constexpr u32 crowded = 200;
constexpr i32 near_camera = 12 * cell_size;

/** What holds for the whole count. */
struct Recount {
  bool pays_mana;
  bool nearby_mode;  // of the local player
  Position camera;
  i32 mana[max_tribes];

  bool sees(const Object &object) const {
    return nearby_mode &&
           calc_squared_distance_toroidal(&object.position, &camera) < near_camera * near_camera;
  }
};

static void clear_lists() {
  for (Object *&creatures : creatures_by_model) creatures = nullptr;
  wild_people = fights = melee_encounters = late_step_objects = nullptr;
  balloons = boats = triggers = stone_heads = swamps = prison = nullptr;
  wild_people_count = waiting_souls = boat_count = balloon_count = 0;
}

static void clear_counts(Tribe &tribe) {
  tribe.people = tribe.buildings = tribe.plans = tribe.shaman = nullptr;
  tribe.formations = tribe.formations_2 = tribe.beacons = tribe.tower_beacons = nullptr;
  tribe.people_count = tribe.building_count = tribe.plan_count = tribe.ghost_count = 0;
  tribe.commanded_count = tribe.selected_count = tribe.converted_count = tribe.wild_people_being_converted = 0;
  tribe.clear(TribeFlag::has_trainees);
  tribe.clear(TribeFlag2::has_boats);
  tribe.clear(TribeFlag2::has_balloons);
  tribe.counts = {};
}

/** The followers tab of the panel shows what the player's people do. */
static void count_follower(const Object &person, Tribe &tribe, const Recount &recount) {
  const i32 task = classify_follower_task(&person);
  const bool is_selected = person.person.has(SelectionFlag::selected);
  auto &by_task = tribe.counts.people_by_model_and_task[person.model];
  by_task[task]++;
  if (is_selected) by_task[selected_task]++;
  if (!recount.sees(person)) return;
  auto &near_by_task = tribe.counts.near_camera_by_model_and_task[person.model];
  near_by_task[task]++;
  tribe.counts.people_near_camera_by_model[person.model]++;
  if (is_selected) near_by_task[selected_task]++;
}

static void count_wild_person(Object &person) {
  add_to(wild_people, person);
  wild_people_count++;
  if (person.person_state == PersonState::meeting_someone)
    game_state.tribes[u8(person.person.reservation_next)].wild_people_being_converted++;
}

static void count_person(Object &person, Recount &recount) {
  if (person.person_model == PersonModel::wild) return count_wild_person(person);
  Tribe &tribe = tribe_of(person.tribe);
  if (person.person_model == PersonModel::angel) {
    tribe.counts.people_by_model[person.model]++;
    return;
  }
  add_to(tribe.people, person);
  if (person.person_state == PersonState::taken_by_computer) tribe.commanded_count++;
  tribe.counts.people_by_state[person.state]++;
  if (person.person.is_in_training()) tribe.set(TribeFlag::has_trainees);
  if (person.person.has(SelectionFlag::selected)) tribe.selected_count++;
  if (person.has(Flag4::ghost)) {
    tribe.ghost_count++;
    return;
  }
  if (++tribe.people_count >= crowded) show_hint(crowded_hint, crowded_text);
  tribe.counts.people_by_model[person.model]++;
  if (recount.pays_mana) {
    i32 mana;
    person_mana(&person, &mana);
    recount.mana[i32(person.tribe)] += mana;
  }
  if (person.person_model == PersonModel::shaman) tribe.shaman = &person;
  if (person.tribe == player_tribe) count_follower(person, tribe, recount);
}

static void count_building(Object &building) {
  if (building.building_model == BuildingModel::vault) return add_to(late_step_objects, building);
  if (building.building_model == BuildingModel::prison) {
    prison = &building;
    return;
  }
  Tribe &tribe = tribe_of(building.tribe);
  add_to(tribe.buildings, building);
  if (building.building_state == BuildingState::finished) tribe.counts.completed_buildings_by_model[building.model]++;
  tribe.counts.buildings_by_model[building.model]++;
  tribe.building_count++;
}

/** The vehicles tab of the panel: one more for all, and for each model of person aboard. */
static void count_passengers(const Object &vehicle, Tribe &tribe, const Recount &recount) {
  const UnitTypeVehicle &type = type_of_vehicle(vehicle);
  const bool is_near = recount.sees(vehicle);
  u32 models_aboard = 1;  // bit 0 stands for the vehicle itself
  for (i32 seat = 0; seat < type.seats; seat++)
    if (const Object *passenger = find_living(vehicle.vehicle.seats[seat])) models_aboard |= 1 << (passenger->model & 31);

  TribeCounts &counts = tribe.counts;
  ByPassenger &all = type.flies() ? counts.balloons_by_passenger : counts.boats_by_passenger;
  ByPassenger &near = type.flies() ? counts.balloons_near_camera : counts.boats_near_camera;
  for (int model = 0; model < person_models; model++) {
    if (!(models_aboard >> model & 1)) continue;
    all[model]++;
    if (is_near) near[model]++;
  }
}

static void count_vehicle(Object &vehicle, const Recount &recount) {
  const u8 owner = u8(vehicle.vehicle.crew_tribe);
  // Until somebody boards a neutral vehicle its owner is 255. The original then counts it in a tribe that
  // does not exist, which is memory of the level scripts. No mission starts with one, but the count must be the same
  Tribe &tribe = game_state.tribes[owner];
  tribe.counts.vehicles_by_model[vehicle.model]++;
  if (vehicle.vehicle_model == VehicleModel::boat || vehicle.vehicle_model == VehicleModel::second_boat) {
    boat_count++;
    add_to(boats, vehicle);
    tribe.set(TribeFlag2::has_boats);
  } else {
    balloon_count++;
    add_to(balloons, vehicle);
    tribe.set(TribeFlag2::has_balloons);
  }
  if (vehicle.vehicle.passenger_count && owner == i32(player_tribe)) count_passengers(vehicle, tribe, recount);
}

static void count_plan(Object &plan) {
  if (plan.plan.building != ObjectId::none) return;
  Tribe &tribe = tribe_of(plan.tribe);
  add_to(tribe.plans, plan);
  tribe.plan_count++;
}

static void count_helper(Object &helper) {
  Tribe &tribe = tribe_of(helper.tribe);
  switch (helper.helper_model) {
    case HelperModel::formation: return add_to(tribe.formations, helper);
    case HelperModel::formation_2: return add_to(tribe.formations_2, helper);
    case HelperModel::beacon: return add_to(tribe.beacons, helper);
    case HelperModel::tower_beacon: return add_to(tribe.tower_beacons, helper);
    case HelperModel::fight: return add_to(fights, helper);
    case HelperModel::melee_encounter: return add_to(melee_encounters, helper);
    case HelperModel::guard: return add_to(late_step_objects, helper);
    case HelperModel::unused_soul:
      if (helper.substate == 8 && helper.person.max_life) waiting_souls++;
      return;
    case HelperModel::body:
      if (helper.substate < 4) tribe.converted_count++;
      if (helper.substate == 4) waiting_souls++;
      return;
    default: return;
  }
}

static void count_object(Object &object, Recount &recount) {
  switch (object.kind) {
    case Kind::person: return count_person(object, recount);
    case Kind::building: return count_building(object);
    case Kind::creature: return add_to(creatures_by_model[object.model], object);
    case Kind::vehicle: return count_vehicle(object, recount);
    case Kind::scenery:
      if (object.scenery_model == SceneryModel::stone_head) add_to(stone_heads, object);
      return;
    case Kind::general:
      if (object.general_model == GeneralModel::trigger) add_to(triggers, object);
      return;
    case Kind::effect:
      if (object.effect_model == EffectModel::swamp) add_to(swamps, object);
      if (object.effect_model == EffectModel::late) add_to(late_step_objects, object);
      return;
    case Kind::shot:
      if (object.shot_model == ShotModel::firewarrior) add_to(late_step_objects, object);
      return;
    case Kind::plan: return count_plan(object);
    case Kind::helper: return count_helper(object);
    default: return;
  }
}

static void count_wild_people_by_area() {
  for (auto &row : game_state.wild_people_by_area)
    for (u8 &area : row) area = 0;
  for (const Object *person = wild_people; person; person = person->next_in_list)
    game_state.wild_people_by_area[person->position.y >> 13][person->position.x >> 13]++;
}

static void pay_mana(Tribe &tribe, i32 from_people) {
  const i32 share = tribe.player_type == PlayerType::human ? human_mana_adjust : computer_mana_adjust;
  const i32 mana = percent_256(from_people, share);
  add_mana(&tribe, mana);
  tribe.mana_rate_previous = mana;
  tribe.mana_rate_estimated = 0;
}

// 004ecac0
/** Build all lists and counts anew, and give mana every fourth turn. Everything before this in a turn sees the last count. */
GAME_FUNCTION void recount_tribes() {
  const Tribe &player = tribe_of(player_tribe);
  Recount recount{
      .pays_mana = !game_state.has(GameFlag::land_shaping) && !(game_state.turn & mana_turn_mask),
      .nearby_mode = player.has(TribeFlag::only_nearby),
      .camera = {player.camera.x, player.camera.y, 0},
      .mana = {},
  };
  clear_lists();
  for (Tribe &tribe : game_state.tribes) clear_counts(tribe);

  for (Object *object = objects_active; object; object = object->next) {
    object->clear(RenderFlag::queued);
    if (object->has(Flag4::counted)) count_object(*object, recount);
  }
  for (Object *object = secondary_objects_active; object; object = object->next) {
    object->clear(RenderFlag::queued);
    // The panel shows guard posts as if they were buildings
    if (object->is(HelperModel::guard_post) && object->guard_post.age != 0)
      tribe_of(player_tribe).counts.completed_buildings_by_model[i32(BuildingModel::guard_post)]++;
  }
  if (game_state.turn % 8 == 0) count_wild_people_by_area();

  all_people = wild_people_count;
  for (int i = 0; i < max_tribes; i++) {
    Tribe &tribe = game_state.tribes[i];
    if (recount.pays_mana) pay_mana(tribe, recount.mana[i]);
    all_people += tribe.people_count;
  }
}
