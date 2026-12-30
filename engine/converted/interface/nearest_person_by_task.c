#include "../original.h"

// 004518c0
/* WARNING: Removing unreachable block (ram,0x004519fd) */
/* WARNING: Removing unreachable block (ram,0x00451a07) */
/* Nearest selectable person of a class and task group; within 6144 units in nearby mode */

T_person * nearest_person_by_task
                   (int param_1,uint param_2,int param_3,undefined4 *param_4,undefined4 param_5,
                   char param_6)

{
  undefined4 uVar1;
  T_person *person;
  bool bVar2;
  char cVar3;
  ushort uVar4;
  short sVar5;
  int iVar6;
  uint uVar7;
  uint uVar8;
  struct __attribute__((packed)) { short local_1c; short local_1a; int local_18; int local_14; int local_10; T_person * local_c; undefined4 local_8; undefined2 local_4; char tail[2]; } frame_1c;

  frame_1c.local_c = (T_person *)0x0;
  frame_1c.local_18 = param_1 * 0xc65 + 0x89d1c8;
  if ((game_state.tribes[param_1].flags & 0x80) == 0) {
    frame_1c.local_14 = 0xfffffff;
  }
  else {
    frame_1c.local_14 = isqrt(0x2400000);
  }
  frame_1c.local_10 = 1;
  do {
    if (frame_1c.local_c != (T_person *)0x0) {
      return frame_1c.local_c;
    }
    uVar1 = *param_4;
    frame_1c.local_4 = *(undefined2 *)(param_4 + 1);
    PART(frame_1c.local_8,0,2) = (ushort)uVar1;
    frame_1c.local_1c = ((ushort)frame_1c.local_8 & 0xfe00) + 0x100;
    PART(frame_1c.local_8,2,2) = (ushort)((uint)uVar1 >> 0x10);
    frame_1c.local_1a = (PART(frame_1c.local_8,2,2) & 0xfe00) + 0x100;
    frame_1c.local_8 = uVar1;
    for (person = *(T_person **)(frame_1c.local_18 + 0x881); person != (T_person *)0x0;
        person = (T_person *)person->next_in_list) {
      cVar3 = person_selectable(person,param_5);
      if ((cVar3 != '\0') && ((param_2 == 0 || (person->model == param_2)))) {
        bVar2 = false;
        iVar6 = classify_follower_task(person);
        if (param_3 == 1) {
          if ((person->selection_flags & 0x80) != 0) goto LAB_004519c7;
        }
        else if (((param_3 == 0) || (iVar6 == param_3)) &&
                ((param_6 != '\0' || ((person->selection_flags & 0x80) == 0)))) {
LAB_004519c7:
          bVar2 = true;
        }
        if (bVar2) {
          if (frame_1c.local_10 == 0) {
            uVar7 = (uint)(ushort)(person->x - frame_1c.local_1c);
            uVar8 = (uint)(ushort)(person->y - frame_1c.local_1a);
            if (0x7fff < uVar7) {
              uVar7 = uVar7 - 0x10000;
            }
            if (0x7fff < uVar8) {
              uVar8 = uVar8 - 0x10000;
            }
            uVar4 = calc_angle(uVar7,-uVar8);
            sVar5 = angle_distance(uVar4 & 0x7ff,*(short *)(frame_1c.local_18 + 0x32));
            bVar2 = true;
            if (0x238 < sVar5) {
              bVar2 = false;
            }
          }
          else {
            bVar2 = true;
          }
          if ((bVar2) &&
             (iVar6 = calc_distance_toroidal(&frame_1c.local_1c,(short *)&person->x), iVar6 < frame_1c.local_14)) {
            frame_1c.local_14 = iVar6;
            frame_1c.local_c = person;
          }
        }
      }
    }
    frame_1c.local_10 = frame_1c.local_10 + 1;
    if (1 < frame_1c.local_10) {
      return frame_1c.local_c;
    }
  } while( true );
}
