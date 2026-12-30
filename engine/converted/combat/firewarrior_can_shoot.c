#include "../original.h"

// 0051f990
/* WARNING: Removing unreachable block (ram,0x0051face) */
/* WARNING: Removing unreachable block (ram,0x0051fad8) */
/* Range test, then 1 to 16 ground samples along the line of fire */

undefined1 firewarrior_can_shoot(T_object *param_1,T_building *param_2,char param_3)

{
  ushort *a;
  ushort uVar1;
  int iVar2;
  uint uVar3;
  T_object *poVar4;
  uint uVar5;
  short sVar6;
  int iVar7;
  ushort y;
  undefined1 local_19;
  int local_18;
  struct __attribute__((packed)) { undefined4 local_14; undefined4 local_10; short local_c; char gap_8[2]; T_position local_8; char tail[2]; } frame_14;

  local_19 = 0;
  if (((byte)game_state.game_flags & 2) == 0) {
    iVar2 = (int)(short)((int)((int)param_1->height + ((int)param_1->height >> 0x1f & 0x7fU)) >> 7);
    if (iVar2 < 0) {
      iVar2 = 0;
    }
    if (7 < iVar2) {
      iVar2 = 7;
    }
    uVar3 = (int)(range_height_factors[iVar2] * (uint)person_types[6].idle_range +
                 ((int)(range_height_factors[iVar2] * (uint)person_types[6].idle_range) >> 0x1f &
                 0xffU)) >> 8;
    poVar4 = building_at_person(param_1,'\x04');
    if (poVar4 != (T_object *)0x0) {
      uVar3 = uVar3 + 4;
    }
    uVar3 = uVar3 | 1;
  }
  else {
    uVar3 = 0x13;
  }
  if (param_3 != '\0') {
    uVar3 = uVar3 + 2;
  }
  if ((param_1->flags4 & 0x80000) == 0) {
    if (param_2->class == 9) {
      building_plan_inside_point((T_building_plan *)param_2,(short *)&frame_14.local_14);
    }
    else if (param_2->class == 2) {
      building_inside_point(param_2,(short *)&frame_14.local_14);
    }
    else {
      PART(frame_14.local_14,0,2) = param_2->x;
      PART(frame_14.local_14,2,2) = param_2->y;
    }
  }
  else {
    PART(frame_14.local_14,0,2) = param_1->goal_x;
    PART(frame_14.local_14,2,2) = param_1->goal_y;
  }
  a = &param_1->x;
  iVar2 = (int)(uVar3 * 0x200) / 2 + 0x38;
  uVar3 = (int)(short)frame_14.local_14 - (int)(short)*a >> 0x1f;
  if (((int)(((int)(short)frame_14.local_14 - (int)(short)*a ^ uVar3) - uVar3) < iVar2) &&
     (uVar3 = (int)(short)PART(frame_14.local_14,2,2) - (int)(short)param_1->y, uVar5 = (int)uVar3 >> 0x1f,
     (int)((uVar3 ^ uVar5) - uVar5) < iVar2)) {
    frame_14.local_10 = calc_distance_toroidal((short *)a,(short *)&param_2->x);
    uVar3 = (uint)(ushort)(param_2->x - *a);
    uVar5 = (uint)(ushort)(param_2->y - param_1->y);
    if (0x7fff < uVar3) {
      uVar3 = uVar3 - 0x10000;
    }
    if (0x7fff < uVar5) {
      uVar5 = uVar5 - 0x10000;
    }
    uVar1 = calc_angle(uVar3,-uVar5);
    local_18 = frame_14.local_10 / 0x180;
    if (local_18 < 1) {
      local_18 = 1;
    }
    if (0x10 < local_18) {
      local_18 = 0x10;
    }
    iVar2 = frame_14.local_10 / local_18;
    PART(frame_14.local_10,0,2) = param_1->x;
    PART(frame_14.local_10,2,2) = param_1->y;
    frame_14.local_c = param_1->height;
    iVar7 = 0;
    frame_14.local_8.x = 0;
    frame_14.local_8.y = 0;
    frame_14.local_8.height = (short)(((int)param_2->height - (int)param_1->height) / local_18);
    move_by_angle(&frame_14.local_8,uVar1 & 0x7ff,(short)iVar2);
    local_19 = 1;
    sVar6 = frame_14.local_c;
    uVar1 = (ushort)frame_14.local_10;
    y = PART(frame_14.local_10,2,2);
    if (0 < local_18) {
      do {
        uVar1 = uVar1 + frame_14.local_8.x;
        sVar6 = sVar6 + frame_14.local_8.height;
        y = y + frame_14.local_8.y;
        iVar2 = calc_point_height(uVar1,y);
        if (sVar6 + 0x8c < (int)(short)iVar2) {
          return 0;
        }
        iVar7 = iVar7 + 1;
      } while (iVar7 < local_18);
    }
  }
  return local_19;
}
