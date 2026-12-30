#include "../original.h"

// 00448cd0
/* Free the coast cell a creature has reserved */

void release_creature_cell(T_object *object)

{
  uint uVar1;

  uVar1 = *(uint *)&object->field_0x7a;
  if (uVar1 != 0xffffffff) {
    game_state.cells[((uVar1 & 0xfe00) >> 1 | uVar1 & 0xfe) >> 1].flags =
         game_state.cells[((uVar1 & 0xfe00) >> 1 | uVar1 & 0xfe) >> 1].flags & 0xffff7fff;
    *(undefined4 *)&object->field_0x7a = 0xffffffff;
  }
  return;
}
