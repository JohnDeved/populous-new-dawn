#include "../original.h"

// 004389c0
/* Position an order points at: packed cell, object or raw point */

undefined4 order_target_position(byte *param_1,T_position *param_2)

{
  uint uVar1;
  T_building *building;
  undefined4 uVar2;
  bool bVar3;
  ushort uVar4;
  ushort local_2;

  uVar1 = order_types[*param_1].flags;
  if ((uVar1 & 4) != 0) {
    local_2 = *(ushort *)(param_1 + 8) & 0xfefe;
    param_2->x = ((*(ushort *)(param_1 + 8) & 0xfe) + 1) * 0x100;
    param_2->y = ((local_2 >> 8) + 1) * 0x100;
    return 1;
  }
  if ((uVar1 & 0x800) == 0) {
    if ((uVar1 & 0x242) == 0) {
      uVar2 = *(undefined4 *)(param_1 + 6);
      param_2->x = (short)uVar2;
      param_2->y = (short)((uint)uVar2 >> 0x10);
    }
    else {
      bVar3 = false;
      building = (T_building *)object_by_id[*(ushort *)(param_1 + 6)];
      if (building->class == 2) {
        building_outside_point(building,(short *)param_2);
      }
      else if ((building->class == 5) && (building->model == 9)) {
        worship_approach_point((T_object *)building,param_2);
      }
      else {
        bVar3 = true;
      }
      if (bVar3) {
        uVar4 = building->y;
        param_2->x = building->x;
        param_2->y = uVar4;
        return 1;
      }
    }
    return 1;
  }
  local_2 = *(ushort *)(param_1 + 6) & 0xfefe;
  param_2->x = ((*(ushort *)(param_1 + 6) & 0xfe) + 1) * 0x100;
  param_2->y = ((local_2 >> 8) + 1) * 0x100;
  return 1;
}
