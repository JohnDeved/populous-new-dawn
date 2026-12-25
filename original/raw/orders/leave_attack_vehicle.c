#include "../original.h"

// 00435550
/* WARNING: Removing unreachable block (ram,0x004355aa) */
/* WARNING: Removing unreachable block (ram,0x004355b4) */
/* WARNING: Type propagation algorithm not settling */
/* Leave a vehicle to attack on foot */

char leave_attack_vehicle(T_person *person,short *param_2,char param_3)

{
  T_object *poVar1;
  char cVar2;
  char cVar3;
  ushort uVar4;
  uint uVar5;
  uint uVar6;
  T_object *object;
  undefined2 local_12;
  struct __attribute__((packed)) { undefined4 local_10; undefined4 local_c; short local_8; char gap_4[2]; undefined4 local_4; } frame_10;

  object = (T_object *)0x0;
  if (((person->vehicle != 0) && (poVar1 = object_by_id[person->vehicle], (poVar1->flags2 & 1) == 0)
      ) && (poVar1->class != 0)) {
    object = poVar1;
  }
  cVar2 = (char)frame_10.local_c;
  if (object != (T_object *)0x0) {
    uVar6 = (uint)(ushort)(*param_2 - person->x);
    uVar5 = (uint)(ushort)(param_2[1] - person->y);
    if (0x7fff < uVar6) {
      uVar6 = uVar6 - 0x10000;
    }
    if (0x7fff < uVar5) {
      uVar5 = uVar5 - 0x10000;
    }
    uVar4 = calc_angle(uVar6,-uVar5);
    PART(frame_10.local_c,0,2) = person->x;
    PART(frame_10.local_c,2,2) = person->y;
    frame_10.local_8 = person->height;
    move_by_angle((T_position *)&frame_10.local_c,uVar4 & 0x7ff,0x300);
    cVar2 = standing_collision((ushort *)&frame_10.local_c,'\0');
    if (cVar2 == '\0') {
      cVar3 = (char)frame_10.local_c;
    }
    else {
      cVar3 = find_vehicle_exit(object,(ushort *)&frame_10.local_10);
      frame_10.local_c = frame_10.local_10;
      frame_10.local_8 = 0;
    }
    if ((param_3 != '\0') || (cVar2 = '\0', cVar3 != '\0')) {
      frame_10.local_10 = frame_10.local_c;
      launch_vehicle_person(object,person,&frame_10.local_10);
      frame_10.local_4 = frame_10.local_10;
      local_12 = CONCAT11((char)((uint)frame_10.local_10 >> 0x18),(char)((uint)frame_10.local_10 >> 8));
      uVar6 = (local_12 & 0xfe) * 2 | local_12 & 0xfe00;
      if ((*(byte *)((int)&game_state.cells[0].flags + uVar6 * 4 + 1) & 2) != 0) {
        building_outside_point
                  ((T_building *)object_by_id[(&game_state.cells[0].building)[uVar6 * 2] & 0x3ff],
                   (short *)&frame_10.local_4);
      }
      person->anchor_x = (undefined2)frame_10.local_4;
      person->anchor_y = PART(frame_10.local_4,2,2);
      center_in_cell(&person->anchor_x);
      person->resting_slot = person->resting_slot & 0xf0;
      person->resting_slot = 0;
      return cVar3;
    }
  }
  return cVar2;
}
