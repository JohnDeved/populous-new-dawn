#include "../original.h"

// 004e69c0
/* Whether one of the 5 cells an object looks at, its own included, is still unexplored */

undefined4 is_unexplored_ahead(T_object *object)

{
  short sVar1;
  short sVar2;
  int iVar3;
  int iVar4;
  undefined2 local_c;
  short sStack_a;
  short local_4;

  iVar4 = 0;
  sVar1 = object->x;
  sVar2 = object->y;
  iVar3 = (object->heading & 0x7ff) * 4;
  do {
    local_c = CONCAT11((char)((ushort)sVar2 >> 8),(char)((ushort)sVar1 >> 8));
    if (((&game_state.cells[0].flags)[(local_c & 0xfe) * 2 | local_c & 0xfe00] & 8) == 0) {
      return 1;
    }
    local_4 = (short)((uint)(*(int *)(maybe_sin + iVar3) << 9) >> 0x10);
    sVar1 = sVar1 + local_4;
    iVar4 = iVar4 + 1;
    sVar2 = sVar2 + (short)((uint)(*(int *)(maybe_cos + iVar3) << 9) >> 0x10);
  } while (iVar4 < 5);
  return 0;
}
