#include "../original.h"

// 00460270
/* Next spiral cells around the defence post: own Tower the Shaman can walk to */

undefined4 __attribute__((thiscall))
find_defense_post_tower
          (undefined4 param_1,int param_2,T_person *param_3,undefined4 param_4,uint param_5,
          ushort *param_6,ushort *param_7)

{
  T_building *building;
  short sVar1;
  undefined2 uVar2;
  int iVar3;
  ushort local_12;
  undefined2 local_10;
  short local_c [2];
  undefined1 local_8;
  undefined1 local_7;
  int local_4;

  iVar3 = 0;
  if (*(ushort *)(param_2 + 0x462) < *(ushort *)(param_2 + 0x464)) {
    return 2;
  }
  local_4 = 0;
  uVar2 = (undefined2)((uint)param_1 >> 0x10);
  local_8 = (undefined1)(param_3->x >> 8);
  local_7 = (undefined1)(param_3->y >> 8);
  if (*(short *)(param_2 + 0x468) != 0) {
    do {
      if (1 < iVar3) {
        return 0x15;
      }
      local_12 = *(ushort *)(param_2 + 0x45e);
      if (*(ushort *)(param_2 + 0x464) != 0) {
        local_12 = spiral_cell(CONCAT22(uVar2,local_12),*(ushort *)(param_2 + 0x464) - 1,1);
      }
      *(short *)(param_2 + 0x464) = *(short *)(param_2 + 0x464) + 1;
      for (building = (T_building *)
                      object_by_id
                      [(short)(&game_state.cells[0].first_object)
                              [((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 2]];
          building != (T_building *)0x0; building = (T_building *)object_by_id[building->cell_next]) {
        if ((((building->class == 2) && (building->model == param_5)) &&
            (building->tribe == *(sbyte *)(param_2 + 0xc22))) && (building->state != 1)) {
          *param_7 = building->id;
          building_outside_point(building,local_c);
          local_10 = CONCAT11((char)((ushort)local_c[1] >> 8),(char)((ushort)local_c[0] >> 8));
          sVar1 = build_corrected_route(param_3,(uint *)&local_8,(uint *)&local_10,0);
          if (sVar1 != 0) {
            local_10 = CONCAT11((char)((ushort)local_c[1] >> 8),(char)((ushort)local_c[0] >> 8)) &
                       0xfefe;
            *param_6 = local_10;
            return 0x14;
          }
          param_3->flags4 = param_3->flags4 & 0xefffffff;
          iVar3 = iVar3 + 1;
          break;
        }
      }
      uVar2 = 0;
      local_4 = local_4 + 1;
    } while (local_4 < (int)(uint)*(ushort *)(param_2 + 0x468));
  }
  return 0x15;
}
