#include "buildings/buildings.h"
#include "people/people.h"

constexpr u8 most_anger = 200;

/** She has time for a new target: not appearing, dying or already on the way down. */
static bool can_be_distracted(const Object &angel) {
  if (angel.as_person.life < 3 || angel.as_angel.explodes()) return false;
  switch (angel.angel_substate) {
    case AngelStep::appears:
    case AngelStep::shrinks:
    case AngelStep::ends: return false;
    case AngelStep::strikes: return angel.as_person.animation_mode != 1 && angel.as_person.animation_mode != 2;
    default: return true;
  }
}

// 004de570
GAME_FUNCTION void angel_attacked_by_firewarrior(Object *angel, const Object *shooter) {
  if (angel->as_angel.anger < most_anger) angel->as_angel.anger++;
  // Indoors she can only reach the people on a tower
  if (shooter->has(Flag2::indoors) && !building_at_person(shooter, i8(BuildingModel::guard_tower))) return;
  if (!can_be_distracted(*angel)) return;
  // The original does not ask whether the target is a person: any object of model 6 will do
  const Object *const target = find_living(angel->as_person.target);
  if (target && target->person_model == PersonModel::firewarrior) return;
  angel->angel_substate = AngelStep::strikes;
  angel->set(Flag2::step_begins);
  angel->as_person.target = shooter->id;
}
