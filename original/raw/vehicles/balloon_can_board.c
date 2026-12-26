#include "../original.h"

// 00465750
/* Test whether a balloon stands over a cell where people can board */

undefined1 balloon_can_board(T_object *object)

{
  undefined1 uVar1;
  uint uVar2;
  undefined2 local_2;

  uVar1 = 0;
  if ((object->field_0x94 & 1) == 0) {
    local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    uVar2 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
    if (((terrain_categories[(&game_state.cells[0].category)[uVar2 * 4] & 0xf].kind & 0x3d) != 0) &&
       (((&game_state.cells[0].flags)[uVar2] & 0x206) == 0)) {
      uVar1 = 1;
    }
  }
  return uVar1;
}
