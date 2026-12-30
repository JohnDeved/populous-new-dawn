// Effects, and the shots of spells and Firewarriors.
#pragma once
#include "records/objects.h"

extern "C" {
  void init_effect(Object *effect);
  void init_effect_state(Object *effect);
  void step_effect(Object *effect);
  void step_rising_island(Object *effect);
  void remove_spark_sphere(Object *effect);
  void remove_swarm(Object *effect);
  void set_blast_parameters(Object *blast, i32 passes, u16 start_radius, i16 end_radius, u16 lift, u16 push,
                            u8 hits_friends, u8 sets_on_fire);
  /** The wave that levels a site also turns wild people into followers. */
  void wave_converts_wild(Object *wave);
  /** Carry an object up in a Tornado. 0 when it has thrown it out. */
  u8 step_tornado_carry(Object *object, ObjectId tornado);

  void init_shot(Object *shot);
  void init_shot_state(Object *shot);
  void step_shot(Object *shot);
  void step_firewarrior_shot(Object *shot);
}
