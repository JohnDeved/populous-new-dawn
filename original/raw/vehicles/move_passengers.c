#include "../original.h"

// 00465ea0
/* WARNING: Removing unreachable block (ram,0x00465fcd) */
/* WARNING: Removing unreachable block (ram,0x00465fd7) */
/* Put passengers on their seats, with the boarding jump */

void move_passengers(T_vehicle *vehicle)

{
  ushort angle;
  T_object *poVar1;
  ushort uVar2;
  short sVar3;
  short sVar4;
  int iVar5;
  uint uVar6;
  uint uVar7;
  T_object *object;
  int iVar8;
  T_position local_20;
  uint local_18;
  int local_14;
  ushort *local_10;
  ushort *local_c;
  int local_8;
  uint local_4;

  local_14 = 0;
  angle = vehicle->angle;
  local_c = vehicle->seats;
  local_8 = (int)unit_type_array_vehicle[vehicle->model].seats;
  local_4 = (int)(short)angle + 0x200U & 0x7ff;
  if (0 < local_8) {
    do {
      object = (T_object *)0x0;
      if (((*local_c != 0) && (poVar1 = object_by_id[*local_c], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        object = poVar1;
      }
      if (object != (T_object *)0x0) {
        iVar8 = local_14 + (char)unit_type_array_vehicle[vehicle->model].seat_layout * 0xc;
        local_20.x = vehicle->x;
        local_20.y = vehicle->y;
        local_20.height = vehicle->height;
        move_by_angle(&local_20,angle,vehicle_seats[iVar8 * 3 + 1]);
        move_by_angle(&local_20,(ushort)local_4,vehicle_seats[iVar8 * 3]);
        iVar8 = (int)vehicle_seats[iVar8 * 3 + 2] + (int)vehicle->height;
        if (object->field_0x7e == '\0') {
          if ((object->field_0x77 & 2) == 0) {
            if ((object->flags2 & 0x80) != 0) {
              object->turn_x = angle;
            }
            object->heading = angle;
            if ((object->flags2 & 0x8000) == 0) {
              object->angle = angle;
            }
            else {
              object->angle = angle + 0x400 & 0x7ff;
            }
          }
        }
        else {
          vehicle->navigation_flags = vehicle->navigation_flags | 2;
          uVar7 = (uint)(ushort)(local_20.x - object->x);
          uVar6 = (uint)(ushort)(local_20.y - object->y);
          if (0x7fff < uVar7) {
            uVar7 = uVar7 - 0x10000;
          }
          if (0x7fff < uVar6) {
            uVar6 = uVar6 - 0x10000;
          }
          uVar2 = calc_angle(uVar7,-uVar6);
          iVar5 = calc_distance_toroidal((short *)&object->x,(short *)&local_20);
          local_10 = &object->x;
          local_20.x = object->x;
          local_20.y = object->y;
          local_20.height = object->height;
          move_by_angle(&local_20,uVar2 & 0x7ff,(short)(iVar5 / (int)(uint)(byte)object->field_0x7e)
                       );
          iVar8 = iVar8 + (iVar8 - local_20.height) / (int)(uint)(byte)object->field_0x7e;
          switch((uint)(byte)object->field_0x7e) {
          case 1:
            iVar8 = iVar8 + 0x28;
            break;
          case 2:
            iVar8 = iVar8 + 100;
            break;
          case 3:
            iVar8 = iVar8 + 100;
            break;
          case 4:
            iVar8 = iVar8 + 0x14;
          }
          sVar3 = angle_distance(angle,object->heading);
          sVar4 = turn_direction(angle,object->heading);
          local_18 = (uint)(byte)object->field_0x7e;
          uVar2 = (short)((int)sVar3 / (int)local_18) * sVar4 + object->heading & 0x7ff;
          if ((object->flags2 & 0x80) != 0) {
            object->turn_x = uVar2;
          }
          object->heading = uVar2;
          if ((object->flags2 & 0x8000) != 0) {
            uVar2 = uVar2 + 0x400 & 0x7ff;
          }
          object->angle = uVar2;
          if (object->field_0x7e == '\x03') {
            object->flags4 = object->flags4 & 0xfffffbff;
          }
          if ((byte)object->field_0x7e < 2) {
            vehicle->dip_step = 1;
          }
        }
        local_20.height = (short)iVar8;
        move_object(object,&local_20);
        object->flags2 = object->flags2 | 0x4000;
      }
      local_c = local_c + 1;
      local_14 = local_14 + 1;
    } while (local_14 < local_8);
  }
  return;
}
