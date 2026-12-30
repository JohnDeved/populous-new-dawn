// Fights, and the meetings of two people before them.
#pragma once
#include "records/objects.h"

extern "C" {
  void init_fight(Object *fight);
  void init_fight_state(Object *fight);
  void step_fight(Object *fight);
  void end_fight(Object *fight);
  void step_melee_encounter(Object *encounter);
  /** Whether his reload time is over. */
  u8 firewarrior_loaded(const Object *person);
}
