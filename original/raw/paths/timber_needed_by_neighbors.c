#include "../original.h"

// 00494490
/* Test whether adjacent buildings with their entrance here need all free wood in this cell */

undefined4 timber_needed_by_neighbors(ushort param_1,sbyte param_2)

{
  ushort uVar1;
  ushort uVar2;
  ushort uVar3;
  ushort uVar4;
  T_building *pbVar5;
  T_object *poVar6;
  bool bVar7;
  char cVar8;
  uint uVar9;
  uint uVar10;
  int iVar11;
  uint *puVar12;
  T_building *building;
  undefined1 local_23;
  ushort local_22;
  undefined4 local_20;
  short local_1c [2];
  int local_18;
  uint local_14 [4];
  uint local_4;

  iVar11 = 0;
  local_18 = 0;
  local_23 = 0;
  PART(local_20,0,1) = (char)param_1;
  uVar1 = (&game_state.cells[0].building)
          [(((byte)((char)local_20 + 2) & 0xfe) * 2 | param_1 & 0xfe00) * 2];
  local_14[0] = uVar1 & 0x3ff;
  PART(local_20,1,1) = (char)(param_1 >> 8);
  cVar8 = PART(local_20,1,1);
  PART(local_20,0,2) = CONCAT11(PART(local_20,1,1) + '\x02',(char)local_20);
  uVar2 = (&game_state.cells[0].building)
          [(((byte)((char)local_20 - 2) & 0xfe) * 2 | param_1 & 0xfe00) * 2];
  local_14[1] = uVar2 & 0x3ff;
  uVar9 = (uint)(ushort)local_20;
  uVar10 = (uint)(ushort)local_20;
  PART(local_20,0,2) = CONCAT11(cVar8 + -2,(char)local_20);
  uVar3 = (&game_state.cells[0].building)[((uVar9 & 0xfe) * 2 | uVar10 & 0xfe00) * 2];
  local_14[2] = uVar3 & 0x3ff;
  uVar4 = (&game_state.cells[0].building)
          [(((ushort)local_20 & 0xfe) * 2 | (ushort)local_20 & 0xfe00) * 2];
  uVar9 = uVar4 & 0x3ff;
  local_14[3] = uVar9;
  if (((((uVar1 & 0x3ff) != 0) || ((uVar2 & 0x3ff) != 0)) || ((uVar3 & 0x3ff) != 0)) ||
     ((uVar4 & 0x3ff) != 0)) {
    puVar12 = local_14;
    do {
      uVar9 = *puVar12;
      if (uVar9 != 0) {
        building = (T_building *)0x0;
        if ((((short)uVar9 != 0) &&
            (pbVar5 = (T_building *)object_by_id[uVar9 & 0xffff], (pbVar5->flags2 & 1) == 0)) &&
           (pbVar5->class != 0)) {
          building = pbVar5;
        }
        if (building != (T_building *)0x0) {
          if (building->class == 9) {
            building_plan_outside_point();
          }
          else {
            building_outside_point(building,local_1c);
          }
          local_22 = CONCAT11((char)((ushort)local_1c[1] >> 8),(char)((ushort)local_1c[0] >> 8)) &
                     0xfefe;
          if (local_22 == param_1) {
            missing_wood(building,&local_4,&local_20,(int *)0x0,(byte *)0x0);
            iVar11 = (iVar11 - local_20) + local_4;
          }
        }
      }
      puVar12 = puVar12 + 1;
    } while (puVar12 < &local_4);
    uVar10 = (param_1 & 0xfe) * 2 | param_1 & 0xfe00;
    bVar7 = true;
    uVar9 = uVar10 * 4;
    if (((((byte)session_flags & 8) == 0) && (player_tribe == param_2)) &&
       ((((byte)level_flags & 4) != 0 && (((&game_state.cells[0].flags)[uVar10] & 8) == 0)))) {
      bVar7 = false;
    }
    if (bVar7) {
      uVar9 = (uint)(short)(&game_state.cells[0].first_object)[uVar10 * 2];
      poVar6 = object_by_id[uVar9];
      while (poVar6 != (T_object *)0x0) {
        if (((poVar6->class == 5) && ((unit_type_array_scenery[poVar6->model].flags & 4) != 0)) &&
           (cVar8 = wood_is_free(poVar6), cVar8 != '\0')) {
          local_18 = local_18 + *(short *)&poVar6->field_0x84;
        }
        uVar9 = (uint)poVar6->cell_next;
        poVar6 = object_by_id[uVar9];
      }
    }
    if (local_18 <= iVar11) {
      local_23 = 1;
    }
  }
  return CONCAT31((int3)(uVar9 >> 8),local_23);
}
