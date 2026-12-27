#pragma once
#include "records/tribes.h"

extern "C" {
  /** What one person gives his tribe when mana is paid. */
  void person_mana(const Object *person, i32 *mana);
  void add_mana(Tribe *tribe, i32 amount);
  /** 1 when a tribe is not in the level, or was beaten at least 97 turns ago. */
  i8 is_tribe_out(i32 tribe);
}
