#include "../original.h"

// 00438af0
/* Test whether the person's vehicle is ready and the attack order's target is in range */

byte direct_attack_ready(T_person *person,T_order *order)

{
  byte bVar1;
  T_object *poVar2;
  bool bVar3;
  char cVar4;
  int iVar5;
  int iVar6;
  uint uVar7;
  T_object *poVar8;
  uint uVar9;
  ushort local_6;
  undefined4 local_4;

  bVar3 = true;
  if (((person->model != 6) && (person->vehicle != 0)) &&
     (cVar4 = vehicle_boardable(object_by_id[person->vehicle]), cVar4 == '\0')) {
    bVar3 = false;
  }
  if (bVar3) {
    if ((person->flags4 & 0x80000) == 0) {
      if ((order_types[order->command].flags & 0x800) == 0) {
        poVar8 = (T_object *)0x0;
        if (((order->a != 0) && (poVar2 = object_by_id[order->a], (poVar2->flags2 & 1) == 0)) &&
           (poVar2->class != 0)) {
          poVar8 = poVar2;
        }
        if (poVar8 == (T_object *)0x0) {
          PART(local_4,0,2) = person->x;
          PART(local_4,2,2) = person->y;
        }
        else {
          PART(local_4,0,2) = poVar8->x;
          PART(local_4,2,2) = poVar8->y;
        }
      }
      else {
        local_6 = order->a & 0xfefe;
        local_4 = CONCAT22(((local_6 >> 8) + 1) * 0x100,((order->a & 0xfe) + 1) * 0x100);
      }
    }
    else {
      PART(local_4,0,2) = person->goal_x;
      PART(local_4,2,2) = person->goal_y;
    }
    if (person->model == 6) {
      uVar7 = firewarrior_range((T_object *)person);
      iVar6 = (int)(uVar7 * 0x200) / 2;
    }
    else {
      if ((order->flags & 4) == 0) {
        if ((order_types[order->command].flags & 0x800) == 0) {
          iVar5 = engagement_range(person);
          iVar6 = iVar5;
        }
        else {
          uVar7 = (uint)*(byte *)((int)&order->b + 1);
          bVar1 = (byte)order->b;
          if ((bVar1 == 0) || (uVar7 == 0)) {
            iVar5 = engagement_range(person);
            iVar6 = iVar5;
          }
          else {
            iVar5 = uVar7 + 1;
            iVar6 = bVar1 + 1;
          }
        }
      }
      else {
        iVar5 = 0xc00;
        iVar6 = iVar5;
      }
      if (iVar6 <= iVar5) {
        iVar6 = iVar5;
      }
      iVar6 = (((iVar6 + 1) * 0x200) / 2) * 2;
    }
    uVar7 = (int)(short)person->x - (int)(short)local_4;
    uVar9 = (int)uVar7 >> 0x1f;
    if (((int)((uVar7 ^ uVar9) - uVar9) < iVar6 + 0x38) &&
       (uVar7 = (int)(short)person->y - (int)(short)PART(local_4,2,2), uVar9 = (int)uVar7 >> 0x1f,
       (int)((uVar7 ^ uVar9) - uVar9) < iVar6 + 0x38)) {
      return 1;
    }
  }
  return 0;
}
