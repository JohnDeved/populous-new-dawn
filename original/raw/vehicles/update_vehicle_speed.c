#include "../original.h"

// 00466a20
/* WARNING: Removing unreachable block (ram,0x00466aa0) */
/* WARNING: Removing unreachable block (ram,0x00466aaa) */
/* Speed up, slow down, slow in turns and after collisions */

void update_vehicle_speed(T_person *person,int param_2,int param_3)

{
  ushort uVar1;
  short sVar2;
  short sVar3;
  uint uVar4;
  int iVar5;
  uint uVar6;
  int iVar7;

  iVar7 = (int)movement_types[person->physics].speed;
  sVar2 = movement_types[person->physics].second_speed;
  if ((char)person->vehicle == '\0') {
    if (param_3 == 0) {
      if ((1 < person->speed) &&
         (iVar7 = person->speed * 0x16, sVar2 = (short)((int)(iVar7 + (iVar7 >> 0x1f & 0x1fU)) >> 5)
         , person->speed = sVar2, sVar2 < 6)) {
        person->speed = 1;
        return;
      }
    }
    else {
      if (((unit_type_array_vehicle[person->model].flags & 1) != 0) && (param_2 != 0)) {
        uVar6 = (uint)(ushort)(*(short *)(param_2 + 0x53) - person->x);
        uVar4 = (uint)(ushort)(*(short *)(param_2 + 0x55) - person->y);
        if (0x7fff < uVar6) {
          uVar6 = uVar6 - 0x10000;
        }
        if (0x7fff < uVar4) {
          uVar4 = uVar4 - 0x10000;
        }
        uVar1 = calc_angle(uVar6,-uVar4);
        sVar2 = angle_distance(uVar1 & 0x7ff,person->angle);
        if (0x37 < sVar2) {
          iVar7 = (int)(iVar7 + (iVar7 >> 0x1f & 3U)) >> 2;
        }
      }
      iVar5 = (int)person->speed;
      if (iVar7 != iVar5) {
        if (person->speed < 10) {
          person->speed = 10;
          return;
        }
        if (iVar5 < iVar7) {
          sVar2 = (short)((int)(iVar5 * 0x38 + (iVar5 * 0x38 >> 0x1f & 0x1fU)) >> 5);
          person->speed = sVar2;
          if (iVar7 < sVar2) {
            person->speed = (short)iVar7;
            return;
          }
        }
        else {
          sVar2 = (short)((int)(iVar5 * 0x16 + (iVar5 * 0x16 >> 0x1f & 0x1fU)) >> 5);
          person->speed = sVar2;
          if (sVar2 < iVar7) {
            person->speed = (short)iVar7;
            return;
          }
        }
      }
    }
  }
  else {
    iVar7 = person->speed * 0x18;
    sVar3 = (short)((int)(iVar7 + (iVar7 >> 0x1f & 0x1fU)) >> 5);
    person->speed = sVar3;
    iVar7 = (int)sVar2 / 2;
    if (sVar3 < iVar7) {
      person->speed = (short)iVar7;
    }
  }
  return;
}
