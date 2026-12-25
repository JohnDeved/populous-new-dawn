#include "../original.h"

// 004dada0
/* WARNING: Removing unreachable block (ram,0x004db1e7) */
/* WARNING: Removing unreachable block (ram,0x004db0bd) */
/* WARNING: Removing unreachable block (ram,0x004daeef) */
/* WARNING: Removing unreachable block (ram,0x004daef9) */
/* WARNING: Removing unreachable block (ram,0x004db0c7) */
/* WARNING: Removing unreachable block (ram,0x004db1f1) */
/* Circle the target and line up. Returns 1 when the dive may start */

byte angel_circle_target(T_person *person,T_person *person2)

{
  bool bVar1;
  bool bVar2;
  bool bVar3;
  byte bVar4;
  char cVar5;
  ushort uVar6;
  short sVar7;
  T_object *poVar8;
  uint uVar9;
  undefined4 uVar10;
  uint uVar11;
  bool bVar12;
  bool local_22;
  bool local_21;
  undefined1 local_1e;
  struct __attribute__((packed)) { ushort local_1c; ushort local_1a; undefined4 local_18; uint local_14; uint local_10; char tail[4]; } frame_1c;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  local_1e = 0;
  bVar3 = false;
  bVar2 = false;
  bVar1 = false;
  bVar12 = person2->model == 8;
  if ((person->assignment & 0x10) != 0) {
    person->route_step = 0;
    person->assignment = person->assignment & 0xffef;
    person->orders[7] = 0xc;
    if (bVar12) {
      person->timer = 0x80;
      bVar4 = person2->order_phase - 1;
    }
    else {
      person->timer = 0x20;
      uVar9 = game_state.random * 0x24a1 + 0x24df;
      uVar11 = uVar9 >> 0xd;
      game_state.random = uVar11 | uVar9 * 0x80000;
      bVar4 = (byte)uVar11 & 1;
      frame_1c.local_10 = game_state.random;
    }
    person->order_phase = bVar4;
  }
  if (bVar12) {
    frame_1c.local_18 = 0xc00;
    person->anchor_y = person2->height;
  }
  else {
    person->anchor_y = person2->support_height + person2->height + 0x10;
    poVar8 = building_at_person((T_object *)person2,'\x04');
    if (poVar8 == (T_object *)0x0) {
      frame_1c.local_18 = 0x500;
      person->anchor_y = person->anchor_y + 0x30c;
    }
    else {
      frame_1c.local_18 = 0xa00;
      person->anchor_y = person->anchor_y + 0x249;
    }
  }
  local_22 = (int)person->height < (short)person->anchor_y + -0x10;
  local_21 = !local_22;
  if ((bVar12) && (local_21)) {
    bVar1 = true;
  }
  if (bVar1) {
    if ((person2->flags2 & 0x80000) == 0) {
      sVar7 = person2->speed;
      person->anchor_x = 0x3c;
      bVar3 = true;
      local_21 = true;
      if (0x1f < sVar7) {
        person->anchor_x = 0x6e;
      }
      uVar11 = (uint)(ushort)(person->x - person2->x);
      uVar9 = (uint)(ushort)(person->y - person2->y);
      if (0x7fff < uVar11) {
        uVar11 = uVar11 - 0x10000;
      }
      if (0x7fff < uVar9) {
        uVar9 = uVar9 - 0x10000;
      }
      uVar6 = calc_angle(uVar11,-uVar9);
      frame_8.local_8.x = person2->x;
      frame_8.local_8.y = person2->y;
      frame_8.local_8.height = person2->height;
      move_by_angle(&frame_8.local_8,(-(ushort)(person->order_phase == 0) & 0xff90) + 0x38 + (uVar6 & 0x7ff)
                             & 0x7ff,(short)frame_1c.local_18);
      frame_1c.local_1c = frame_8.local_8.x;
      frame_1c.local_1a = frame_8.local_8.y;
      set_direct_person_destination(person,(uint *)&frame_1c.local_1c);
      uVar11 = (int)(short)person->goal_x - (int)(short)person->x;
      uVar9 = (int)uVar11 >> 0x1f;
      if (((int)((uVar11 ^ uVar9) - uVar9) < 0x438) &&
         (uVar11 = (int)(short)person->goal_y - (int)(short)person->y, uVar9 = (int)uVar11 >> 0x1f,
         (int)((uVar11 ^ uVar9) - uVar9) < 0x438)) {
        bVar2 = true;
        uVar9 = game_state.random * 0x24a1 + 0x24df;
        uVar11 = uVar9 >> 0xd;
        frame_1c.local_14 = uVar11 | uVar9 * 0x80000;
        game_state.random = frame_1c.local_14;
        if (((byte)uVar11 & 0xf) == 1) {
          person->orders[5] = 3;
        }
      }
    }
    goto LAB_004db1cb;
  }
  uVar11 = (uint)(ushort)(person2->x - person->x);
  uVar9 = (uint)(ushort)(person2->y - person->y);
  if (0x7fff < uVar11) {
    uVar11 = uVar11 - 0x10000;
  }
  if (0x7fff < uVar9) {
    uVar9 = uVar9 - 0x10000;
  }
  uVar6 = calc_angle(uVar11,-uVar9);
  frame_8.local_8.height = person2->height;
  frame_8.local_8.x = person2->x;
  frame_8.local_8.y = person2->y;
  move_by_angle(&frame_8.local_8,uVar6 & 0x7ff,-(short)frame_1c.local_18);
  local_22 = person->timer != 0 || local_22;
  if ((int)person->height < (short)person->anchor_y + -0x20) {
    local_21 = false;
    local_22 = true;
  }
  if (local_22) {
LAB_004dafab:
    uVar6 = (uVar6 & 0x7ff) + 0x400 & 0x7ff;
    if (person->order_phase == 0) {
      uVar6 = uVar6 - 0x38;
    }
    else {
      uVar6 = uVar6 + 0x38;
    }
    frame_8.local_8.x = person2->x;
    frame_8.local_8.y = person2->y;
    frame_8.local_8.height = person2->height;
    move_by_angle(&frame_8.local_8,uVar6 & 0x7ff,(short)frame_1c.local_18);
  }
  else {
    cVar5 = angel_path_clear((T_object *)person,(T_object *)person2);
    bVar1 = false;
    if ((cVar5 == '\0') && (bVar1 = true, person->timer < 4)) {
      person->timer = 4;
    }
    if (bVar1) goto LAB_004dafab;
    bVar3 = true;
  }
  frame_1c.local_1c = frame_8.local_8.x;
  frame_1c.local_1a = frame_8.local_8.y;
  set_direct_person_destination(person,(uint *)&frame_1c.local_1c);
  uVar11 = (int)(short)person->goal_x - (int)(short)person->x;
  uVar9 = (int)uVar11 >> 0x1f;
  if (((int)((uVar11 ^ uVar9) - uVar9) < 0x70) &&
     (uVar11 = (int)(short)person->goal_y - (int)(short)person->y, uVar9 = (int)uVar11 >> 0x1f,
     (int)((uVar11 ^ uVar9) - uVar9) < 0x70)) {
    bVar2 = true;
    person->anchor_x = 0;
    person->speed = person->speed >> 2;
  }
  else if (person2->speed == 0) {
    person->anchor_x = 0x3c;
  }
  else {
    person->anchor_x = 0x6e;
  }
LAB_004db1cb:
  uVar11 = (uint)(ushort)(person2->x - person->x);
  uVar9 = (uint)(ushort)(person2->y - person->y);
  if (0x7fff < uVar11) {
    uVar11 = uVar11 - 0x10000;
  }
  if (0x7fff < uVar9) {
    uVar9 = uVar9 - 0x10000;
  }
  uVar6 = calc_angle(uVar11,-uVar9);
  person->heading = uVar6 & 0x7ff;
  uVar10 = turn_angle_toward(person->angle,uVar6 & 0x7ff,0x70);
  person->angle = (ushort)uVar10;
  sVar7 = person->timer;
  if (sVar7 != 0) {
    sVar7 = sVar7 + -1;
    person->timer = sVar7;
  }
  if ((((bVar2) && (bVar3)) && (local_21)) && (person->timer == 0)) {
    local_1e = 1;
  }
  return CONCAT31((int3)(CONCAT22((short)((uint)uVar10 >> 0x10),sVar7) >> 8),local_1e);
}
