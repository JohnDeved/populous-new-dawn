#include "../original.h"

// 00464ae0
/* Find the nearest cell where a vehicle can land, optionally one a person can reach */

char find_vehicle_landing(T_object *object,uint *param_2,uint *param_3,int param_4)

{
  ushort uVar1;
  ushort uVar2;
  char cVar3;
  byte bVar4;
  short sVar5;
  int iVar6;
  char local_27;
  char local_26;
  char cStack_25;
  uint local_20;
  undefined2 local_1c;
  undefined4 local_18;
  uint local_14;
  uint local_10;
  undefined1 local_c;
  undefined1 local_b;
  uint local_8;
  uint local_4;

  iVar6 = 0;
  local_20 = *param_2;
  local_27 = '\0';
  uVar1 = unit_type_array_vehicle[object->model].flags;
  cVar3 = vehicle_can_land(object,&local_20);
  if (cVar3 == '\0') {
    bVar4 = start_cell_search('\x02',0,0,0x10);
    local_10 = (uint)bVar4;
    if (local_10 != 0) {
      local_1c = CONCAT11((char)(local_20 >> 0x18),(char)(local_20 >> 8)) & 0xfefe;
      uVar2 = local_1c;
      do {
        do {
          cVar3 = next_search_cell((byte)local_10,&local_8,&local_4);
          if (cVar3 == '\0') goto LAB_00464c93;
          local_26 = (char)uVar2;
          cStack_25 = (char)(uVar2 >> 8);
          local_18 = CONCAT22(((byte)((char)local_4 * '\x02' + cStack_25) + 1) * 0x100,
                              ((byte)((char)local_8 * '\x02' + local_26) + 1) * 0x100);
          cVar3 = vehicle_can_land(object,&local_18);
        } while (cVar3 == '\0');
        if (((uVar1 & 1) != 0) || (param_4 == 0)) {
LAB_00464c86:
          local_27 = '\x01';
          local_20 = local_18;
          break;
        }
        local_14 = local_18;
        move_point_inland(&local_14,0xa2);
        move_point_inland(&local_14,0x200);
        local_c = (undefined1)(object->x >> 8);
        local_b = (undefined1)(object->y >> 8);
        local_1c = CONCAT11((char)(local_14 >> 0x18),(char)(local_14 >> 8));
        sVar5 = build_corrected_route((T_person *)param_4,(uint *)&local_c,(uint *)&local_1c,0);
        *(uint *)(param_4 + 0xc) = *(uint *)(param_4 + 0xc) & 0x7fffffff;
        if (sVar5 != 0) goto LAB_00464c86;
        iVar6 = iVar6 + 1;
      } while (iVar6 < 4);
LAB_00464c93:
      end_cell_search((byte)local_10);
    }
  }
  else {
    local_27 = '\x01';
  }
  if ((local_27 != '\0') && ((uVar1 & 1) == 0)) {
    move_point_inland(&local_20,0xa2);
  }
  *param_3 = local_20;
  return local_27;
}
