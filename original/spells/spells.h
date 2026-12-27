// Spells, and how many shots of them a tribe has.
#pragma once
#include "records/objects.h"

extern "C" {
  void init_spell(Object *spell);
  void init_spell_state(Object *spell);
  void step_spell(Object *spell);

  void enable_spell(u8 spell, i32 tribe);
  void set_special_spell(u32 spell);
  /** One more shot, unless the store is full. */
  void add_to_spell_stock(i32 spell, i32 tribe, u8 amount);
  u32 get_spell_stock(i32 tribe, i32 spell);
  void set_spell_stock(i32 tribe, i32 spell, i32 shots);
  u32 spell_stock_cap(i32 spell);
  /** Special spells never charge. */
  u8 spell_can_charge(i32 spell);
  u32 spell_is_unpaused(i32 tribe, i32 spell);
  /** Of the shots, those that were gifts. */
  u32 get_gift_count(i32 tribe, i32 spell);
  void set_gift_count(i32 tribe, i32 spell, i32 shots);
  void add_spell_gift(i32 tribe, i32 spell);
}
