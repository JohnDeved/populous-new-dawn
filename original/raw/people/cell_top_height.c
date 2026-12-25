#include "../original.h"

// 004482d0
/* Highest corner of a cell plus half the model height of scenery or building there */

undefined4 cell_top_height(ushort x,ushort y)

{
  short sVar1;
  short sVar2;
  short sVar3;
  T_object *poVar4;
  byte bVar5;
  ushort uVar6;
  byte bVar11;
  uint uVar7;
  uint uVar8;
  undefined2 uVar12;
  uint uVar9;
  int iVar10;
  short sVar13;
  undefined2 local_2;

  bVar5 = (byte)(y >> 8);
  bVar11 = (byte)(x >> 8);
  uVar7 = (CONCAT11(bVar5,bVar11) & 0xfe) * 2 | CONCAT11(bVar5,bVar11) & 0xfe00;
  uVar8 = uVar7 * 4;
  if (((bVar11 & 0xfe) == 0xfe) || ((bVar5 & 0xfe) == 0xfe)) {
    sVar1 = (&game_state.cells[0].height)[uVar7 * 2];
    local_2 = CONCAT11(bVar5 + 2,bVar11);
    uVar8 = (uint)local_2;
    uVar9 = (uint)local_2;
    local_2 = CONCAT11(bVar5 + 2,bVar11 + 2);
    sVar2 = (&game_state.cells[0].height)[((uVar8 & 0xfe) * 2 | uVar9 & 0xfe00) * 2];
    uVar6 = CONCAT11(bVar5,bVar11 + 2);
    sVar3 = (&game_state.cells[0].height)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2];
    uVar8 = (uVar6 & 0xfe) * 2 | uVar6 & 0xfe00;
    sVar13 = (&game_state.cells[0].height)[uVar8 * 2];
  }
  else {
    sVar1 = (&game_state.cells[0].height)[uVar7 * 2];
    sVar2 = (&game_state.cells[0x80].height)[uVar7 * 2];
    sVar3 = (&game_state.cells[0x81].height)[uVar7 * 2];
    sVar13 = (&game_state.cells[1].height)[uVar7 * 2];
  }
  uVar12 = (undefined2)(uVar8 >> 0x10);
  if (sVar2 <= sVar1) {
    sVar2 = sVar1;
  }
  if (sVar13 <= sVar3) {
    sVar13 = sVar3;
  }
  if (sVar13 <= sVar2) {
    sVar13 = sVar2;
  }
  uVar8 = (&game_state.cells[0].flags)[uVar7];
  if ((uVar8 & 2) != 0) {
    uVar9 = (uint)(short)(&game_state.cells[0].first_object)[uVar7 * 2];
    poVar4 = object_by_id[uVar9];
    while (uVar12 = (undefined2)(uVar9 >> 0x10), poVar4 != (T_object *)0x0) {
      if ((poVar4->class == 5) || (poVar4->class == 2)) {
        iVar10 = (int)objs0_mem[(short)poVar4->sprite].bounds_max[1] / 2;
        return CONCAT22((short)((uint)iVar10 >> 0x10),sVar13 + (short)iVar10);
      }
      uVar9 = (uint)poVar4->cell_next;
      poVar4 = object_by_id[uVar9];
    }
  }
  uVar6 = (&game_state.cells[0].building)[uVar7 * 2] & 0x3ff;
  if ((uVar6 != 0) && ((uVar8 & 0x200) != 0)) {
    iVar10 = (int)objs0_mem[(short)object_by_id[uVar6]->sprite].bounds_max[1] / 2;
    return CONCAT22((short)((uint)iVar10 >> 0x10),sVar13 + (short)iVar10);
  }
  return CONCAT22(uVar12,sVar13);
}
