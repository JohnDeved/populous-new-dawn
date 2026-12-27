// The last stand: a script lets a whole tribe go for the player. Until it is over nothing else moves the tribe.
#include "buildings/buildings.h"
#include "objects/objects.h"
#include "orders/orders.h"
#include "people/people.h"
#include "tribes/tribes.h"
#include "vehicles/vehicles.h"

/** The player's Shaman, else a building, a person, or where the tribe itself began. */
static bool give_target(i16 order, Tribe &tribe) {
  const Tribe &player = tribe_of(player_tribe);
  if (player.shaman) {
    tribe.set(TribeFlag2::attacks_shaman);
    // `b` is left out. In the original it is whatever was there before, see original/README.md
    u32 target = u16(player.shaman->id);
    fill_order(order, OrderCommand::attack_object, &target, u8(OrderBit::leaves_vehicle));
    return true;
  }
  tribe.clear(TribeFlag2::attacks_shaman);
  MapPoint place;
  if (player.buildings) building_outside_point(player.buildings, &place);
  else if (player.people) place = player.people->position.point();
  else if (!player.has(TribeFlag::no_reincarnation)) place = tribe.start.point();
  else return false;
  u32 target = place.x | place.y << 16;
  fill_order(order, OrderCommand::walk, &target, u8(OrderBit::leaves_vehicle));
  return true;
}

// 0041cc20
GAME_FUNCTION void order_forced_attack(Tribe *tribe) {
  i16 order = 0;  // all share one
  for (Object *person = tribe->people; person; person = person->next_in_list) {
    const PersonStateType &state = person_state_types[person->state];
    if (person->as_person.life <= 0 || state.has(PersonStateFlag::not_in_last_stand)) continue;
    if (order == 0) {
      order = allocate_person_order();
      if (order != 0 && !give_target(order, *tribe)) return;
    }
    person->set(Flag2::restarts_state);
    clear_person_orders(person);
    attach_person_order(person, order, 0);  // when no order was free this is number 0, which does nothing
  }
}

// 0041ca10
GAME_FUNCTION void start_last_stand(Tribe *tribe) {
  Object *next;
  for (Object *person = tribe->people; person; person = next) {
    next = person->next_in_list;
    PersonPart &part = person->as_person;
    if (person->person_model != PersonModel::shaman && part.vehicle != ObjectId::none) leave_vehicle(person, true);
    if (person->person_model == PersonModel::angel) part.life = next_random(game_state.random) % 64 + 32;
    if (person->has(Flag4::hypnotised)) part.hypnotise_time = next_random(game_state.random) % 64 + 8;
    if (person->has(Flag4::ghost)) delete_object(person);
    if (person->person_model == PersonModel::spy) drop_spy_disguise(person);
  }
  // Without her body the Shaman does not come back
  for (Object *object = objects_active; object; object = next) {
    next = object->next;
    if (i8(object->tribe) == tribe->index && is_shamans_body(*object)) delete_object(object);
  }
  order_forced_attack(tribe);
}

/** She came back or died since the last order. */
static bool has_wrong_target(const Tribe &tribe) {
  return tribe.has(TribeFlag2::attacks_shaman) != (tribe_of(player_tribe).shaman != nullptr);
}

// 0041cb40
GAME_FUNCTION void step_forced_attacks() {
  for (Tribe &tribe : game_state.tribes) {
    if (!tribe.active || tribe.defeat_timer != 0 || !tribe.has(TribeFlag2::forced_attack)) continue;
    bool attacks = game_state.turn % 16 == 0 && has_wrong_target(tribe);
    if (game_state.turn % 32 == 0 && tribe.has(TribeFlag2::repeats_attack)) {
      attacks = true;
      tribe.clear(TribeFlag2::repeats_attack);
    }
    if (attacks) order_forced_attack(&tribe);
  }
}
