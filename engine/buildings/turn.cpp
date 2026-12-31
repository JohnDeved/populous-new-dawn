// One turn of a building.
#include "buildings/buildings.h"
#include "buildings/queue.h"
#include "combat/targets.h"
#include "objects/objects.h"
#include "records/state.h"

/** The first step of a building that was not made from a plan. */
static void put_on_ground(Object &building) {
  building.clear(Flag2::waits_for_ground_plan);
  building_model_position(&building);
  register_building_footprint(&building, 1);
  if (building.building_model != BuildingModel::wall) level_building_ground(&building);
}

/** Something that burns has hit it. Whoever has attacked it stays known. */
static void catch_fire(Object &building) {
  const TribeId attacker = building.as_building.attacker;
  building.clear(Flag2::was_hit);
  if (type_of_building(building).has(BuildingTypeFlag::fireproof) || building.building_state == BuildingState::burns)
    return;
  enter_state(building, BuildingState::burns);
  if (attacker != TribeId::nobody) building.as_building.attacker = attacker;
}

/** People who are on their way through the door are forgotten when nobody has followed them for a while. */
static void step_door(Object &building) {
  BuildingPart &part = building.as_building;
  if (!building.has(Flag3::closed)) {
    if (part.entry_timer != 0 && --part.entry_timer == 0) part.entering = 0;
  } else if (part.entering == 0) {
    building.clear(Flag3::closed);
  } else if (building.counter % 8 == 0) {
    part.entering--;
  }
}

static void shake(Object &building) {
  BuildingPart &part = building.as_building;
  if (--part.phase_timer < 1) {
    building.set(RenderFlag::stays_level);
    part.tilt = part.roll = 0;
    part.clear(BuildingFlag::shakes);
    return;
  }
  // Both change every second turn, one turn apart
  part.roll = building.counter & 2 ? 2 : -2;
  part.tilt = (building.counter + 1) & 2 ? 2 : -2;
}

static void check_queue(Object &building) {
  end_queue(building);
  bool all_wait = true;
  for (const Object *person = first_in_queue(building); person; person = behind(*person))
    if (!is_queued_at_building(&building, person)) all_wait = false;
  if (!all_wait) prune_building_queue(&building);
}

static void do_its_job(Object &building) {
  if (game_state.has(GameFlag::land_shaping)) return;
  const BuildingType &type = type_of_building(building);
  if (type.has(BuildingTypeFlag::housing)) call_people_inside(&building);
  else if (type.has(BuildingTypeFlag::school)) step_training_conversion(&building);
  else if (type.has(BuildingTypeFlag::workshop)) step_workshop(&building);
  step_hut_upgrade(&building);
  step_hut_birth(&building);
  if (building.counter % 32 == 0) update_occupancy_smoke(&building);
}

// 00403280
HOOKABLE void step_building(Object *building) {
  // A Vault has its step after all other objects
  if (building->building_model == BuildingModel::vault && has(LevelFlag1::early_visit)) return;
  BuildingPart &part = building->as_building;
  if (building->has(Flag2::waits_for_ground_plan)) put_on_ground(*building);
  if (building->counter % 32 == 0) part.set(BuildingFlag::unknown_4);
  if (part.entry_delay != 0) part.entry_delay--;
  if (!building->has(Flag2::ignores_its_ground)) {
    if (building->has(Flag2::ground_changed)) step_building_terrain(building);
    if (building->has(Flag2::was_hit)) catch_fire(*building);
  }
  step_door(*building);
  step_attack_reservation(building);
  part.clear(BuildingFlag::unknown_1);
  if (part.has(BuildingFlag::shakes)) shake(*building);
  clear_ended_assault(building);
  if (part.has(BuildingFlag::self_destructs)) part.damage += next_random(game_state.random) % 128 + 24;
  process_building_damage(building);
  step_flame_frame(building);
  if (building->has(Flag2::dead)) return;

  if (type_of_building(*building).has(BuildingTypeFlag::has_queue)) check_queue(*building);
  switch (building->building_state) {
    case BuildingState::finished: do_its_job(*building); break;
    case BuildingState::collapses: step_building_collapse(building); break;
    case BuildingState::burns: step_building_burn(building); break;
    case BuildingState::vault_sinks: step_vault_sinking(building); break;
    case BuildingState::follows_link:
      follow_linked_object(building, reinterpret_cast<ObjectId *>(&part.progress));
      break;
    case BuildingState::damaged: break;
  }
}
