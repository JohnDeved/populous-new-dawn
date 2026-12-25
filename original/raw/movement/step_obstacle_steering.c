#include "../original.h"

// 004e9950
/* WARNING: Removing unreachable block (ram,0x004e9a8b) */
/* WARNING: Removing unreachable block (ram,0x004e9a95) */
/* Count down steering around an obstacle or out of a building; count undisturbed turns */

void step_obstacle_steering(T_object *object)

{
  ushort *from;
  T_building *building;
  bool bVar1;
  bool bVar2;
  bool bVar3;
  char cVar4;
  short sVar5;
  ushort uVar6;
  uint uVar7;
  uint uVar8;
  ushort place_4[2];

  bVar2 = false;
  bVar3 = false;
  if ((object->flags2 & 0x800) == 0) {
    if ('c' < (char)object->recovery_counter) {
      return;
    }
    object->recovery_counter = object->recovery_counter + 1;
    return;
  }
  if ((object->flags2 & 0x20000000) == 0) {
    sVar5 = object->motion_timer + -1;
    object->motion_timer = sVar5;
    if (0 < sVar5) goto LAB_004e9adf;
  }
  else {
    from = &object->x;
    place_4[0] = CONCAT11((char)(object->y >> 8),(char)(*from >> 8));
    uVar7 = (place_4[0] & 0xfe) * 2 | place_4[0] & 0xfe00;
    if (((*(byte *)((int)&game_state.cells[0].flags + uVar7 * 4 + 1) & 2) == 0) ||
       (((object->flags4 & 0x10007) != 0 &&
        (cVar4 = building_blocks_person
                           ((T_person *)object,(T_cell *)(&game_state.cells[0].flags + uVar7)),
        cVar4 == '\0')))) {
      bVar3 = true;
    }
    else if (object->motion_timer < 2) {
      building = (T_building *)object_by_id[(&game_state.cells[0].building)[uVar7 * 2] & 0x3ff];
      if (object->motion_timer == 0) {
        building_approach_point(building,(T_position *)from,(T_position *)place_4);
        uVar7 = (int)(short)place_4[0] - (int)(short)*from >> 0x1f;
        if ((0x6f < (int)(((int)(short)place_4[0] - (int)(short)*from ^ uVar7) - uVar7)) ||
           (uVar7 = (int)(short)place_4[1] - (int)(short)object->y, uVar8 = (int)uVar7 >> 0x1f,
           bVar1 = true, 0x6f < (int)((uVar7 ^ uVar8) - uVar8))) {
          bVar1 = false;
        }
        if (bVar1) {
          object->support_height = 0;
          object->motion_timer = object->motion_timer + 1;
        }
      }
      if (object->motion_timer == 1) {
        building_outside_point(building,place_4);
      }
      uVar7 = (uint)(ushort)(place_4[0] - *from);
      uVar8 = (uint)(ushort)(place_4[1] - object->y);
      if (0x7fff < uVar7) {
        uVar7 = uVar7 - 0x10000;
      }
      if (0x7fff < uVar8) {
        uVar8 = uVar8 - 0x10000;
      }
      uVar6 = calc_angle(uVar7,-uVar8);
      object->heading = uVar6 & 0x7ff;
    }
    if (!bVar3) goto LAB_004e9adf;
    object->motion_timer = 0;
  }
  bVar2 = true;
LAB_004e9adf:
  uVar7 = object->flags2;
  if (bVar2) {
    object->recovery_counter = 0;
    object->motion_timer = 0;
    object->flags2 = uVar7 & 0xfffff7ff;
    object->flags2 = uVar7 & 0xdffff7ff;
    object->flags2 = uVar7 & 0xdffff7ff | 0x1000;
    return;
  }
  if (((uVar7 & 0x80) == 0) && ((object->counter & 0x1f) == 0)) {
    object->flags2 = uVar7 | 0x80000000;
    return;
  }
  return;
}
