#include "../original.h"

// 004465a0
/* After landing, free the creature's reserved cell; eagles cruise again, others wander */

void settle_creature(T_object *object)

{
  uint uVar1;

  uVar1 = *(uint *)&object->field_0x7a;
  if (uVar1 != 0xffffffff) {
    game_state.cells[((uVar1 & 0xfe00) >> 1 | uVar1 & 0xfe) >> 1].flags =
         game_state.cells[((uVar1 & 0xfe00) >> 1 | uVar1 & 0xfe) >> 1].flags & 0xffff7fff;
    *(undefined4 *)&object->field_0x7a = 0xffffffff;
  }
  if (object->model == 4) {
    object->state = 0x13;
    return;
  }
  object->state = 2;
  return;
}
