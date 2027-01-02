// Who may attack whom, and who looks for targets.
#pragma once
#include "records/state.h"

/** What somebody has found to attack. A Firewarrior does not look for fights. */
enum class Seen : u8 { nothing, fight, person, building };

extern "C" {
  /** Count down how many attackers have chosen a person or building, and free it for others in the end. */
  void step_attack_reservation(Object *object);
  /** One of those who have chosen it goes for something else. */
  void release_attack_reservation(Object *target);
  /** Whether a Spy now looks like a member of this tribe. */
  u32 spy_shows_tribe(const Object *person, u32 tribe);
  u8 firewarrior_can_shoot(const Object *shooter, const Object *target, i8 longer_range);
  u8 may_attack_plan(const Object *plan, const Object *person);
  /** Look for a target around a cell, row by row. The distances are in half cells. Guard posts use it too. */
  Seen detect_firewarrior_target(const Object *shooter, PackedCell centre, i32 across, i32 up, i8 with_buildings,
                                 i8 only_preferred);
  /** The same for all others, who go there. Fights in which nobody has a free place only count with `full_fights`. */
  Seen detect_combat_threat(const Object *person, PackedCell centre, i32 across, i32 up, i8 with_buildings,
                            i8 full_fights);
  /** How far somebody looks for enemies now, in half cells. 0: not at all. */
  u32 engagement_range(const Object *person);
  /** Who sees an enemy gives himself the order to attack the area around him. The second is for Firewarriors. */
  void start_combat_response(Object *person);
  void start_firewarrior_response(Object *person);
  /**
   * Whom he attacks in the area of an order, by number, or 0. `kind` is 1 for a fight, 2 a person, 3 a building and 4 a
   * plan. It counts him among those who are on their way there.
   */
  u16 select_combat_target(Object *person, const Order *order, u8 *kind);
  /** The same for a Firewarrior and the Angel of Death. If `only_preferred` is odd: no one but Angels, Shamans and Firewarriors. */
  u16 select_firewarrior_target(Object *shooter, const Order *order, u8 *kind, u8 only_preferred);
  /** One more has chosen this target. With enough of them it is reserved, and others look elsewhere first. */
  void reserve_combat_target(Object *target, const Object *attacker);
  /** The place from 1 on that he can have in a fight, also that of a weaker one of his tribe. 0: none. */
  i8 available_fight_slot(const Object *fight, const Object *person);
}

// The original repeats the following tests in about ten functions

/** Alive, visible and an enemy, for both sides. */
inline bool is_open_enemy(const Object &attacker, const Object &person) {
  if (person.as_person.life < 1 || person.has(Flag2::out_of_reach)) return false;
  if (is_friend(attacker.tribe, person.tribe)) return false;
  if (spy_shows_tribe(&person, i32(attacker.tribe)) || spy_shows_tribe(&attacker, i32(person.tribe))) return false;
  return !person.has(Flag4::invisible);
}

/** What the attacker's model adds: Preachers only preach to their like, few dare to fight an Angel. */
inline bool model_may_attack(PersonModel attacker, PersonModel target) {
  const bool final_battle = game_state.has(GameFlag::final_battle);
  switch (attacker) {
    case PersonModel::preacher: return final_battle || target == PersonModel::preacher || target == PersonModel::shaman;
    case PersonModel::firewarrior: return !final_battle || target != PersonModel::shaman;
    case PersonModel::angel: return true;
    default: return target != PersonModel::angel;
  }
}

inline bool may_attack(const Object &attacker, const Object &person) {
  return is_open_enemy(attacker, person) && model_may_attack(attacker.person_model, person.person_model);
}
