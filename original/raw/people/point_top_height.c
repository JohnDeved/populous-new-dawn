#include "../original.h"

// 00448580
/* Ground height at a point plus half the scenery or T_building there; report scenery with flag 2 */

undefined4 point_top_height(ushort x,ushort y,byte *passable_out)

{
  short sVar1;
  short sVar2;
  short sVar3;
  T_object *poVar4;
  ushort uVar5;
  uint uVar6;
  int iVar7;
  uint uVar8;
  undefined2 uVar9;
  byte bVar11;
  int iVar10;
  uint uVar12;
  uint uVar13;
  short sVar14;
  byte bVar17;
  int iVar15;
  uint uVar16;
  int iVar18;
  undefined2 local_6;

  *passable_out = 0;
  uVar12 = (uint)((x & 0x1fe) >> 1);
  bVar11 = (byte)(x >> 8);
  bVar17 = (byte)(y >> 8);
  local_6 = CONCAT11(bVar17,bVar11);
  uVar13 = (uint)((y & 0x1fe) >> 1);
  uVar6 = (local_6 & 0xfe) * 2 | local_6 & 0xfe00;
  if (((bVar11 & 0xfe) == 0xfe) || ((bVar17 & 0xfe) == 0xfe)) {
    sVar14 = (&game_state.cells[0].height)[uVar6 * 2];
    local_6 = CONCAT11(bVar17 + 2,bVar11);
    uVar8 = (uint)local_6;
    uVar16 = (uint)local_6;
    local_6 = CONCAT11(bVar17 + 2,bVar11 + 2);
    sVar1 = (&game_state.cells[0].height)[((uVar8 & 0xfe) * 2 | uVar16 & 0xfe00) * 2];
    uVar16 = (uint)local_6;
    uVar8 = (uint)local_6;
    local_6 = CONCAT11(bVar17,bVar11 + 2);
    sVar2 = (&game_state.cells[0].height)[((uVar8 & 0xfe) * 2 | uVar16 & 0xfe00) * 2];
    sVar3 = (&game_state.cells[0].height)[((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2];
  }
  else {
    sVar14 = (&game_state.cells[0].height)[uVar6 * 2];
    sVar1 = (&game_state.cells[0x80].height)[uVar6 * 2];
    sVar2 = (&game_state.cells[0x81].height)[uVar6 * 2];
    sVar3 = (&game_state.cells[1].height)[uVar6 * 2];
  }
  iVar18 = (int)sVar1;
  iVar15 = (int)sVar2;
  iVar10 = (int)sVar14;
  iVar7 = (int)sVar3;
  if (uVar13 < uVar12) {
    if ((iVar7 != iVar15) || (iVar10 != iVar7)) {
      iVar15 = iVar15 - iVar7;
      iVar10 = (iVar7 - iVar10) * uVar12;
      iVar7 = iVar10 >> 8;
      sVar14 = (short)(iVar15 * uVar13 >> 8) + (short)((uint)iVar10 >> 8) + sVar14;
    }
  }
  else if ((iVar18 != iVar10) || (iVar18 != iVar15)) {
    iVar7 = (iVar18 - iVar10) * uVar13;
    sVar14 = (short)((uint)iVar7 >> 8) + (short)((iVar15 - iVar18) * uVar12 >> 8) + sVar14;
    iVar7 = CONCAT22((short)(char)((uint)iVar7 >> 0x18),sVar14);
  }
  uVar9 = (undefined2)((uint)iVar7 >> 0x10);
  uVar12 = (&game_state.cells[0].flags)[uVar6];
  if ((uVar12 & 2) != 0) {
    uVar13 = (uint)(short)(&game_state.cells[0].first_object)[uVar6 * 2];
    poVar4 = object_by_id[uVar13];
    while (uVar9 = (undefined2)(uVar13 >> 0x10), poVar4 != (T_object *)0x0) {
      if (poVar4->class == 5) {
        if ((unit_type_array_scenery[poVar4->model].flags & 2) != 0) {
          *passable_out = 1;
        }
        iVar7 = (int)objs0_mem[(short)poVar4->sprite].bounds_max[1] / 2;
        return CONCAT22((short)((uint)iVar7 >> 0x10),sVar14 + (short)iVar7);
      }
      if (poVar4->class == 2) {
        iVar7 = (int)objs0_mem[(short)poVar4->sprite].bounds_max[1] / 2;
        return CONCAT22((short)((uint)iVar7 >> 0x10),sVar14 + (short)iVar7);
      }
      uVar13 = (uint)poVar4->cell_next;
      poVar4 = object_by_id[uVar13];
    }
  }
  uVar5 = (&game_state.cells[0].building)[uVar6 * 2] & 0x3ff;
  if ((uVar5 != 0) && ((uVar12 & 0x200) != 0)) {
    iVar7 = (int)objs0_mem[(short)object_by_id[uVar5]->sprite].bounds_max[1] / 2;
    return CONCAT22((short)((uint)iVar7 >> 0x10),sVar14 + (short)iVar7);
  }
  return CONCAT22(uVar9,sVar14);
}
