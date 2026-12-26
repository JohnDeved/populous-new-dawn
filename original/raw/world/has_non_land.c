#include "../original.h"

// 0044ebe0
/* Test whether any cell of a square is not dry land */

undefined1 has_non_land(undefined2 param_1,short param_2)

{
  int iVar1;
  undefined1 uVar2;
  int iVar3;
  int iVar4;
  undefined2 local_4;
  undefined2 local_2;

  uVar2 = 0;
  iVar1 = param_2 * 2 + 1;
  PART(local_4,0,1) = (char)param_1;
  PART(local_4,0,1) = (char)local_4 + (char)param_2 * -2;
  PART(local_4,1,1) = (char)((ushort)param_1 >> 8);
  local_4 = CONCAT11(PART(local_4,1,1) + (char)param_2 * -2,(char)local_4);
  local_2 = local_4;
  iVar3 = iVar1;
  iVar4 = iVar1;
  if (iVar1 != 0) {
    while( true ) {
      while (iVar3 == 0) {
        iVar4 = iVar4 + -1;
        local_2 = CONCAT11(PART(local_2,1,1) + '\x02',(char)local_4);
        iVar3 = iVar1;
        if (iVar4 == 0) {
          return uVar2;
        }
      }
      if ((terrain_categories
           [(&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf].
           kind & 1) == 0) break;
      local_2 = CONCAT11(PART(local_2,1,1),(char)local_2 + '\x02');
      iVar3 = iVar3 + -1;
    }
    uVar2 = 1;
  }
  return uVar2;
}
