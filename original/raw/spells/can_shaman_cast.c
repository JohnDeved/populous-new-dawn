#include "../original.h"

// 004c2d80
/* Whether a Shaman is free to cast: not casting, dying or waiting for a cooldown */

undefined4 can_shaman_cast(T_object *object)

{
  sbyte sVar1;

  sVar1 = object->tribe;
  if ((game_state.tribes[sVar1].flags & 0x80000) == 0) {
    if ((object->state == 0x16) || (object->state == 3)) {
      return 0;
    }
    if (game_state.tribes[sVar1].cast_cooldown != 0) {
      return 0;
    }
    if (game_state.tribes[sVar1].player_type == 1) {
      if (((object->flags2 & 3) != 0) || ((object->flags4 & 0x400) != 0)) {
        return 0;
      }
      if (game_state.tribes[sVar1].spell_delay != 0) {
        return 0;
      }
    }
    else if (((object->flags2 & 3) != 0) || ((object->flags4 & 0x400) != 0)) {
      return 0;
    }
  }
  return 1;
}
