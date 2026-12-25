#include "../original.h"

// 00466fc0
/* WARNING: Removing unreachable block (ram,0x004670b6) */
/* WARNING: Removing unreachable block (ram,0x004670c0) */
/* Move a vehicle one small step towards its landing place */

undefined1 slide_to_landing(T_vehicle *vehicle,int param_2)

{
  ushort uVar1;
  uint uVar2;
  uint uVar3;
  undefined1 uVar4;
  ushort local_c;
  ushort local_a;
  T_position local_8;

  uVar4 = 0;
  if ((unit_type_array_vehicle[vehicle->model].flags & 1) == 0) {
    find_boat_landing();
  }
  else {
    find_balloon_landing(vehicle,(uint *)&vehicle->x,(uint *)&local_c);
  }
  local_c = (local_c & 0xfe00) + 0x100;
  uVar1 = vehicle->x;
  local_a = (local_a & 0xfe00) + 0x100;
  if ((uVar1 != local_c) || (vehicle->y != local_a)) {
    vehicle->navigation_flags = vehicle->navigation_flags | 0x8000;
    uVar4 = 1;
    uVar2 = (int)(short)local_c - (int)(short)uVar1 >> 0x1f;
    if (((int)(((int)(short)local_c - (int)(short)uVar1 ^ uVar2) - uVar2) < param_2 + 1) &&
       (uVar2 = (int)(short)local_a - (int)(short)vehicle->y, uVar3 = (int)uVar2 >> 0x1f,
       (int)((uVar2 ^ uVar3) - uVar3) < param_2 + 1)) {
      local_8.y = local_a;
      local_8.x = local_c;
    }
    else {
      local_8.x = vehicle->x;
      local_8.y = vehicle->y;
      local_8.height = vehicle->height;
      uVar2 = (uint)(ushort)(local_c - uVar1);
      uVar3 = (uint)(ushort)(local_a - vehicle->y);
      if (0x7fff < uVar2) {
        uVar2 = uVar2 - 0x10000;
      }
      if (0x7fff < uVar3) {
        uVar3 = uVar3 - 0x10000;
      }
      uVar1 = calc_angle(uVar2,-uVar3);
      move_by_angle(&local_8,uVar1 & 0x7ff,(short)param_2);
    }
    local_8.height = vehicle->height;
    vehicle->flags3 = vehicle->flags3 & 0xfffffeff;
    move_object((T_object *)vehicle,&local_8);
    vehicle->flags3 = vehicle->flags3 | 0x100;
  }
  return uVar4;
}
