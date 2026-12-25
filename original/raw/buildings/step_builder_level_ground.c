#include "../original.h"

// 00497030
/* Builder task 8: walk to uneven ground corners and bring them to plan height. */

undefined1 step_builder_level_ground(T_person *person)

{
  short *psVar1;
  sbyte sVar2;
  short sVar3;
  T_object *poVar4;
  bool bVar5;
  ushort uVar6;
  char cVar7;
  ushort uVar8;
  int iVar9;
  uint uVar10;
  int iVar11;
  undefined4 uVar12;
  ushort *puVar13;
  uint uVar14;
  byte bVar15;
  ushort *puVar16;
  undefined2 local_4b8;
  undefined2 local_4b6;
  struct __attribute__((packed)) { uint local_4b4; undefined8 local_4b0; int local_4a8; int local_4a4; int local_4a0; ushort local_49c; } frame_4b4;
  int local_498;
  struct __attribute__((packed)) { ushort local_494[2]; int local_490; ushort local_48c; } frame_494;
  int local_488;
  ushort local_484;
  struct __attribute__((packed)) { int local_480; ushort local_47c; byte local_47a[1146]; } frame_480;

  uVar10 = person->flags2;
  person->flags2 = uVar10 & 0xfffffdff;
  person->flags2 = uVar10 & 0xffdffdff;
  if ((uVar10 & 0x40000000) != 0) {
    person->animation_mode = 4;
    *(byte *)&person->assignment = (byte)person->assignment | 0x10;
    person->flags2 = uVar10 & 0xbfdffdff;
  }
  switch(person->animation_mode) {
  case 4:
    if ((person->assignment & 0x10) != 0) {
      person->timer = 8;
    }
    cVar7 = step_person_wait(person);
    if (cVar7 == '\0') {
      return 0;
    }
    person->animation_mode = 7;
    break;
  default:
    goto sw_00497095_caseD_5;
  case 7:
    person->flags2 = person->flags2 | 0x200000;
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      poVar4 = object_by_id[person->work_target];
      list_level_corners((ushort)(byte)poVar4->field_0x9b,*(ushort *)&poVar4->field_0x68,
                         (int)&frame_480.local_480,(int *)&frame_4b4.local_4b4);
      iVar11 = 0;
      uVar10 = game_state.random * 0x24a1 + 0x24df;
      PART(frame_4b4.local_4b0,4,4) = uVar10 >> 0xd | uVar10 * 0x80000;
      bVar5 = false;
      uVar10 = PART(frame_4b4.local_4b0,4,4) % frame_4b4.local_4b4;
      game_state.random = PART(frame_4b4.local_4b0,4,4);
      if (0 < (int)frame_4b4.local_4b4) {
        do {
          if ((int)frame_4b4.local_4b4 <= (int)uVar10) {
            uVar10 = 0;
          }
          if (poVar4->field_0x9e == '\n') {
            sVar3 = *(short *)((&frame_480.local_480)[uVar10 * 2] + 4);
            if ((poVar4->height != sVar3) && (*(short *)&poVar4->field_0x98 != sVar3))
            goto LAB_00497198;
          }
          else {
            iVar9 = (int)*(short *)((&frame_480.local_480)[uVar10 * 2] + 4) - (int)poVar4->height;
            if (iVar9 < 0) {
              iVar9 = -iVar9;
            }
            if (1 < iVar9) {
LAB_00497198:
              bVar5 = true;
              person->order_phase = (byte)uVar10;
              break;
            }
          }
          iVar11 = iVar11 + 1;
          uVar10 = uVar10 + 1;
        } while (iVar11 < (int)frame_4b4.local_4b4);
      }
      if (!bVar5) {
        return 2;
      }
      local_4b6 = *(ushort *)(frame_480.local_47a + (char)person->order_phase * 8 + -2) & 0xfffe;
      PART(frame_4b4.local_4b0,0,2) = local_4b6;
      PART(local_4b6,1,1) = (byte)(local_4b6 >> 8) & 0xfe;
      PART(frame_4b4.local_4b0,0,2) = (ushort)frame_4b4.local_4b0 << 8;
      PART(frame_4b4.local_4b0,2,2) = (ushort)PART(local_4b6,1,1) << 8;
      iVar11 = (char)person->order_phase * 8;
      if ((frame_480.local_47a[iVar11] & 1) == 0) {
        frame_4b4.local_49c = *(ushort *)(frame_480.local_47a + iVar11 + -2);
        PART(local_4b8,1,1) = (char)(frame_4b4.local_49c >> 8);
        cVar7 = PART(local_4b8,1,1);
        PART(local_4b8,1,1) = PART(local_4b8,1,1) + -2;
        PART(local_4b8,0,1) = (char)frame_4b4.local_49c;
        uVar8 = local_4b8;
        frame_494.local_494[0] = local_4b8;
        PART(local_4b8,0,1) = (char)local_4b8 + -2;
        uVar6 = local_4b8;
        frame_494.local_48c = local_4b8;
        local_4b8 = CONCAT11(cVar7,(char)local_4b8);
        local_484 = local_4b8;
        frame_4b4.local_4a0 = ((frame_4b4.local_49c & 0xfe) * 2 | frame_4b4.local_49c & 0xfe00) * 4 + 0x8a03e4;
        local_498 = ((uVar8 & 0xfe) * 2 | uVar8 & 0xfe00) * 4 + 0x8a03e4;
        frame_494.local_490 = ((uVar6 & 0xfe) * 2 | uVar6 & 0xfe00) * 4 + 0x8a03e4;
        puVar16 = frame_494.local_494;
        frame_4b4.local_4a8 = 0;
        local_488 = ((local_4b8 & 0xfe) * 2 | local_4b8 & 0xfe00) * 4 + 0x8a03e4;
        iVar11 = 0x43800;
        do {
          uVar8 = (ushort)frame_4b4.local_4a4;
          if (frame_4b4.local_4a8 != 0) break;
          iVar9 = 0;
          if (0 < (int)frame_4b4.local_4b4) {
            puVar13 = &frame_480.local_47c;
            do {
              if ((*puVar13 == *puVar16) && ((puVar13[1] & 1) != 0)) {
                frame_4b4.local_4a4 = iVar11 / 0x168;
                frame_4b4.local_4a8 = 1;
                break;
              }
              puVar13 = puVar13 + 4;
              iVar9 = iVar9 + 1;
            } while (iVar9 < (int)frame_4b4.local_4b4);
          }
          uVar8 = (ushort)frame_4b4.local_4a4;
          iVar11 = iVar11 + 0x2d000;
          puVar16 = puVar16 + 4;
        } while (puVar16 < &frame_480.local_47c);
      }
      else {
        uVar8 = 0x100;
      }
      move_by_angle((T_position *)&frame_4b4.local_4b0,uVar8,0x80);
      set_direct_person_destination(person,(uint *)&frame_4b4.local_4b0);
      start_walking(person);
    }
    person->flags2 = person->flags2 | 0x200;
    uVar10 = (int)(short)person->x - (int)(short)person->goal_x;
    uVar14 = (int)uVar10 >> 0x1f;
    iVar11 = (uVar10 ^ uVar14) - uVar14;
    if (0x7fff < iVar11) {
      iVar11 = 0xffff - iVar11;
    }
    if (0x1f < iVar11) {
      return 0;
    }
    uVar10 = (int)(short)person->y - (int)(short)person->goal_y;
    uVar14 = (int)uVar10 >> 0x1f;
    iVar11 = (uVar10 ^ uVar14) - uVar14;
    if (0x7fff < iVar11) {
      iVar11 = 0xffff - iVar11;
    }
    if (0x1f < iVar11) {
      return 0;
    }
    person->animation_mode = 0x15;
    break;
  case 8:
    person->height = person->height + 0x30;
    goto LAB_00497631;
  case 9:
    set_person_animation_row(person,(person->cargo == 0) - 1U & 4);
    uVar10 = (int)(short)person->x - (int)(short)person->goal_x;
    uVar14 = (int)uVar10 >> 0x1f;
    iVar11 = (uVar10 ^ uVar14) - uVar14;
    if (0x7fff < iVar11) {
      iVar11 = 0xffff - iVar11;
    }
    if (iVar11 < 0x20) {
      uVar10 = (int)(short)person->y - (int)(short)person->goal_y;
      uVar14 = (int)uVar10 >> 0x1f;
      iVar11 = (uVar10 ^ uVar14) - uVar14;
      if (0x7fff < iVar11) {
        iVar11 = 0xffff - iVar11;
      }
      if (iVar11 < 0x20) {
        poVar4 = object_by_id[person->work_target];
        list_level_corners((ushort)(byte)poVar4->field_0x9b,*(ushort *)&poVar4->field_0x68,
                           (int)&frame_480.local_480,(int *)&frame_4b4.local_4b4);
        uVar12 = plan_corner_height(poVar4,&frame_480.local_480 + (char)person->order_phase * 2);
        cVar7 = step_terrain_height((&frame_480.local_480)[(char)person->order_phase * 2],uVar12,
                                    unit_type_array_building[(byte)poVar4->field_0x9e].hammer_step,1
                                   );
        if (cVar7 == '\0') {
          person->animation_mode = 0x15;
        }
        else {
          person->animation_mode = 4;
        }
        *(byte *)&person->assignment = (byte)person->assignment | 0x10;
        poVar4->flags2 = poVar4->flags2 & 0xfffffffb;
        iVar11 = calc_point_height(person->x,person->y);
        person->height = (short)iVar11;
        person->flags4 = person->flags4 & 0xfffffbff;
        play_sound(person,2,0);
        return 0;
      }
    }
    person->animation_mode = 7;
    break;
  case 0x15:
    if ((person->model == 7) || (person->cargo != 0)) {
      if ((person->assignment & 0x10) != 0) {
        person->timer = 6;
      }
      if (person->timer == 2) {
        set_person_animation_row(person,(-(uint)(person->cargo == 0) & 0xfffffffc) + 5);
      }
      cVar7 = step_person_wait_still(person);
      if (cVar7 == '\0') {
        return 0;
      }
      person->animation_mode = 8;
    }
    else {
      if ((person->assignment & 0x10) != 0) {
        person->timer = 3;
      }
      cVar7 = step_person_wait_still(person);
      if (cVar7 == '\0') {
        return 0;
      }
      person->animation_mode = 0x1c;
    }
    break;
  case 0x1c:
    if ((person->assignment & 0x10) != 0) {
      person->assignment = person->assignment & 0xffef;
      if (person->cargo == 0) {
        bVar15 = *(byte *)(person_animation_rows + person->model + 0x3f);
        set_person_animation(person,(ushort)bVar15);
        person->frame = 0;
        person->frame_time = (short)draw_types[person->draw_type].frame_count;
      }
      else {
        bVar15 = *(byte *)(person_animation_rows + person->model + 0x24);
        set_person_animation(person,(ushort)bVar15);
      }
      *(byte *)&person->assignment = (byte)person->assignment | 0x80;
      sVar2 = draw_types[person->draw_type].step;
      bVar15 = vstart_related[(short)person_animations[(uint)bVar15 * 2]].frame_count;
      person->speed = 0;
      person->timer = (short)(char)bVar15 * (short)(char)(sVar2 + 1) & 0xff;
    }
    psVar1 = &person->timer;
    *psVar1 = *psVar1 + -1;
    if (*psVar1 != 0) {
      return 0;
    }
LAB_00497631:
    person->animation_mode = 9;
  }
  *(byte *)&person->assignment = (byte)person->assignment | 0x10;
sw_00497095_caseD_5:
  return 0;
}
