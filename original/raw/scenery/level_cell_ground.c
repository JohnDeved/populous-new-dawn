#include "../original.h"

// 004a8ed0
/* Set the four corners of a cell to their average height */

void level_cell_ground(T_object *object)

{
  int iVar1;
  char cVar2;
  undefined2 uVar3;
  uint uVar4;
  int iVar5;
  char cVar6;
  uint uVar7;
  uint uVar8;
  int iVar9;
  int iVar10;
  int iVar11;
  ushort local_4;
  undefined2 local_2;

  local_4 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  cVar6 = (char)local_4;
  PART(local_2,1,1) = (char)(local_4 >> 8);
  cVar2 = PART(local_2,1,1);
  if ((cVar6 == -2) || (PART(local_2,1,1) == 0xfe)) {
    PART(local_2,1,1) = PART(local_2,1,1) + '\x02';
    local_2 = CONCAT11(PART(local_2,1,1),cVar6);
    uVar7 = (uint)local_2;
    iVar1 = ((local_4 & 0xfe) * 2 | local_4 & 0xfe00) * 4;
    uVar4 = (uint)local_2;
    local_2 = CONCAT11(PART(local_2,1,1),cVar6 + '\x02');
    uVar8 = (uint)local_2;
    iVar10 = ((uVar4 & 0xfe) * 2 | uVar7 & 0xfe00) * 4 + 0x8a03e4;
    uVar4 = (uint)local_2;
    local_2 = CONCAT11(cVar2,cVar6 + '\x02');
    iVar11 = ((uVar4 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
    iVar9 = ((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4 + 0x8a03e4;
  }
  else {
    uVar4 = (local_4 & 0xfe) * 2 | local_4 & 0xfe00;
    iVar9 = uVar4 * 4 + 0x8a03f4;
    iVar1 = uVar4 * 4;
    iVar10 = iVar1 + 0x8a0be4;
    iVar11 = iVar1 + 0x8a0bf4;
  }
  iVar5 = (int)*(short *)((int)&game_state.cells[0].height + iVar1) +
          (int)*(short *)(iVar10 + 4) + (int)*(short *)(iVar11 + 4) + (int)*(short *)(iVar9 + 4);
  iVar5 = (int)(iVar5 + (iVar5 >> 0x1f & 3U)) >> 2;
  if (iVar5 < 1) {
    iVar5 = 1;
  }
  uVar3 = (undefined2)iVar5;
  *(undefined2 *)((int)&game_state.cells[0].height + iVar1) = uVar3;
  *(undefined2 *)(iVar10 + 4) = uVar3;
  *(undefined2 *)(iVar11 + 4) = uVar3;
  *(undefined2 *)(iVar9 + 4) = uVar3;
  return;
}
