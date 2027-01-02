// Whether people drown, die or burn, and how they heal.
#include "buildings/buildings.h"
#include "people/people.h"

/** Nothing keeps him in the state that he is in. */
static void force_state(Object &person, PersonState state) {
  person.clear(Flag2::state_is_locked);
  change_state(person, state);
}

static void heal(Object &person) {
  PersonPart &part = person.as_person;
  if (part.life < part.max_life) part.life += type_of_person(person).healing;
  else part.damage_attacker = TribeId::nobody;
  if (part.life > part.max_life >> 2) person.clear(Flag3::low);
  else person.set(Flag3::low);
}

// 004d43a0
HOOKABLE void update_person_health(Object *person) {
  if (person_is_drowning(person)) {
    // The ground can sink below a building. The original lets him drown while he is still inside, where he is in the
    // list of no cell. His first step then takes him out of a list all the same, and that breaks it: see the README
    if (person->has(Flag2::indoors) && has(SessionFlag2::improved)) leave_building(person);
    force_state(*person, PersonState::drowns);
  }
  if (person->has(Flag2::airborne)) return;
  PersonPart &part = person->as_person;
  if (game_state.has(GameFlag::nobody_gets_hurt)) {
    part.life = part.max_life;
    return;
  }
  if (part.life <= 0) return force_state(*person, PersonState::dies);
  if (type_of_person(*person).has(PersonTypeFlag::heals) && game_state.turn % 8 == 0) heal(*person);
  if (!person->has(Flag2::was_hit)) return;
  person->clear(Flag2::was_hit);
  if (person->person_state != PersonState::on_fire) change_state(*person, PersonState::on_fire);
}
