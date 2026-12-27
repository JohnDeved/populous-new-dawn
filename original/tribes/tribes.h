#pragma once
#include "records/state.h"

extern "C" {
  /** What one person gives his tribe when mana is paid. */
  void person_mana(const Object *person, i32 *mana);
  void add_mana(Tribe *tribe, i32 amount);
  /** 1 when a tribe is not in the level, or was beaten at least 97 turns ago. */
  i8 is_tribe_out(i32 tribe);
  /** Mana that is paid out over many turns. The whole store then waits, 1000 turns or 50 in network games. */
  void add_slow_mana(TribeId tribe, i32 amount);
  void distribute_all_mana();
  /** Count a spell or building that the player keeps, once each. */
  void count_permanent_reward(TribeId tribe, Statistic statistic, u8 model);
  void process_outcome();
  void step_forced_attacks();
  void step_land_shaping();
  void empty_41b230();
}
