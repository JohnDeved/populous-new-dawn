#include "../original.h"

// 004bb440
/* WARNING: Removing unreachable block (ram,0x004bb622) */
/* WARNING: Removing unreachable block (ram,0x004bb62a) */
/* Fly a Blast shot or Firestorm fireball */

void step_fireball_shot(T_object *object)

{
  undefined1 *a;
  byte bVar1;
  ushort uVar2;
  short sVar3;
  short sVar4;
  undefined2 uVar5;
  undefined2 uVar6;
  undefined2 uVar8;
  undefined2 uVar9;
  T_object *poVar7;
  bool bVar10;
  bool bVar11;
  bool bVar12;
  bool bVar13;
  ushort uVar14;
  ushort uVar15;
  uint uVar16;
  uint uVar17;
  int iVar18;
  uint uVar19;
  uint uVar20;
  T_object *poVar21;
  int iVar22;
  ushort *puVar23;
  int iVar24;
  ushort local_38;
  ushort uStack_36;
  T_object *local_2c;
  int local_28;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; T_position local_8; char tail[2]; } frame_10;

  bVar10 = false;
  bVar11 = false;
  bVar12 = false;
  bVar13 = true;
  local_28 = (int)object->speed;
  bVar1 = object->substate;
  uVar2 = object->render_flags;
  if (bVar1 == 0) {
    object->substate = 1;
    bVar13 = false;
    move_object(object,(T_position *)&object->field_0x70);
    object->flags3 = object->flags3 | 0x100;
    if (*(short *)&object->field_0x6a < 0) {
      *(undefined2 *)&object->field_0x6a = 0;
    }
    if (4 < *(short *)&object->field_0x6a) {
      *(undefined2 *)&object->field_0x6a = 4;
    }
    iVar24 = 0;
    if (0 < *(short *)&object->field_0x6a) {
      do {
        poVar21 = create_object(7,10,object->tribe,(T_position *)&object->x);
        if (poVar21 != (T_object *)0x0) {
          *(ushort *)(&object->field_0x88 + iVar24 * 2) = poVar21->id;
          *(undefined2 *)&poVar21->field_0x6c = 0xffff;
          poVar21->sprite = (short)iVar24 + 0x464;
          *(byte *)&poVar21->render_flags = (byte)poVar21->render_flags | 2;
          poVar21->flags3 = poVar21->flags3 | 0x100;
          sVar3 = object->velocity_y;
          poVar21->velocity_x = object->velocity_x;
          poVar21->velocity_y = sVar3;
          poVar21->velocity_height = object->velocity_height;
          if ((uVar2 & 0x40) != 0) {
            *(byte *)&poVar21->render_flags = (byte)poVar21->render_flags | 0x40;
          }
          if (iVar24 == 0) {
            add_terrain_light(poVar21,4,4,0);
          }
        }
        iVar24 = iVar24 + 1;
      } while (iVar24 < *(short *)&object->field_0x6a);
    }
    if (((object->field_0x6e & 2) != 0) &&
       (poVar21 = create_object(7,0x4f,object->tribe,(T_position *)&object->x),
       poVar21 != (T_object *)0x0)) {
      *(ushort *)&object->field_0x94 = poVar21->id;
    }
  }
  else if (bVar1 != 1) {
    if (bVar1 == 2) {
      bVar11 = true;
    }
    goto LAB_004bb6ff;
  }
  a = &object->field_0x76;
  uVar16 = (int)*(short *)a - (int)(short)object->x;
  uVar19 = (int)uVar16 >> 0x1f;
  if (((((int)((uVar16 ^ uVar19) - uVar19) < 0x408) &&
       (uVar16 = (int)*(short *)&object->field_0x7a - (int)object->height,
       uVar19 = (int)uVar16 >> 0x1f, (int)((uVar16 ^ uVar19) - uVar19) < 0x408)) &&
      (uVar16 = (int)*(short *)&object->draw_stage - (int)(short)object->y,
      uVar19 = (int)uVar16 >> 0x1f, (int)((uVar16 ^ uVar19) - uVar19) < 0x408)) &&
     (iVar24 = calc_distance_3d((T_position *)a,(T_position *)&object->x), iVar24 < local_28)) {
    bVar10 = true;
    bVar12 = true;
    object->substate = object->substate + 1;
    local_28 = iVar24;
  }
  if (bVar10) {
    frame_10.local_10.height = *(short *)&object->field_0x7a;
    frame_10.local_10.x = (ushort)*(undefined4 *)a;
    frame_10.local_10.y = (ushort)((uint)*(undefined4 *)a >> 0x10);
  }
  else {
    sVar3 = object->height;
    uVar16 = (uint)(ushort)(*(short *)a - object->x);
    sVar4 = *(short *)&object->field_0x7a;
    uVar19 = (uint)(ushort)(*(short *)&object->draw_stage - object->y);
    if (0x7fff < uVar16) {
      uVar16 = uVar16 - 0x10000;
    }
    if (0x7fff < uVar19) {
      uVar19 = uVar19 - 0x10000;
    }
    uVar20 = uVar16;
    if ((int)uVar16 < 0) {
      uVar20 = -uVar16;
    }
    uVar17 = uVar19;
    if ((int)uVar19 < 0) {
      uVar17 = -uVar19;
    }
    if ((int)uVar20 <= (int)uVar17) {
      uVar20 = uVar17;
    }
    uVar14 = calc_angle(uVar16,-uVar19);
    local_38 = uVar14 & 0x7ff;
    uVar15 = calc_angle(uVar20,((int)sVar4 - (int)sVar3) * -2);
    uStack_36 = uVar15 & 0x7ff;
    uVar5 = object->x;
    uVar8 = object->y;
    frame_10.local_10.height = object->height;
    frame_10.local_10.x = uVar5;
    frame_10.local_10.y = uVar8;
    move_by_heading_and_pitch(&frame_10.local_10,uVar14 & 0x7ff,uVar15 & 0x7ff,local_28);
  }
  iVar24 = calc_point_height(frame_10.local_10.x,frame_10.local_10.y);
  if (frame_10.local_10.height < (short)iVar24) {
    frame_10.local_10.height = (short)iVar24;
  }
  move_object(object,&frame_10.local_10);
LAB_004bb6ff:
  if (bVar11) {
    remove_object(object);
  }
  else if (bVar12) {
    puVar23 = (ushort *)&object->field_0x94;
    iVar24 = 2;
    deliver_shot_payload(object);
    do {
      poVar21 = (T_object *)0x0;
      if (((*puVar23 != 0) && (poVar7 = object_by_id[*puVar23], (poVar7->flags2 & 1) == 0)) &&
         (poVar7->class != 0)) {
        poVar21 = poVar7;
      }
      if (poVar21 != (T_object *)0x0) {
        delete_object(poVar21);
      }
      puVar23 = puVar23 + 1;
      iVar24 = iVar24 + -1;
    } while (iVar24 != 0);
    iVar24 = 0;
    if (0 < *(short *)&object->field_0x6a) {
      puVar23 = (ushort *)&object->field_0x88;
      do {
        poVar21 = (T_object *)0x0;
        if (((*puVar23 != 0) && (poVar7 = object_by_id[*puVar23], (poVar7->flags2 & 1) == 0)) &&
           (poVar7->class != 0)) {
          poVar21 = poVar7;
        }
        if (poVar21 != (T_object *)0x0) {
          delete_object(poVar21);
        }
        puVar23 = puVar23 + 1;
        iVar24 = iVar24 + 1;
      } while (iVar24 < *(short *)&object->field_0x6a);
      return;
    }
  }
  else {
    iVar24 = 0;
    iVar22 = 0;
    iVar18 = calc_distance_3d((T_position *)&object->x,(T_position *)&object->field_0x70);
    if (0 < *(short *)&object->field_0x6a) {
      do {
        local_2c = (T_object *)0x0;
        if (((*(ushort *)(&object->field_0x88 + iVar22 * 2) != 0) &&
            (poVar21 = object_by_id[*(ushort *)(&object->field_0x88 + iVar22 * 2)],
            (poVar21->flags2 & 1) == 0)) && (poVar21->class != 0)) {
          local_2c = poVar21;
        }
        if (local_2c != (T_object *)0x0) {
          frame_10.local_10.height = object->height;
          uVar6 = object->x;
          uVar9 = object->y;
          iVar24 = iVar24 + *(short *)&object->field_0x6c;
          frame_10.local_10.x = uVar6;
          frame_10.local_10.y = uVar9;
          move_by_heading_and_pitch
                    (&frame_10.local_10,local_38,uStack_36,
                     -((iVar22 + 1) * (int)*(short *)&object->field_0x6c));
          if (iVar24 < iVar18) {
            move_object(local_2c,&frame_10.local_10);
          }
        }
        iVar22 = iVar22 + 1;
      } while (iVar22 < *(short *)&object->field_0x6a);
    }
    if ((bVar13) && ((object->field_0x6e & 1) != 0)) {
      iVar22 = 0;
      do {
        iVar22 = iVar22 + 1;
        frame_10.local_8.x = frame_10.local_10.x;
        frame_10.local_8.y = frame_10.local_10.y;
        frame_10.local_8.height = frame_10.local_10.height;
        iVar24 = iVar24 + *(short *)&object->field_0x6c * 2;
        move_by_heading_and_pitch
                  (&frame_10.local_8,local_38,uStack_36,*(short *)&object->field_0x6c * iVar22 * -2);
        if (iVar24 < iVar18) {
          uVar19 = game_state.random * 0x24a1 + 0x24df;
          uVar16 = uVar19 >> 0xd;
          uVar20 = (uVar16 | uVar19 * 0x80000) * 0x24a1 + 0x24df;
          uVar19 = uVar20 >> 0xd;
          game_state.random = uVar19 | uVar20 * 0x80000;
          frame_10.local_8.y = frame_10.local_8.y + (8 - ((ushort)uVar19 & 0xf));
          frame_10.local_8.x = frame_10.local_8.x + (8 - ((ushort)uVar16 & 0xf));
          poVar21 = create_object(7,3,object->tribe,&frame_10.local_8);
          if (poVar21 != (T_object *)0x0) {
            if ((uVar2 & 0x40) != 0) {
              *(byte *)&poVar21->render_flags = (byte)poVar21->render_flags | 0x40;
            }
            *(undefined2 *)&poVar21->field_0x6c = 0;
            poVar21->flags3 = poVar21->flags3 | 0x100;
            sVar3 = object->velocity_y;
            poVar21->velocity_x = object->velocity_x;
            poVar21->velocity_y = sVar3;
            poVar21->velocity_height = object->velocity_height;
          }
        }
      } while (iVar22 < 4);
    }
    if ((object->field_0x6e & 2) != 0) {
      poVar21 = (T_object *)0x0;
      frame_10.local_8.y = frame_10.local_10.y;
      frame_10.local_8.x = frame_10.local_10.x;
      frame_10.local_8.height = frame_10.local_10.height;
      if (((*(ushort *)&object->field_0x94 != 0) &&
          (poVar7 = object_by_id[*(ushort *)&object->field_0x94], (poVar7->flags2 & 1) == 0)) &&
         (poVar7->class != 0)) {
        poVar21 = poVar7;
      }
      if (poVar21 != (T_object *)0x0) {
        move_object(poVar21,&frame_10.local_8);
        poVar21->flags3 = poVar21->flags3 | 0x100;
        sVar3 = object->velocity_y;
        poVar21->velocity_x = object->velocity_x;
        poVar21->velocity_y = sVar3;
        poVar21->velocity_height = object->velocity_height;
        return;
      }
    }
  }
  return;
}
