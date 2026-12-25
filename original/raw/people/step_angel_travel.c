#include "../original.h"

// 004dd7a0
/* WARNING: Removing unreachable block (ram,0x004dd7e0) */
/* WARNING: Removing unreachable block (ram,0x004dd7ea) */
/* Fly toward the goal along the lowest ground */

byte step_angel_travel(T_person *person)

{
  bool bVar1;
  ushort uVar2;
  short sVar3;
  uint uVar4;
  uint uVar5;
  int iVar6;
  uint uVar7;
  int iVar8;
  undefined1 local_29;
  struct __attribute__((packed)) { ushort local_28; ushort uStack_26; undefined2 local_24; undefined2 uStack_22; uint local_20; uint local_1c; uint local_18; uint local_14; int local_10; ushort local_c[2]; T_position local_8; char tail[2]; } frame_28;

  local_29 = 0;
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    uVar7 = (uint)(ushort)(person->goal_x - person->x);
    uVar4 = (uint)(ushort)(person->goal_y - person->y);
    if (0x7fff < uVar7) {
      uVar7 = uVar7 - 0x10000;
    }
    if (0x7fff < uVar4) {
      uVar4 = uVar4 - 0x10000;
    }
    uVar2 = calc_angle(uVar7,-uVar4);
    iVar8 = 0xfffffff;
    frame_28.local_14 = uVar2 & 0x7ff;
    iVar6 = 0;
    frame_28.local_10 = 8;
    uVar7 = frame_28.local_14 - 0xe3;
    do {
      measure_ground_ahead((T_object *)person,(ushort)(uVar7 & 0x7ff),(int *)&frame_28.local_24,frame_28.local_c);
      if (CONCAT22(frame_28.uStack_22,frame_28.local_24) <= iVar8) {
        bVar1 = true;
        if (CONCAT22(frame_28.uStack_22,frame_28.local_24) == iVar8) {
          uVar5 = game_state.random * 0x24a1 + 0x24df;
          uVar4 = uVar5 >> 0xd;
          game_state.random = uVar4 | uVar5 * 0x80000;
          bVar1 = (uVar4 & 0xf) == 0;
          frame_28.local_18 = game_state.random;
        }
        if (bVar1) {
          iVar8 = CONCAT22(frame_28.uStack_22,frame_28.local_24);
          frame_28.local_28 = frame_28.local_c[0];
          frame_28.uStack_26 = frame_28.local_c[1];
        }
      }
      if (iVar6 < CONCAT22(frame_28.uStack_22,frame_28.local_24)) {
        iVar6 = CONCAT22(frame_28.uStack_22,frame_28.local_24);
      }
      uVar7 = (uVar7 & 0x7ff) + 0x38;
      frame_28.local_10 = frame_28.local_10 + -1;
    } while (frame_28.local_10 != 0);
    if (iVar6 == iVar8) {
      uVar7 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar7 >> 0xd | uVar7 * 0x80000;
      frame_28.local_8.x = person->x;
      frame_28.local_8.y = person->y;
      frame_28.local_8.height = 0;
      frame_28.local_1c = game_state.random;
      move_by_angle(&frame_28.local_8,((short)frame_28.local_14 + (short)(game_state.random % 0x1c7)) - 0xe3U & 0x7ff,
                    0x600);
      frame_28.local_28 = frame_28.local_8.x;
      frame_28.uStack_26 = frame_28.local_8.y;
    }
    person->route_step = 2;
    person->anchor_x = 0x68;
    person->speed = 0x11;
    uVar4 = game_state.random * 0x24a1 + 0x24df;
    uVar7 = uVar4 >> 0xd;
    game_state.random = uVar7 | uVar4 * 0x80000;
    frame_28.local_20 = game_state.random;
    sVar3 = height_of_thing_at(CONCAT22(frame_28.uStack_26,frame_28.local_28),CONCAT22(frame_28.local_24,frame_28.uStack_26));
    person->anchor_y = sVar3 + ((ushort)uVar7 & 0xff) + 300;
    person->waypoint_x = frame_28.local_28;
    person->waypoint_y = frame_28.uStack_26;
    set_formation_destination(person,&frame_28.local_28);
  }
  uVar7 = (int)(short)person->waypoint_x - (int)(short)person->x;
  uVar4 = (int)uVar7 >> 0x1f;
  iVar8 = (uVar7 ^ uVar4) - uVar4;
  if ((iVar8 < 0x138) &&
     (uVar7 = (int)(short)person->waypoint_y - (int)(short)person->y, uVar4 = (int)uVar7 >> 0x1f,
     iVar8 = (uVar7 ^ uVar4) - uVar4, iVar8 < 0x138)) {
    local_29 = 1;
  }
  return CONCAT31((int3)((uint)iVar8 >> 8),local_29);
}
