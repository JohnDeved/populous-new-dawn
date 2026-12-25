#include "../original.h"

// 004eb9a0
/* Near the waypoint: let the person out of the vehicle, or keep it in place if the order is carried
   out from inside */

void arrive_with_vehicle(T_vehicle *vehicle,int param_2)

{
  uint *puVar1;
  T_object *poVar2;
  bool bVar3;
  bool bVar4;
  bool bVar5;
  char cVar6;
  uint uVar7;
  uint uVar8;
  T_object *poVar9;
  ushort *puVar10;
  int iVar11;

  bVar4 = false;
  bVar3 = false;
  bVar5 = false;
  vehicle->navigation_flags = vehicle->navigation_flags & 0xfffffffe;
  puVar1 = (uint *)(param_2 + 0x53);
  uVar7 = (int)*(short *)puVar1 - (int)(short)vehicle->x;
  uVar8 = (int)uVar7 >> 0x1f;
  if (((int)((uVar7 ^ uVar8) - uVar8) < 0x410) &&
     (uVar7 = (int)*(short *)(param_2 + 0x55) - (int)(short)vehicle->y, uVar8 = (int)uVar7 >> 0x1f,
     (int)((uVar7 ^ uVar8) - uVar8) < 0x410)) {
    bVar3 = bVar4;
    if ((*(byte *)(param_2 + 0x13) & 8) == 0) {
      bVar5 = true;
    }
    else {
      cVar6 = vehicle_can_land(vehicle,puVar1);
      if (cVar6 == '\0') {
        cVar6 = find_vehicle_landing((T_object *)vehicle,(uint *)(param_2 + 0x4f),puVar1,0);
        if (cVar6 == '\0') {
          bVar3 = true;
        }
      }
      else {
        vehicle->navigation_flags = vehicle->navigation_flags | 1;
      }
    }
    if (bVar5) {
      launch_vehicle_person(vehicle,param_2,param_2 + 0x4f);
    }
  }
  if ((bVar3) && (iVar11 = (int)unit_type_array_vehicle[vehicle->model].seats, 0 < iVar11)) {
    puVar10 = vehicle->seats;
    do {
      poVar9 = (T_object *)0x0;
      if (((*puVar10 != 0) && (poVar2 = object_by_id[*puVar10], (poVar2->flags2 & 1) == 0)) &&
         (poVar2->class != 0)) {
        poVar9 = poVar2;
      }
      if (poVar9 != (T_object *)0x0) {
        poVar9->flags2 = poVar9->flags2 | 0x10;
      }
      puVar10 = puVar10 + 1;
      iVar11 = iVar11 + -1;
    } while (iVar11 != 0);
  }
  return;
}
