#include "../original.h"

// 004f2d40
/* First water cell around a cell */

undefined4 find_water_near(undefined2 param_1,ushort *param_2,int param_3)

{
  int iVar1;
  int iVar2;
  ushort uVar3;
  int iVar4;
  char local_4;
  char cStack_3;
  undefined2 local_2;

  iVar1 = param_3 * 2 + 1;
  local_4 = (char)param_1;
  cStack_3 = (char)((ushort)param_1 >> 8);
  cStack_3 = cStack_3 + (char)param_3 * -2;
  iVar4 = iVar1;
  do {
    uVar3 = CONCAT11(cStack_3,local_4 + (char)param_3 * -2);
    iVar2 = iVar1;
    if (iVar4 == 0) {
      return 0;
    }
    for (; PART(local_2,1,1) = (char)(uVar3 >> 8), iVar2 != 0; iVar2 = iVar2 + -1) {
      if ((terrain_categories
           [(&game_state.cells[0].category)[((uVar3 & 0xfe) * 2 | uVar3 & 0xfe00) * 4] & 0xf].kind &
          2) != 0) {
        *param_2 = uVar3;
        return 1;
      }
      PART(local_2,0,1) = (char)uVar3;
      local_2 = CONCAT11(PART(local_2,1,1),(char)local_2 + '\x02');
      uVar3 = local_2;
    }
    iVar4 = iVar4 + -1;
    cStack_3 = PART(local_2,1,1) + '\x02';
  } while( true );
}
