#include "../original.h"

// 0044eb40
/* Average of the ground heights in a rectangle; its end minus start, in half cells, is used as a
   number of cells */

short average_height(undefined1 *param_1)

{
  int iVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  undefined2 local_2;

  iVar1 = 0;
  iVar3 = 0;
  PART(local_2,1,1) = param_1[4];
  for (iVar4 = *(int *)(param_1 + 0xc); local_2 = CONCAT11(PART(local_2,1,1),*param_1), iVar4 != 0;
      iVar4 = iVar4 + -1) {
    for (iVar2 = *(int *)(param_1 + 8); iVar2 != 0; iVar2 = iVar2 + -1) {
      iVar3 = iVar3 + 1;
      iVar1 = iVar1 + (&game_state.cells[0].height)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2];
      local_2 = CONCAT11(PART(local_2,1,1),(char)local_2 + '\x02');
    }
    PART(local_2,1,1) = PART(local_2,1,1) + '\x02';
  }
  if (iVar3 != 0) {
    iVar1 = iVar1 / iVar3;
  }
  return iVar1;
}
