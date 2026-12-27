#include "targets.h"

enum class Seen : u8 { nothing = 0, person = 2, building = 3 };

static bool can_shoot(const Object &shooter, const Object &target) {
  return firewarrior_can_shoot(&shooter, &target, 0);
}

static bool sees_person(const Object &shooter, const Cell &cell, bool only_preferred) {
  for (const Object *object = find(cell.first_object); object; object = next_in_cell(*object)) {
    if (object->kind != Kind::person || object->has(Flag2::indoors)) continue;
    if (!may_attack(shooter, *object) || !can_shoot(shooter, *object)) continue;
    if (object->person_state == PersonState::listening) continue;
    if (only_preferred && !person_types[object->model].has(PersonTypeFlag::preferred_target)) continue;
    return true;
  }
  return false;
}

/** An enemy's building or plan, or one of our own side that enemies are storming. */
static bool sees_building(const Object &shooter, const Cell &cell) {
  const bool stands = cell.has(CellFlag::building);
  if (!stands && !cell.has(CellFlag::plan)) return false;
  const Object &building = *find(cell.building_id());
  if (is_friend(shooter.tribe, cell.site_owner()))
    return stands && can_shoot(shooter, building) && building.building.is_under_assault();
  return (stands || may_attack_plan(&building, &shooter)) && can_shoot(shooter, building);
}

// 0051f470
/** Look for something to shoot around a cell, row by row. The distances are in half cells. Guard posts use it too. */
GAME_FUNCTION Seen detect_firewarrior_target(const Object *shooter, PackedCell centre, i32 across, i32 up,
                                             i8 with_buildings, i8 only_preferred) {
  const HalfCell first = unpacked(centre).moved(-across, -up);
  for (i32 row = 0; row != up + 1; row++) {
    for (i32 column = 0; column != across + 1; column++) {
      const Cell &cell = cell_at(first.moved(2 * column, 2 * row));
      if (sees_person(*shooter, cell, only_preferred)) return Seen::person;
      if (with_buildings && sees_building(*shooter, cell)) return Seen::building;
    }
  }
  return Seen::nothing;
}
