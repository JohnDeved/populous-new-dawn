// Who may attack whom. The original repeats this test in about ten functions.
#pragma once
#include "../records/state.h"

extern "C" {
  /** Whether a Spy now looks like a member of this tribe. */
  u32 spy_shows_tribe(const Object *person, u32 tribe);
  u8 firewarrior_can_shoot(const Object *shooter, const Object *target, i8 longer_range);
  u8 may_attack_plan(const Object *plan, const Object *person);
}

/** Alive, visible and an enemy, for both sides. */
inline bool is_open_enemy(const Object &attacker, const Object &person) {
  if (person.person.life < 1 || person.has(Flag2::out_of_reach)) return false;
  if (is_friend(attacker.tribe, person.tribe)) return false;
  if (spy_shows_tribe(&person, i32(attacker.tribe)) || spy_shows_tribe(&attacker, i32(person.tribe))) return false;
  return !person.has(Flag4::invisible);
}

/** What the attacker's model adds: Preachers only preach to their like, few dare to fight an Angel. */
inline bool model_may_attack(PersonModel attacker, PersonModel target) {
  const bool final_battle = game_state.has(GameFlag::final_battle);
  switch (attacker) {
    case PersonModel::preacher:
      return final_battle || target == PersonModel::preacher || target == PersonModel::shaman;
    case PersonModel::firewarrior: return !final_battle || target != PersonModel::shaman;
    case PersonModel::angel: return true;
    default: return target != PersonModel::angel;
  }
}

inline bool may_attack(const Object &attacker, const Object &person) {
  return is_open_enemy(attacker, person) && model_may_attack(attacker.person_model, person.person_model);
}
