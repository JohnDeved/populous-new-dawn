// Sounds.
#pragma once
#include "records/objects.h"

extern "C" {
  /** Ask for a sound at an object, or everywhere when it is none. The answer is its voice. */
  i32 play_sound(const Object *object, u16 cue, u16 flags);
  /** Without an object the first one with this cue. */
  u32 stop_object_sound(u16 cue, const Object *object);
  /** The noise of battle. 0 before all fights, 1 after them, else one fight. */
  void update_fight_sounds(const Object *fight);
}
