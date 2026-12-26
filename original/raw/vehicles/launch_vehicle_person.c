#include "../original.h"

// 004659d0
/* WARNING: Removing unreachable block (ram,0x00465b09) */
/* WARNING: Removing unreachable block (ram,0x00465b13) */
/* Throw a given person, or the first one, out of a vehicle toward a point */

T_person * launch_vehicle_person(int param_1,int param_2,short *param_3)

{
  short sVar1;
  ushort uVar2;
  short *psVar3;
  uint uVar4;
  int iVar5;
  uint uVar6;
  T_person *person;
  int iVar7;
  byte local_5;

  person = (T_person *)0x0;
  iVar5 = (int)unit_type_array_vehicle[*(byte *)(param_1 + 0x2b)].seats;
  if ('\0' < *(char *)(param_1 + 0x9e)) {
    if (param_2 == 0) {
      iVar7 = 0;
      if (0 < iVar5) {
        psVar3 = (short *)(param_1 + 0x7a);
        do {
          if (*psVar3 != 0) break;
          psVar3 = psVar3 + 1;
          iVar7 = iVar7 + 1;
        } while (iVar7 < iVar5);
      }
    }
    else {
      iVar7 = 0;
      if (0 < iVar5) {
        psVar3 = (short *)(param_1 + 0x7a);
        do {
          if (*psVar3 == *(short *)(param_2 + 0x24)) break;
          psVar3 = psVar3 + 1;
          iVar7 = iVar7 + 1;
        } while (iVar7 < iVar5);
      }
    }
    if (iVar7 < iVar5) {
      person = (T_person *)object_by_id[*(ushort *)(param_1 + 0x7a + iVar7 * 2)];
      person->vehicle = 0;
      uVar4 = person->flags4 & 0xfdffffff;
      person->flags4 = uVar4;
      person->flags4 = uVar4 | 0x400;
      person->flags4 = uVar4 | 0x1000400;
      uVar4 = (int)movement_types[person->physics].speed >> 2;
      if (uVar4 == 0) {
        uVar4 = 1;
      }
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
      sVar1 = movement_types[person->physics].speed + (short)(game_state.random % uVar4);
      person->speed = sVar1;
      if ((person->flags3 & 0x80000) != 0) {
        person->speed = sVar1 * 2;
      }
      uVar4 = (uint)(ushort)(*param_3 - person->x);
      uVar6 = (uint)(ushort)(param_3[1] - person->y);
      if (0x7fff < uVar4) {
        uVar4 = uVar4 - 0x10000;
      }
      if (0x7fff < uVar6) {
        uVar6 = uVar6 - 0x10000;
      }
      uVar2 = calc_angle(uVar4,-uVar6);
      clear_push_velocity((T_object *)person);
      add_velocity(&person->push_x,0xa0,uVar2 & 0x7ff);
      person->push_height = person->push_height + 0x3c;
      person_vehicle_event(person,'\x01');
      if (person->cargo == 0) {
        local_5 = *(byte *)(person_animation_rows + person->model + 0x3f);
        set_person_animation(person,(ushort)local_5);
        person->frame = 0;
        person->frame_time = (short)draw_types[person->draw_type].frame_count;
      }
      else {
        local_5 = *(byte *)(person_animation_rows + person->model + 0x24);
        set_person_animation(person,(ushort)local_5);
      }
      *(byte *)&person->assignment = (byte)person->assignment | 0x80;
      person->animation_turns =
           vstart_related[(short)person_animations[(uint)local_5 * 2]].frame_count *
           (draw_types[person->draw_type].step + 1);
      *(char *)(param_1 + 0x9e) = *(char *)(param_1 + 0x9e) + -1;
      *(undefined2 *)(param_1 + 0x7a + iVar7 * 2) = 0;
      *(uint *)(param_1 + 0x92) = *(uint *)(param_1 + 0x92) | 2;
      *(undefined1 *)(param_1 + 0xa0) = 2;
      *(sbyte *)(param_1 + 0xa1) = person->tribe;
      if ((*(char *)(param_1 + 0x9e) != '\0') && (iVar7 == 0)) {
        fill_driver_seat(param_1);
      }
    }
  }
  return person;
}
