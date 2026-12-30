#include "../original.h"

// 00501000
/* WARNING: Removing unreachable block (ram,0x005010e4) */
/* WARNING: Removing unreachable block (ram,0x005010ee) */
/* Per-turn visit of a marching group */

void step_marching_formation(T_person *object)

{
  undefined2 uVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  undefined2 uVar4;
  T_object *poVar5;
  undefined2 uVar7;
  T_person *ppVar6;
  undefined2 uVar8;
  undefined2 uVar9;
  undefined2 uVar10;
  int iVar11;
  byte bVar12;
  ushort uVar13;
  short sVar14;
  uint uVar15;
  int iVar16;
  short *psVar17;
  char cVar18;
  uint uVar19;
  ushort *puVar20;
  short *psVar21;
  T_object *poVar22;
  ushort *puVar23;
  struct __attribute__((packed)) { undefined8 local_38; uint local_30; int local_2c; short local_28; short sStack_26; T_object * local_24; int local_20; uint local_1c; short local_18; short sStack_16; uint local_14; uint local_10; uint local_c; int local_8; char tail[4]; } frame_38;

  frame_38.local_20 = 0;
  frame_38.local_8 = 0;
  frame_38.local_2c = 0;
  frame_38.local_30 = (uint)(byte)object->anchor_x;
  if (frame_38.local_30 != 0) {
    puVar23 = &object->anchor_y;
    do {
      uVar13 = *puVar23;
      if (uVar13 != 0) {
        poVar22 = (T_object *)0x0;
        frame_38.local_2c = frame_38.local_2c + 1;
        PART(frame_38.local_38,4,4) = 0;
        if (((uVar13 != 0) && (poVar5 = object_by_id[uVar13], (poVar5->flags2 & 1) == 0)) &&
           (poVar5->class != 0)) {
          poVar22 = poVar5;
        }
        if ((poVar22 == (T_object *)0x0) || ((poVar22->field_0x76 & 0x20) == 0)) {
LAB_00501188:
          PART(frame_38.local_38,4,4) = 1;
        }
        else {
          if ((poVar22->flags2 & 0x80800) == 0) {
            PART(frame_38.local_38,0,2) = poVar22->waypoint_x;
            PART(frame_38.local_38,2,2) = poVar22->waypoint_y;
            uVar15 = (int)(short)(ushort)frame_38.local_38 - (int)(short)poVar22->x;
            uVar19 = (int)uVar15 >> 0x1f;
            if ((0x237 < (int)((uVar15 ^ uVar19) - uVar19)) ||
               (uVar15 = (int)(short)PART(frame_38.local_38,2,2) - (int)(short)poVar22->y,
               uVar19 = (int)uVar15 >> 0x1f, 0x237 < (int)((uVar15 ^ uVar19) - uVar19))) {
              uVar15 = (uint)(ushort)((ushort)frame_38.local_38 - poVar22->x);
              uVar19 = (uint)(ushort)(PART(frame_38.local_38,2,2) - poVar22->y);
              if (0x7fff < uVar15) {
                uVar15 = uVar15 - 0x10000;
              }
              if (0x7fff < uVar19) {
                uVar19 = uVar19 - 0x10000;
              }
              uVar13 = calc_angle(uVar15,-uVar19);
              sVar14 = angle_distance(uVar13 & 0x7ff,object->heading);
              if (sVar14 < 0x72) {
                uVar1 = object->x;
                uVar7 = object->y;
                PART(frame_38.local_38,2,2) = uVar7 + *(char *)((int)puVar23 + 0x19) * 0x10;
                PART(frame_38.local_38,0,2) = uVar1 + (char)*(byte *)(puVar23 + 0xc) * 0x10;
                iVar16 = calc_squared_distance_toroidal
                                   ((T_position *)&poVar22->x,(T_position *)&frame_38.local_38);
                if (iVar16 < 0x400001) goto LAB_00501190;
              }
            }
            goto LAB_00501188;
          }
          PART(frame_38.local_38,4,4) = 1;
          frame_38.local_8 = 1;
        }
LAB_00501190:
        if (PART(frame_38.local_38,4,4) != 0) {
          if (*puVar23 != 0) {
            ppVar6 = (T_person *)object_by_id[*puVar23];
            ppVar6->formation_delay = 0x18;
            if ((ppVar6->assignment & 0x20) != 0) {
              ppVar6->assignment = ppVar6->assignment & 0xffdf;
              start_walking(ppVar6);
            }
            set_formation_destination(ppVar6,&ppVar6->waypoint_x);
          }
          *puVar23 = 0;
          iVar16 = 0;
          puVar20 = &object->anchor_y;
          cVar18 = (char)object->anchor_x + -1;
          *(char *)&object->anchor_x = cVar18;
          do {
            if (*puVar20 == 0) break;
            puVar20 = puVar20 + 1;
            iVar16 = iVar16 + 1;
          } while (iVar16 < 0xc);
          *(char *)((int)&object->anchor_x + 1) = (char)iVar16;
          if (cVar18 == '\0') {
            remove_object((T_object *)object);
          }
        }
      }
      puVar23 = puVar23 + 1;
    } while (frame_38.local_2c < (int)frame_38.local_30);
  }
  if ((byte)object->anchor_x < 2) {
    iVar16 = 0;
    puVar23 = &object->anchor_y;
    do {
      if ((char)object->anchor_x == '\0') {
        return;
      }
      if (*puVar23 != 0) {
        poVar22 = object_by_id[*puVar23];
        poVar22->field_0xab = 0x18;
        leave_marching_formation(poVar22);
        set_formation_destination(poVar22,&poVar22->waypoint_x);
        *puVar23 = 0;
        *(char *)&object->anchor_x = (char)object->anchor_x + -1;
        find_free_formation_place(object);
        if ((char)object->anchor_x == '\0') {
          remove_object((T_object *)object);
        }
      }
      puVar23 = puVar23 + 1;
      iVar16 = iVar16 + 1;
    } while (iVar16 < 0xc);
  }
  else {
    if ((frame_38.local_8 != 0) && (object->motion_timer < 0x28)) {
      object->motion_timer = 0x28;
    }
    if ((object->motion_mode != 0) &&
       (bVar12 = object->motion_mode - 1, object->motion_mode = bVar12, bVar12 == 0)) {
      uVar19 = game_state.random * 0x24a1 + 0x24df;
      uVar15 = uVar19 >> 0xd;
      frame_38.local_10 = uVar15 | uVar19 * 0x80000;
      game_state.random = frame_38.local_10;
      object->morph = 0;
      object->motion_timer = ((ushort)uVar15 & 7) + 0x18;
      update_marching_offsets(object);
    }
    if (((object->motion_timer != 0) &&
        (sVar14 = object->motion_timer + -1, object->motion_timer = sVar14, sVar14 == 0)) &&
       (uVar19 = game_state.random * 0x24a1 + 0x24df, uVar15 = uVar19 >> 0xd,
       frame_38.local_14 = uVar15 | uVar19 * 0x80000, game_state.random = frame_38.local_14, ((byte)uVar15 & 7) == 2))
    {
      object->motion_mode = 0x40;
      object->morph = 1;
      update_marching_offsets(object);
    }
    if ((int)(uint)(byte)object->anchor_x < (int)frame_38.local_30) {
      uVar15 = 0;
      do {
        iVar16 = 0;
        psVar17 = (short *)((int)object->orders + (uVar15 & 0xff) * 2 + -0x21);
        do {
          psVar21 = psVar17;
          iVar11 = iVar16;
          if (*psVar17 == 0) {
            do {
              iVar11 = iVar11 + 1;
              if (3 < iVar11) goto LAB_00501331;
              psVar21 = psVar21 + 3;
            } while (*psVar21 == 0);
            *psVar17 = *psVar21;
            *psVar21 = 0;
          }
LAB_00501331:
          iVar16 = iVar16 + 1;
          psVar17 = psVar17 + 3;
        } while (iVar16 < 4);
        uVar15 = uVar15 + 1;
        find_free_formation_place(object);
      } while ((int)uVar15 < 3);
      if (object->anchor_y == 0) {
        iVar16 = 1;
        psVar17 = &object->max_life;
        do {
          if (*psVar17 != 0) {
            puVar23 = (ushort *)((int)object->orders + iVar16 * 2 + -0x21);
            object->anchor_y = *puVar23;
            *puVar23 = 0;
            close_formation_gaps(object,iVar16);
            break;
          }
          psVar17 = psVar17 + 1;
          iVar16 = iVar16 + 1;
        } while (iVar16 < 3);
      }
      iVar16 = 0;
      frame_38.local_c = (uint)(byte)object->anchor_x;
      if (frame_38.local_c != 0) {
        puVar23 = &object->anchor_y;
        do {
          if (*puVar23 != 0) {
            iVar16 = iVar16 + 1;
            uVar2 = object->x;
            uVar8 = object->y;
            (*(uint32_t *)&frame_38.local_18) = CONCAT22(uVar8 + *(char *)((int)puVar23 + 0x19) * 0x10,
                                 uVar2 + (char)*(byte *)(puVar23 + 0xc) * 0x10);
            set_formation_destination(object_by_id[*puVar23],&frame_38.local_18);
          }
          puVar23 = puVar23 + 1;
        } while (iVar16 < (int)frame_38.local_c);
      }
    }
    puVar23 = &object->anchor_y;
    frame_38.local_24 = object_by_id[*puVar23];
    uVar15 = (int)(short)object->x - (int)(short)frame_38.local_24->x;
    uVar19 = (int)uVar15 >> 0x1f;
    if (((int)((uVar15 ^ uVar19) - uVar19) < 0x48) &&
       (uVar15 = (int)(short)object->y - (int)(short)frame_38.local_24->y, uVar19 = (int)uVar15 >> 0x1f,
       (int)((uVar15 ^ uVar19) - uVar19) < 0x48)) {
      frame_38.local_20 = 1;
    }
    frame_38.local_2c = 0;
    frame_38.local_30 = (uint)(byte)object->anchor_x;
    puVar20 = puVar23;
    if (frame_38.local_30 != 0) {
      do {
        if (*puVar20 == 0) goto LAB_005015de;
        uVar3 = object->x;
        uVar9 = object->y;
        frame_38.local_2c = frame_38.local_2c + 1;
        ppVar6 = (T_person *)object_by_id[*puVar20];
        PART(frame_38.local_38,0,2) = uVar3 + (char)*(byte *)(puVar20 + 0xc) * 0x10;
        PART(frame_38.local_38,2,2) = uVar9 + *(char *)((int)puVar20 + 0x19) * 0x10;
        uVar15 = (int)(short)(ushort)frame_38.local_38 - (int)(short)ppVar6->x;
        uVar19 = (int)uVar15 >> 0x1f;
        if (((int)((uVar15 ^ uVar19) - uVar19) < 0x48) &&
           (uVar15 = (int)(short)PART(frame_38.local_38,2,2) - (int)(short)ppVar6->y,
           uVar19 = (int)uVar15 >> 0x1f, (int)((uVar15 ^ uVar19) - uVar19) < 0x48)) {
          if (frame_38.local_20 != 0) {
            sVar14 = object->speed;
            goto LAB_005014dd;
          }
          ppVar6->speed = 0;
        }
        else {
          sVar14 = (short)((int)movement_types[ppVar6->physics].speed / 2) +
                   movement_types[ppVar6->physics].speed;
LAB_005014dd:
          ppVar6->speed = sVar14;
        }
        if (ppVar6->speed == 0) {
          uVar15 = (ppVar6->cargo == 0) - 1 & 4;
LAB_005015d4:
          set_person_animation_row(ppVar6,uVar15);
        }
        else if ((ppVar6->assignment & 0x80) == 0) {
          if (((ppVar6->counter & 0x7f) != 0) ||
             (uVar19 = cosmetic_random * 0x24a1 + 0x24df, uVar15 = uVar19 >> 0xd,
             cosmetic_random = uVar15 | uVar19 * 0x80000, frame_38.local_1c = cosmetic_random,
             (uVar15 & 3) != 0)) {
            uVar15 = (-(uint)(ppVar6->cargo == 0) & 0xfffffffc) + 5;
            goto LAB_005015d4;
          }
          if (ppVar6->cargo == 0) {
            set_person_animation
                      (ppVar6,(ushort)*(byte *)(person_animation_rows + ppVar6->model + 0x3f));
            ppVar6->frame = 0;
            ppVar6->frame_time = (short)draw_types[ppVar6->draw_type].frame_count;
            *(byte *)&ppVar6->assignment = (byte)ppVar6->assignment | 0x80;
          }
          else {
            set_person_animation
                      (ppVar6,(ushort)*(byte *)(person_animation_rows + ppVar6->model + 0x24));
            *(byte *)&ppVar6->assignment = (byte)ppVar6->assignment | 0x80;
          }
        }
        else if ((ppVar6->frame == 0) && (ppVar6->frame_time == 0)) {
          uVar15 = (-(uint)(ppVar6->cargo == 0) & 0xfffffffc) + 5;
          goto LAB_005015d4;
        }
LAB_005015de:
        puVar20 = puVar20 + 1;
      } while (frame_38.local_2c < (int)frame_38.local_30);
    }
    if (frame_38.local_20 != 0) {
      iVar16 = 0;
      move_by_angle((T_position *)&object->x,object->heading,frame_38.local_24->speed);
      uVar15 = (uint)(byte)object->anchor_x;
      if (uVar15 != 0) {
        do {
          if (*puVar23 != 0) {
            iVar16 = iVar16 + 1;
            uVar4 = object->x;
            uVar10 = object->y;
            (*(uint32_t *)&frame_38.local_28) = CONCAT22(uVar10 + *(char *)((int)puVar23 + 0x19) * 0x10,
                                 uVar4 + (char)*(byte *)(puVar23 + 0xc) * 0x10);
            set_formation_destination(object_by_id[*puVar23],&frame_38.local_28);
          }
          puVar23 = puVar23 + 1;
        } while (iVar16 < (int)uVar15);
        return;
      }
    }
  }
  return;
}
