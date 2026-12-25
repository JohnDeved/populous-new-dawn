#include "../original.h"

// 0050d8c0
/* Make a person invisible */

void apply_invisibility(uint param_1,T_object *object)

{
  byte *pbVar1;

  object->flags4 = object->flags4 | 0x1000;
  object->field_0xa3 = (undefined1)invisibility_time_x8;
  if ((game_state.tribes[player_tribe].flags & 8) != 0) {
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x40;
    return;
  }
  if (object->tribe == player_tribe) {
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 0x40;
    return;
  }
  *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
  return;
}
