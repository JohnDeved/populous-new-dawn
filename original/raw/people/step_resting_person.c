#include "../original.h"

// 004d73e0
/* WARNING: Removing unreachable block (ram,0x004d7c2c) */
/* WARNING: Removing unreachable block (ram,0x004d7c36) */
/* Rest: gestures, look for work, join a circle */

byte step_resting_person(T_person *person)

{
  byte bVar1;
  T_person *ppVar2;
  bool bVar3;
  bool bVar4;
  char cVar5;
  short sVar6;
  int iVar7;
  uint uVar8;
  short *psVar9;
  T_object *poVar10;
  ushort uVar11;
  ushort uVar12;
  uint uVar13;
  byte local_2d;
  ushort local_2c;
  ushort local_2a;
  ushort local_28;
  ushort local_26;
  struct __attribute__((packed)) { ushort local_20; ushort local_1e; uint local_1c; char tail[8]; } frame_20;
  struct __attribute__((packed)) { short local_10; short local_e; short local_c; short local_a; T_position local_8; char tail[2]; } frame_10;

  bVar4 = false;
  local_2d = 0;
  iVar7 = person_task_2(person);
  if ((iVar7 == 0) && ((person->flags4 & 0x800) == 0)) {
    person->idle_turns = person->idle_turns + 1;
  }
  if ((person->flags2 & 0x2004) != 0) {
    cVar5 = points_within_box(&person->x,0x38,&person->goal_x,0x200);
    if (cVar5 != '\0') {
      return 0;
    }
    return person->previous_state;
  }
  if (person->substate == 0) {
    if (((person->resting_slot & 0xf) == 0) ||
       (cVar5 = resting_slot_available(person,&person->resting_cell), cVar5 == '\0')) {
      cVar5 = find_resting_slot(person);
      if (cVar5 == '\0') {
        local_2d = 1;
      }
      else {
        resting_slot_position(&person->resting_cell,&frame_10.local_c);
        uVar8 = (int)frame_10.local_c - (int)(short)person->x;
        uVar13 = (int)uVar8 >> 0x1f;
        if ((0x2f < (int)((uVar8 ^ uVar13) - uVar13)) ||
           (uVar8 = (int)frame_10.local_a - (int)(short)person->y, uVar13 = (int)uVar8 >> 0x1f, bVar3 = true,
           0x2f < (int)((uVar8 ^ uVar13) - uVar13))) {
          bVar3 = false;
        }
        if (bVar3) {
          person->substate = 3;
        }
        else {
          person->substate = 1;
        }
      }
    }
    else {
      person->substate = 1;
    }
  }
  if (person->substate == 1) {
    uVar8 = person->flags2;
    person->substate = 2;
    person->flags2 = uVar8 | 0x200000;
    person->flags2 = uVar8 | 0x200200;
    draw_walk_speed(person);
    set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
    local_26 = person->resting_cell & 0xfefe;
    bVar1 = person->resting_slot;
    psVar9 = resting_circles[6];
    if ((bVar1 & 0xf0) != 0) {
      psVar9 = resting_circles[bVar1 >> 4];
    }
    frame_20.local_20 = ((person->resting_cell & 0xfe) + 1) * 0x100 + psVar9[(uint)(bVar1 & 0xf) * 2];
    frame_20.local_1e = ((local_26 >> 8) + 1) * 0x100 + (psVar9 + (uint)(bVar1 & 0xf) * 2)[1];
    uVar8 = (int)(short)frame_20.local_20 - (int)(short)person->x;
    uVar13 = (int)uVar8 >> 0x1f;
    if (((int)((uVar8 ^ uVar13) - uVar13) < 0xd8) &&
       (uVar8 = (int)(short)frame_20.local_1e - (int)(short)person->y, uVar13 = (int)uVar8 >> 0x1f,
       (int)((uVar8 ^ uVar13) - uVar13) < 0xd8)) {
      person->flags2 = person->flags2 | 0x20;
    }
    else {
      person->flags2 = person->flags2 & 0xffffffdf;
    }
    set_direct_person_destination(person,(uint *)&frame_20.local_20);
LAB_004d75b9:
    bVar4 = true;
    cVar5 = resting_slot_available(person,&person->resting_cell);
    if (cVar5 == '\0') {
      person->substate = 0;
    }
    else {
      resting_slot_position(&person->resting_cell,&frame_10.local_10);
      uVar8 = (int)frame_10.local_10 - (int)(short)person->x;
      uVar13 = (int)uVar8 >> 0x1f;
      if ((0x2f < (int)((uVar8 ^ uVar13) - uVar13)) ||
         (uVar8 = (int)frame_10.local_e - (int)(short)person->y, uVar13 = (int)uVar8 >> 0x1f, bVar3 = true,
         0x2f < (int)((uVar8 ^ uVar13) - uVar13))) {
        bVar3 = false;
      }
      if (bVar3) {
        person->substate = 3;
      }
    }
    if (person->substate != 2) {
      uVar12 = person->heading;
      uVar8 = person->flags2;
      if ((uVar8 & 0x80) != 0) {
        person->turn_x = uVar12;
      }
      person->heading = uVar12;
      if ((uVar8 & 0x8000) != 0) {
        uVar12 = uVar12 + 0x400 & 0x7ff;
      }
      person->angle = uVar12;
      person->flags2 = uVar8 & 0xffffffdf;
      person->flags2 = uVar8 & 0xffdfffdf;
      person->flags2 = uVar8 & 0xffdffddf;
    }
  }
  else if (person->substate == 2) goto LAB_004d75b9;
  switch(person->substate) {
  case 3:
    bVar1 = person->resting_slot;
    uVar12 = person->resting_cell;
    person->substate = 4;
    person->timer = 10;
    local_28 = uVar12 & 0xfefe;
    psVar9 = resting_circles[6];
    if ((bVar1 & 0xf0) != 0) {
      psVar9 = resting_circles[bVar1 >> 4];
    }
    frame_20.local_20 = ((uVar12 & 0xfe) + 1) * 0x100 + psVar9[(uint)(bVar1 & 0xf) * 2];
    frame_20.local_1e = ((local_28 >> 8) + 1) * 0x100 + (psVar9 + (uint)(bVar1 & 0xf) * 2)[1];
    frame_10.local_8.x = frame_20.local_20;
    frame_10.local_8.y = frame_20.local_1e;
    iVar7 = calc_point_height(frame_20.local_20,frame_20.local_1e);
    frame_10.local_8.height = (short)iVar7;
    move_object((T_object *)person,&frame_10.local_8);
    person->speed = 0;
    person->flags4 = person->flags4 & 0xfffffbff;
    set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
    if (0x10 < (person->resting_slot & 0xf0)) {
      uVar12 = person->resting_cell;
      local_2a = uVar12 & 0xfefe;
      psVar9 = resting_circles[6];
      if ((person->resting_slot & 0xf0) != 0) {
        psVar9 = resting_circles[person->resting_slot >> 4];
      }
      frame_20.local_20 = ((uVar12 & 0xfe) + 1) * 0x100 + *psVar9;
      frame_20.local_1e = ((local_2a >> 8) + 1) * 0x100 + psVar9[1];
      set_direct_person_destination(person,(uint *)&frame_20.local_20);
      uVar12 = person->heading;
      if ((person->flags2 & 0x80) != 0) {
        person->turn_x = uVar12;
      }
      person->heading = uVar12;
      if ((person->flags2 & 0x8000) != 0) {
        uVar12 = uVar12 + 0x400 & 0x7ff;
      }
      person->angle = uVar12;
    }
  case 4:
    sVar6 = person->timer + -1;
    person->timer = sVar6;
    bVar4 = true;
    if (sVar6 == 0) {
      person->flags2 = person->flags2 | 0x40000000;
      iVar7 = (int)person->cargo;
      person->substate = 5;
      if (iVar7 != 0) {
        if (0 < iVar7) {
          do {
            poVar10 = create_object(5,0xb,0xff,(T_position *)&person->x);
            if (poVar10 == (T_object *)0x0) break;
            iVar7 = iVar7 + -100;
            play_sound(person,0xb,0);
          } while (0 < iVar7);
        }
        if (iVar7 < 0) {
          iVar7 = 0;
        }
        person->cargo = (short)iVar7;
      }
      refresh_person_animation(person);
      rebuild_resting_slots(person->resting_cell);
      bVar4 = true;
    }
    break;
  case 5:
    bVar4 = true;
    uVar8 = person->flags2;
    if ((uVar8 & 0x40000000) != 0) {
      person->flags2 = uVar8 & 0xbfffffff;
      uVar12 = (person->cargo == 0) - 1 & 4;
      if (((uVar8 & 0x80000) != 0) && (uVar12 = 0xc, (person->flags4 & 0x400) == 0)) {
        uVar12 = 2;
        person->flags2 = uVar8 & 0xbfff7fff;
      }
      set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar12 * 9]);
    }
    if ((person->counter & 0x1f) == 0) {
      uVar13 = game_state.random * 0x24a1 + 0x24df;
      uVar8 = uVar13 >> 0xd;
      game_state.random = uVar8 | uVar13 * 0x80000;
      if (0x12 < ((byte)uVar8 & 0x1f)) {
        person->substate = 6;
        person->flags2 = person->flags2 | 0x40000000;
      }
      uVar13 = game_state.random * 0x24a1 + 0x24df;
      uVar8 = uVar13 >> 0xd;
      game_state.random = uVar8 | uVar13 * 0x80000;
      if (0x3c < ((byte)uVar8 & 0x3f)) {
        person->substate = 10;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    break;
  case 6:
    person->substate = 7;
    uVar8 = game_state.random * 0x24a1 + 0x24df;
    frame_20.local_1c = uVar8 >> 0xd | uVar8 * 0x80000;
    uVar11 = (short)((ulonglong)frame_20.local_1c % 0x1c) + 4;
    game_state.random = frame_20.local_1c;
    person->timer = uVar11;
    uVar12 = person->heading;
    release_route((T_object *)person);
    person->turn_x = uVar12 + (-(ushort)((uVar11 & 1) == 0) & 64000) + 0x300 & 0x7ff;
    uVar8 = person->flags2;
    person->flags2 = uVar8 | 0x80;
    person->flags2 = uVar8 | 0x1080;
    person->flags2 = uVar8 | 0x201080;
  case 7:
    sVar6 = person->timer + -1;
    person->timer = sVar6;
    bVar4 = true;
    if (sVar6 == 0) {
      person->substate = 5;
      person->flags2 = person->flags2 | 0x40000000;
      local_2c = person->resting_cell & 0xfefe;
      psVar9 = resting_circles[6];
      if ((person->resting_slot & 0xf0) != 0) {
        psVar9 = resting_circles[person->resting_slot >> 4];
      }
      frame_20.local_20 = ((person->resting_cell & 0xfe) + 1) * 0x100 + *psVar9;
      frame_20.local_1e = ((local_2c >> 8) + 1) * 0x100 + psVar9[1];
      set_direct_person_destination(person,(uint *)&frame_20.local_20);
      person->flags2 = person->flags2 & 0xffdfffff;
    }
    break;
  case 8:
    uVar8 = person->flags2;
    if ((uVar8 & 0x40000000) != 0) {
      person->speed = 0;
      person->flags2 = uVar8 & 0xbfffffff;
      uVar12 = (person->cargo == 0) - 1 & 4;
      if (((uVar8 & 0x80000) != 0) && (uVar12 = 0xc, (person->flags4 & 0x400) == 0)) {
        uVar12 = 2;
        person->flags2 = uVar8 & 0xbfff7fff;
      }
      set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar12 * 9]);
      iVar7 = (int)person->cargo;
      if (iVar7 != 0) {
        if (0 < iVar7) {
          do {
            poVar10 = create_object(5,0xb,0xff,(T_position *)&person->x);
            if (poVar10 == (T_object *)0x0) break;
            iVar7 = iVar7 + -100;
            play_sound(person,0xb,0);
          } while (0 < iVar7);
        }
        if (iVar7 < 0) {
          iVar7 = 0;
        }
        person->cargo = (short)iVar7;
      }
    }
    break;
  case 9:
    if ((person->flags2 & 0x40000000) != 0) {
      person->timer = 0x20;
      person->animation_mode = 1;
      person->flags2 = person->flags2 & 0xbfffffff;
      *(byte *)&person->assignment = (byte)person->assignment | 0x10;
      set_person_animation(person,person_animation_rows[person->model + 0x1b]);
    }
    step_paused_animation(person);
    if (((person->counter & 3) == 0) &&
       (ppVar2 = game_state.tribes[person->tribe].shaman, ppVar2 != (T_person *)0x0)) {
      uVar8 = (uint)(ushort)(ppVar2->x - person->x);
      uVar13 = (uint)(ushort)(ppVar2->y - person->y);
      if (0x7fff < uVar8) {
        uVar8 = uVar8 - 0x10000;
      }
      if (0x7fff < uVar13) {
        uVar13 = uVar13 - 0x10000;
      }
      uVar12 = calc_angle(uVar8,-uVar13);
      release_route((T_object *)person);
      person->turn_x = uVar12 & 0x7ff;
      uVar8 = person->flags2;
      person->flags2 = uVar8 | 0x80;
      person->flags2 = uVar8 | 0x1080;
    }
    psVar9 = &person->timer;
    *psVar9 = *psVar9 + -1;
    if (*psVar9 == 0) {
      bVar3 = true;
      ppVar2 = game_state.tribes[person->tribe].shaman;
      if (((ppVar2 != (T_person *)0x0) &&
          (uVar8 = (int)(short)ppVar2->x - (int)(short)person->x, uVar13 = (int)uVar8 >> 0x1f,
          (int)((uVar8 ^ uVar13) - uVar13) < 0x938)) &&
         (uVar8 = (int)(short)ppVar2->y - (int)(short)person->y, uVar13 = (int)uVar8 >> 0x1f,
         (int)((uVar8 ^ uVar13) - uVar13) < 0x938)) {
        bVar3 = false;
      }
      if (bVar3) {
        person->substate = 5;
        person->flags2 = person->flags2 | 0x40000000;
        refresh_person_animation(person);
      }
      else {
        person->timer = 0x20;
      }
    }
    break;
  case 10:
    if ((person->flags2 & 0x40000000) != 0) {
      person->flags2 = person->flags2 & 0xbfffffff;
      bVar1 = person->model;
      if (bVar1 == 2) {
        sVar6 = 0xa1;
LAB_004d7d63:
        set_person_animation(person,sVar6);
        person->timer = 1;
      }
      else if (bVar1 == 3) {
        if ((person->resting_slot & 0xf0) < 0x11) {
          sVar6 = 0xa2;
          goto LAB_004d7d63;
        }
      }
      else if (bVar1 == 6) {
        if ((person->resting_slot & 0xf0) < 0x11) {
          sVar6 = 0xa3;
          goto LAB_004d7d63;
        }
      }
      else {
        person->timer = 0;
      }
      if (person->timer != 0) {
        person->timer =
             (draw_types[person->draw_type].step + 1) *
             (ushort)vstart_related[(short)person_animations[0x142]].frame_count + 1;
      }
    }
    sVar6 = person->timer + -1;
    person->timer = sVar6;
    if (sVar6 < 1) {
      person->flags2 = person->flags2 | 0x40000000;
      person->timer = 0;
      person->substate = 5;
    }
    else if ((person->frame_time == 0) &&
            ((int)(vstart_related[(short)person->sprite].frame_count - 1) <=
             (int)(uint)person->frame)) {
      uVar12 = (person->cargo == 0) - 1 & 4;
      if (((person->flags2 & 0x80000) != 0) && (uVar12 = 0xc, (person->flags4 & 0x400) == 0)) {
        uVar12 = 2;
        person->flags2 = person->flags2 & 0xffff7fff;
      }
      set_person_animation(person,person_animation_rows[(uint)person->model + (short)uVar12 * 9]);
    }
  }
  if (((bVar4) && ((person->counter & 3) == 0)) && ((person->assignment & 2) != 0)) {
    person->substate = 1;
    person->assignment = person->assignment & 0xfffd;
  }
  return local_2d;
}
