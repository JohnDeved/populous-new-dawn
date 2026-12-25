#include "../original.h"

// 004e2870
/* WARNING: Removing unreachable block (ram,0x004e2d84) */
/* WARNING: Removing unreachable block (ram,0x004e2d8e) */
/* WARNING: Removing unreachable block (ram,0x004e2a6a) */
/* WARNING: Removing unreachable block (ram,0x004e2a74) */
/* State 42 */

byte step_imprisoned_shaman(T_person *person)

{
  undefined2 uVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  T_object *poVar4;
  undefined2 uVar5;
  undefined2 uVar6;
  undefined2 uVar7;
  bool bVar8;
  byte bVar9;
  char cVar10;
  ushort uVar11;
  short sVar12;
  ushort uVar13;
  short sVar14;
  undefined4 uVar15;
  undefined2 uVar19;
  undefined2 extraout_var;
  uint uVar16;
  int iVar17;
  uint uVar18;
  T_object *poVar20;
  ushort local_26;
  struct __attribute__((packed)) { undefined4 local_24; uint local_20; uint local_1c; char gap_14[4]; uint local_14; uint local_10; char gap_8[4]; T_position local_8; char tail[2]; } frame_24;

  bVar8 = false;
  bVar9 = person->substate;
  uVar18 = (uint)bVar9;
  if ((bVar9 < 4) || (5 < bVar9)) {
    poVar20 = (T_object *)0x0;
    if ((person->work_target != 0) &&
       ((poVar4 = object_by_id[person->work_target], (poVar4->flags2 & 1) == 0 &&
        (poVar4->class != 0)))) {
      poVar20 = poVar4;
    }
    if (poVar20 == (T_object *)0x0) {
      person->substate = 4;
      person->flags2 = person->flags2 | 0x40000000;
    }
    else {
      uVar13 = *(ushort *)&poVar20->field_0x9c;
      switch(uVar18) {
      case 0:
        uVar18 = person->flags2;
        if ((uVar18 & 0x40000000) != 0) {
          person->speed = 0;
          person->flags2 = uVar18 & 0xbfffffff;
          set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
          uVar16 = game_state.random * 0x24a1 + 0x24df;
          uVar18 = uVar16 >> 0xd;
          uVar16 = uVar16 * 0x80000;
          game_state.random = uVar18 | uVar16;
          uVar18 = uVar18 & 0xffff001f;
          sVar14 = (short)uVar18 + 0x10;
          uVar18 = CONCAT22((ushort)(uVar18 >> 0x10) | (ushort)(uVar16 >> 0x10),sVar14);
          person->timer = sVar14;
        }
        sVar14 = person->timer + -1;
        uVar18 = CONCAT22((short)(uVar18 >> 0x10),sVar14);
        person->timer = sVar14;
        if (sVar14 < 1) {
          person->flags2 = person->flags2 | 0x40000000;
          uVar18 = CONCAT31((int3)(uVar18 >> 8),-((uVar13 & 2) == 0)) & 0xfffffffe;
          bVar9 = (char)uVar18 + 3;
          uVar18 = CONCAT31((int3)(uVar18 >> 8),bVar9);
          person->substate = bVar9;
        }
        break;
      case 1:
        cVar10 = '\0';
        if ((person->flags2 & 0x40000000) == 0) {
          uVar15 = points_within_box(&person->x,6,&person->goal_x,6);
          if ((char)uVar15 != '\0') {
            cVar10 = '\x01';
          }
        }
        else {
          person->flags2 = person->flags2 & 0xbfffffff;
          draw_walk_speed(person);
          set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
          cVar10 = '\x02';
          person->speed =
               (short)((int)((int)person->speed + ((int)person->speed >> 0x1f & 3U)) >> 2);
          uVar16 = game_state.random * 0x24a1 + 0x24df;
          uVar18 = uVar16 >> 0xd;
          uVar16 = uVar16 * 0x80000;
          frame_24.local_10 = uVar18 | uVar16;
          uVar18 = uVar18 & 0xffff007f;
          sVar14 = (short)uVar18 + 0x40;
          uVar15 = CONCAT22((ushort)(uVar18 >> 0x10) | (ushort)(uVar16 >> 0x10),sVar14);
          game_state.random = frame_24.local_10;
          person->timer = sVar14;
        }
        uVar19 = (undefined2)((uint)uVar15 >> 0x10);
        if (cVar10 != '\0') {
          uVar1 = poVar20->x;
          uVar5 = poVar20->y;
          PART(frame_24.local_24,0,2) = (uVar1 & 0xfe00) + 0x100;
          PART(frame_24.local_24,2,2) = (uVar5 & 0xfe00) + 0x100;
          if (cVar10 == '\x01') {
            uVar18 = (uint)(ushort)((ushort)frame_24.local_24 - person->x);
            uVar16 = (uint)(ushort)(PART(frame_24.local_24,2,2) - person->y);
            if (0x7fff < uVar18) {
              uVar18 = uVar18 - 0x10000;
            }
            if (0x7fff < uVar16) {
              uVar16 = uVar16 - 0x10000;
            }
            uVar11 = calc_angle(uVar18,-uVar16);
            uVar18 = (uint)uVar11;
          }
          else {
            uVar18 = game_state.random * 0x24a1 + 0x24df;
            uVar18 = uVar18 >> 0xd | uVar18 * 0x80000;
            game_state.random = uVar18;
            frame_24.local_14 = uVar18;
          }
          frame_24.local_8.height = 0;
          frame_24.local_8.x = (ushort)frame_24.local_24;
          frame_24.local_8.y = PART(frame_24.local_24,2,2);
          move_by_angle(&frame_24.local_8,(ushort)uVar18 & 0x7ff,
                        unit_type_array_building[0x13].workshop_radius);
          frame_24.local_24 = CONCAT22(frame_24.local_8.y,frame_24.local_8.x);
          set_direct_person_destination(person,&frame_24.local_24);
          uVar19 = extraout_var;
        }
        sVar14 = person->timer + -1;
        uVar18 = CONCAT22(uVar19,sVar14);
        person->timer = sVar14;
        if ((sVar14 < 1) || ((uVar13 & 2) != 0)) {
          person->flags2 = person->flags2 | 0x40000000;
          bVar9 = 3 - ((uVar13 & 2) == 0);
          uVar18 = CONCAT31((int3)(uVar18 >> 8),bVar9);
          person->substate = bVar9;
        }
        break;
      case 2:
        uVar18 = person->flags2;
        if ((uVar18 & 0x40000000) != 0) {
          person->speed = 0;
          person->flags2 = uVar18 & 0xbfffffff;
          set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
          uVar16 = game_state.random * 0x24a1 + 0x24df;
          uVar18 = uVar16 >> 0xd;
          uVar16 = uVar16 * 0x80000;
          game_state.random = uVar18 | uVar16;
          uVar18 = uVar18 & 0xffff001f;
          sVar14 = (short)uVar18 + 0x10;
          uVar18 = CONCAT22((ushort)(uVar18 >> 0x10) | (ushort)(uVar16 >> 0x10),sVar14);
          person->timer = sVar14;
        }
        sVar14 = person->timer + -1;
        uVar18 = CONCAT22((short)(uVar18 >> 0x10),sVar14);
        person->timer = sVar14;
        if (sVar14 < 1) {
          person->substate = 3;
          person->flags2 = person->flags2 | 0x40000000;
        }
        break;
      case 3:
        if ((person->flags2 & 0x40000000) != 0) {
          person->flags2 = person->flags2 & 0xbfffffff;
          uVar2 = poVar20->x;
          uVar6 = poVar20->y;
          PART(frame_24.local_24,0,2) = (uVar2 & 0xfe00) + 0x100;
          PART(frame_24.local_24,2,2) = (uVar6 & 0xfe00) + 0x100;
          draw_walk_speed(person);
          set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
          iVar17 = person->speed * 0xd;
          frame_24.local_8.y = PART(frame_24.local_24,2,2);
          person->speed = (short)((int)(iVar17 + (iVar17 >> 0x1f & 7U)) >> 3);
          frame_24.local_8.x = (ushort)frame_24.local_24;
          frame_24.local_8.height = 0;
          uVar16 = game_state.random * 0x24a1 + 0x24df;
          uVar18 = uVar16 >> 0xd;
          game_state.random = uVar18 | uVar16 * 0x80000;
          frame_24.local_1c = game_state.random;
          move_by_angle(&frame_24.local_8,(ushort)((uVar18 & 3) << 9),
                        unit_type_array_building[0x13].site_radius);
          frame_24.local_24 = CONCAT22(frame_24.local_8.y,frame_24.local_8.x);
          set_direct_person_destination(person,&frame_24.local_24);
        }
        uVar16 = (int)(short)person->goal_x - (int)(short)person->x;
        uVar18 = (int)uVar16 >> 0x1f;
        uVar18 = (uVar16 ^ uVar18) - uVar18;
        if ((0xb < (int)uVar18) ||
           (uVar18 = (int)(short)person->goal_y - (int)(short)person->y,
           uVar16 = (int)uVar18 >> 0x1f, iVar17 = (uVar18 ^ uVar16) - uVar16,
           uVar18 = CONCAT31((int3)((uint)iVar17 >> 8),1), 0xb < iVar17)) {
          uVar18 = uVar18 & 0xffffff00;
        }
        if ((char)uVar18 != '\0') {
          person->flags2 = person->flags2 | 0x40000000;
          person->substate = ((uVar13 & 2) == 0) - 1U & 2;
          uVar3 = poVar20->x;
          uVar7 = poVar20->y;
          sVar14 = (uVar3 & 0xfe00) + 0x100;
          sVar12 = (uVar7 & 0xfe00) + 0x100;
          uVar18 = (uint)(ushort)(person->x - sVar14);
          frame_24.local_24 = CONCAT22(sVar12,sVar14);
          uVar16 = (uint)(ushort)(person->y - sVar12);
          if (0x7fff < uVar18) {
            uVar18 = uVar18 - 0x10000;
          }
          if (0x7fff < uVar16) {
            uVar16 = uVar16 - 0x10000;
          }
          uVar13 = calc_angle(uVar18,-uVar16);
          release_route((T_object *)person);
          person->turn_x = uVar13 & 0x7ff;
          person->speed = 0;
          uVar18 = person->flags2;
          person->flags2 = uVar18 | 0x80;
          person->flags2 = uVar18 | 0x1080;
          set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
        }
      }
    }
  }
  else {
    if (uVar18 == 4) {
      if ((person->flags2 & 0x40000000) != 0) {
        person->flags2 = person->flags2 & 0xbfffffff;
        draw_walk_speed(person);
        set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
        local_26 = person->target & 0xfefe;
        frame_24.local_24 = CONCAT22(((local_26 >> 8) + 1) * 0x100,((person->target & 0xfe) + 1) * 0x100);
        frame_24.local_20 = frame_24.local_24;
        iVar17 = cell_at_point(&frame_24.local_20);
        if ((*(byte *)(iVar17 + 1) & 2) != 0) {
          building_outside_point
                    ((T_building *)object_by_id[*(ushort *)(iVar17 + 8) & 0x3ff],(short *)&frame_24.local_20);
        }
        person->anchor_x = (undefined2)frame_24.local_20;
        person->anchor_y = PART(frame_24.local_20,2,2);
        center_in_cell(&person->anchor_x);
        person->resting_slot = person->resting_slot & 0xf0;
        person->resting_slot = 0;
        set_direct_person_destination(person,&frame_24.local_24);
      }
      cVar10 = points_within_box(&person->x,0x38,&person->goal_x,0x38);
      if (cVar10 != '\0') {
        person->substate = 5;
        person->flags2 = person->flags2 | 0x40000000;
      }
    }
    else if (uVar18 == 5) {
      if ((person->flags2 & 0x40000000) != 0) {
        person->speed = 0;
        person->flags2 = person->flags2 & 0xbfffffff;
        set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
        person->timer = 0x20;
      }
      sVar14 = person->timer + -1;
      person->timer = sVar14;
      if (sVar14 < 1) {
        bVar8 = true;
      }
    }
    call_resting_people(person,200);
  }
  if (bVar8) {
    uVar16 = person->flags2;
    uVar18 = person->flags4;
    person->flags2 = uVar16 & 0xffefffff;
    person->flags4 = uVar18 & 0xfffefff8;
    person->flags4 = uVar18 & 0xfffeff78;
    person->flags2 = uVar16 & 0xffeeffff;
    person->work_target = 0;
    uVar18 = uVar18 & 0xfffefe78;
    person->flags4 = uVar18;
  }
  return uVar18 & 0xffffff00;
}
