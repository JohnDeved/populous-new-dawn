#include "../original.h"

// 004bc890
/* WARNING: Removing unreachable block (ram,0x004bca50) */
/* WARNING: Removing unreachable block (ram,0x004bca58) */
/* Fly shot model 3 with a tail of up to 4 sprites, then deliver its payload */

void step_tailed_shot(T_object *object)

{
  undefined1 *a;
  byte bVar1;
  short sVar2;
  short sVar3;
  undefined2 uVar4;
  undefined2 uVar5;
  undefined2 uVar7;
  undefined2 uVar8;
  T_object *poVar6;
  bool bVar9;
  ushort uVar10;
  ushort uVar11;
  uint uVar12;
  T_object *poVar13;
  uint uVar14;
  uint uVar15;
  int iVar16;
  uint uVar17;
  int iVar18;
  ushort *puVar19;
  ushort local_18;
  ushort uStack_16;
  undefined2 local_14;
  undefined2 uStack_12;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; int local_8; int local_4; } frame_10;

  frame_10.local_8 = 0;
  bVar9 = false;
  uVar10 = object->render_flags;
  bVar1 = object->substate;
  frame_10.local_4 = (int)object->speed;
  if (bVar1 == 0) {
    object->substate = 1;
    move_object(object,(T_position *)&object->field_0x70);
    object->flags3 = object->flags3 | 0x100;
    if (((uVar10 & 0x40) != 0) && (*(short *)&object->field_0x6a < 0)) {
      *(undefined2 *)&object->field_0x6a = 0;
    }
    if (*(short *)&object->field_0x6a < 9) {
      if (*(short *)&object->field_0x6a < 0) {
        *(undefined2 *)&object->field_0x6a = 0;
      }
    }
    else {
      *(undefined2 *)&object->field_0x6a = 8;
    }
    if (4 < *(short *)&object->field_0x6a) {
      *(undefined2 *)&object->field_0x6a = 4;
    }
    iVar16 = 0;
    if (0 < *(short *)&object->field_0x6a) {
      do {
        poVar13 = create_object(7,10,object->tribe,(T_position *)&object->x);
        if (poVar13 != (T_object *)0x0) {
          *(ushort *)(&object->field_0x88 + iVar16 * 2) = poVar13->id;
          *(undefined2 *)&poVar13->field_0x6c = 0xffff;
          if ((uVar10 & 0x40) == 0) {
            uVar11 = (short)iVar16 + 0x5a1;
          }
          else {
            *(byte *)&poVar13->render_flags = (byte)poVar13->render_flags | 0x40;
            uVar11 = (short)iVar16 + 0x599;
          }
          poVar13->sprite = uVar11;
          *(byte *)&poVar13->render_flags = (byte)poVar13->render_flags | 2;
          poVar13->flags3 = poVar13->flags3 | 0x100;
          sVar2 = object->velocity_y;
          poVar13->velocity_x = object->velocity_x;
          poVar13->velocity_y = sVar2;
          poVar13->velocity_height = object->velocity_height;
          if (iVar16 == 0) {
            add_terrain_light(poVar13,4,4,0);
          }
        }
        iVar16 = iVar16 + 1;
      } while (iVar16 < *(short *)&object->field_0x6a);
    }
  }
  else if (bVar1 != 1) {
    if (bVar1 == 2) {
      frame_10.local_8 = 1;
    }
    goto LAB_004bcb18;
  }
  a = &object->field_0x76;
  puVar19 = &object->x;
  uVar14 = (int)*(short *)a - (int)(short)*puVar19 >> 0x1f;
  if (((((int)(((int)*(short *)a - (int)(short)*puVar19 ^ uVar14) - uVar14) < 0x408) &&
       (uVar14 = (int)*(short *)&object->field_0x7a - (int)object->height,
       uVar15 = (int)uVar14 >> 0x1f, (int)((uVar14 ^ uVar15) - uVar15) < 0x408)) &&
      (uVar14 = (int)*(short *)&object->draw_stage - (int)(short)object->y,
      uVar15 = (int)uVar14 >> 0x1f, (int)((uVar14 ^ uVar15) - uVar15) < 0x408)) &&
     (iVar16 = calc_distance_3d((T_position *)a,(T_position *)puVar19), iVar16 < frame_10.local_4)) {
    object->substate = object->substate + 1;
    bVar9 = true;
    frame_10.local_4 = iVar16;
  }
  sVar2 = object->height;
  uVar14 = (uint)(ushort)(*(short *)a - *puVar19);
  sVar3 = *(short *)&object->field_0x7a;
  uVar15 = (uint)(ushort)(*(short *)&object->draw_stage - object->y);
  if (0x7fff < uVar14) {
    uVar14 = uVar14 - 0x10000;
  }
  if (0x7fff < uVar15) {
    uVar15 = uVar15 - 0x10000;
  }
  uVar17 = uVar14;
  if ((int)uVar14 < 0) {
    uVar17 = -uVar14;
  }
  uVar12 = uVar15;
  if ((int)uVar15 < 0) {
    uVar12 = -uVar15;
  }
  if ((int)uVar17 <= (int)uVar12) {
    uVar17 = uVar12;
  }
  uVar10 = calc_angle(uVar14,-uVar15);
  uStack_16 = uVar10 & 0x7ff;
  uVar11 = calc_angle(uVar17,((int)sVar3 - (int)sVar2) * -2);
  local_18 = uVar11 & 0x7ff;
  frame_10.local_10.height = object->height;
  uVar4 = object->x;
  uVar7 = object->y;
  frame_10.local_10.x = uVar4;
  frame_10.local_10.y = uVar7;
  move_by_heading_and_pitch(&frame_10.local_10,uVar10 & 0x7ff,uVar11 & 0x7ff,frame_10.local_4);
  iVar16 = calc_point_height(frame_10.local_10.x,frame_10.local_10.y);
  if (frame_10.local_10.height < (short)iVar16) {
    frame_10.local_10.height = (short)iVar16;
  }
  move_object(object,&frame_10.local_10);
LAB_004bcb18:
  if (frame_10.local_8 == 0) {
    if (bVar9) {
      puVar19 = (ushort *)&object->field_0x94;
      iVar16 = 2;
      deliver_shot_payload(object);
      do {
        poVar13 = (T_object *)0x0;
        if (((*puVar19 != 0) && (poVar6 = object_by_id[*puVar19], (poVar6->flags2 & 1) == 0)) &&
           (poVar6->class != 0)) {
          poVar13 = poVar6;
        }
        if (poVar13 != (T_object *)0x0) {
          delete_object(poVar13);
        }
        puVar19 = puVar19 + 1;
        iVar16 = iVar16 + -1;
      } while (iVar16 != 0);
      iVar16 = 0;
      if (0 < *(short *)&object->field_0x6a) {
        puVar19 = (ushort *)&object->field_0x88;
        do {
          poVar13 = (T_object *)0x0;
          if (((*puVar19 != 0) && (poVar6 = object_by_id[*puVar19], (poVar6->flags2 & 1) == 0)) &&
             (poVar6->class != 0)) {
            poVar13 = poVar6;
          }
          if (poVar13 != (T_object *)0x0) {
            delete_object(poVar13);
          }
          puVar19 = puVar19 + 1;
          iVar16 = iVar16 + 1;
        } while (iVar16 < *(short *)&object->field_0x6a);
        return;
      }
    }
    else {
      iVar16 = 0;
      frame_10.local_8 = calc_distance_3d((T_position *)&object->x,(T_position *)&object->field_0x70);
      if (0 < *(short *)&object->field_0x6a) {
        do {
          local_14 = 0;
          uStack_12 = 0;
          if (((*(ushort *)(&object->field_0x88 + iVar16 * 2) != 0) &&
              (poVar13 = object_by_id[*(ushort *)(&object->field_0x88 + iVar16 * 2)],
              (poVar13->flags2 & 1) == 0)) && (poVar13->class != 0)) {
            local_14 = SUB42(poVar13,0);
            uStack_12 = (undefined2)((uint)poVar13 >> 0x10);
          }
          if (CONCAT22(uStack_12,local_14) != 0) {
            frame_10.local_10.height = object->height;
            uVar5 = object->x;
            uVar8 = object->y;
            iVar18 = (int)*(short *)&object->field_0x6c * (iVar16 + 1);
            frame_10.local_10.x = uVar5;
            frame_10.local_10.y = uVar8;
            move_by_heading_and_pitch(&frame_10.local_10,uStack_16,local_18,-iVar18);
            if (iVar18 - frame_10.local_8 == 0 || iVar18 < frame_10.local_8) {
              move_object((T_object *)CONCAT22(uStack_12,local_14),&frame_10.local_10);
            }
          }
          iVar16 = iVar16 + 1;
        } while (iVar16 < *(short *)&object->field_0x6a);
        return;
      }
    }
  }
  else {
    remove_object(object);
  }
  return;
}
