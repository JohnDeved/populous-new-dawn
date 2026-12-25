#include "../original.h"

// 00493d50
/* Test for wood in a block of 2 x 2 cells */

undefined1 block_has_timber(ushort param_1,sbyte param_2)

{
  int iVar1;
  char cVar2;
  T_object *poVar3;
  byte bVar4;
  bool bVar5;
  byte bVar6;
  uint uVar7;
  uint uVar8;
  int *piVar9;
  uint uVar10;
  uint uVar11;
  T_object *poVar12;
  undefined2 local_12;
  int local_10 [4];

  bVar4 = (byte)param_1;
  PART(local_12,1,1) = (byte)(param_1 >> 8);
  bVar6 = PART(local_12,1,1);
  if (((bVar4 & 0xfe) == 0xfe) || ((PART(local_12,1,1) & 0xfe) == 0xfe)) {
    cVar2 = PART(local_12,1,1) + 2;
    local_12 = CONCAT11(cVar2,bVar4);
    uVar10 = (uint)local_12;
    uVar7 = (uint)local_12;
    local_10[0] = ((param_1 & 0xfe) * 2 | param_1 & 0xfe00) * 4 + 0x8a03e4;
    local_12 = CONCAT11(cVar2,bVar4 + 2);
    uVar11 = (uint)local_12;
    uVar8 = (uint)local_12;
    local_10[1] = ((uVar7 & 0xfe) * 2 | uVar10 & 0xfe00) * 4 + 0x8a03e4;
    local_12 = CONCAT11(bVar6,bVar4 + 2);
    local_10[2] = ((uVar8 & 0xfe) * 2 | uVar11 & 0xfe00) * 4 + 0x8a03e4;
    local_10[3] = ((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 4 + 0x8a03e4;
  }
  else {
    iVar1 = ((param_1 & 0xfe) * 2 | param_1 & 0xfe00) * 4;
    local_10[0] = iVar1 + 0x8a03e4;
    local_10[1] = iVar1 + 0x8a0be4;
    local_10[2] = iVar1 + 0x8a0bf4;
    local_10[3] = iVar1 + 0x8a03f4;
  }
  piVar9 = local_10;
  while( true ) {
    bVar5 = true;
    if (((((session_flags & 8) == 0) && (player_tribe == param_2)) && ((level_flags & 4) != 0)) &&
       ((*(byte *)*piVar9 & 8) == 0)) {
      bVar5 = false;
    }
    poVar12 = (T_object *)0x0;
    if (bVar5) {
      poVar3 = object_by_id[*(short *)(*piVar9 + 6)];
      while ((poVar12 = (T_object *)0x0, poVar3 != (T_object *)0x0 &&
             ((poVar3->class != 5 ||
              (poVar12 = poVar3, (unit_type_array_scenery[poVar3->model].flags & 4) == 0))))) {
        poVar3 = object_by_id[poVar3->cell_next];
      }
    }
    if (poVar12 != (T_object *)0x0) break;
    piVar9 = piVar9 + 1;
    if (&stack0x00000000 <= piVar9) {
      return 0;
    }
  }
  return 1;
}
