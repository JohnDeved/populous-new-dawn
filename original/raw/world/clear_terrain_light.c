#include "../original.h"

// 00401140
/* Switch one light off and subtract what it added to its 7x7 cells */

void clear_terrain_light(T_terrain_light *param_1)

{
  ushort uVar1;
  uint uVar2;
  int iVar3;
  uint uVar4;
  int iVar5;
  undefined2 local_8;
  undefined2 local_6;
  int local_4;

  iVar3 = 0;
  param_1->enabled = 0;
  game_state.light_count = game_state.light_count - 1;
  PART(local_4,0,2) = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8)) & 0xfefe;
  uVar1 = (ushort)local_4;
  local_4 = 7;
  PART(local_8,0,1) = (char)uVar1;
  PART(local_8,0,1) = (char)local_8 + -6;
  PART(local_8,1,1) = (char)(uVar1 >> 8);
  local_8 = CONCAT11(PART(local_8,1,1) + -6,(char)local_8);
  local_6 = local_8;
  do {
    for (iVar5 = 7; iVar5 != 0; iVar5 = iVar5 + -1) {
      uVar2 = (uint)local_6;
      uVar4 = (uint)local_6;
      local_6 = CONCAT11(PART(local_6,1,1),(char)local_6 + '\x02');
      uVar2 = (uVar2 & 0xfe) * 2 | uVar4 & 0xfe00;
      uVar1 = (&game_state.cells[0].building)[uVar2 * 2];
      (&game_state.cells[0].building)[uVar2 * 2] =
           uVar1 & 0x3ff ^ (uVar1 & 0xfc00) + (char)param_1->added[iVar3] * -0x400;
      param_1->added[iVar3] = 0;
      iVar3 = iVar3 + 1;
    }
    local_4 = local_4 + -1;
    local_6 = CONCAT11(PART(local_6,1,1) + '\x02',(char)local_8);
  } while (local_4 != 0);
  return;
}
