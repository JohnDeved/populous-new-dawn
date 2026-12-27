#include "../original.h"

// 004bbcf0
/* Set up one of a Firewarrior's two shots beside the shooter, aimed at an object or point */

void init_firewarrior_shot(T_object *object)

{
  ushort *pos;
  byte *pbVar1;
  short sVar2;
  int iVar3;
  T_building *object_00;
  undefined4 *puVar4;
  bool bVar5;
  ushort uVar6;
  int iVar7;
  T_creation_args *pcVar8;
  bool bVar9;
  struct __attribute__((packed)) { ushort local_10; ushort local_e; int local_c; undefined4 local_8; undefined2 local_4; char tail[2]; } frame_10;

  bVar5 = false;
  pcVar8 = (T_creation_args *)0x0;
  if ((object->flags2 & 0x400) != 0) {
    object->flags2 = object->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar8 = creation_args_top;
  }
  if (pcVar8 != (T_creation_args *)0x0) {
    set_object_model(&object->sprite,0x1d,0x460);
    object->speed = 0x200;
    object->render_flags = object->render_flags & 0xbfff;
    frame_10.local_c = *(int *)pcVar8;
    iVar3 = *(int *)&pcVar8->field_0x4;
    object_00 = (T_building *)pcVar8->unit_ptr;
    puVar4 = *(undefined4 **)&pcVar8->field_0xc;
    bVar9 = puVar4 != (undefined4 *)0x0;
    if (bVar9) {
      frame_10.local_8 = *puVar4;
      frame_10.local_4 = *(undefined2 *)(puVar4 + 1);
    }
    if ((iVar3 != 0) && ((object_00 != (T_building *)0x0 || (bVar9)))) {
      object->angle = *(ushort *)(iVar3 + 0x5d);
      *(undefined2 *)&object->field_0x88 = *(undefined2 *)(iVar3 + 0x24);
      if (object_00 != (T_building *)0x0) {
        *(ushort *)&object->field_0x8a = object_00->id;
        if (object_00->class == 2) {
          building_inside_point(object_00,(short *)&frame_10.local_10);
          *(undefined2 *)&object->field_0x7a = 0;
          *(ushort *)&object->field_0x76 = frame_10.local_10;
          *(ushort *)&object->draw_stage = frame_10.local_e;
          iVar7 = calc_point_height(frame_10.local_10,frame_10.local_e);
          *(short *)&object->field_0x7a = (short)iVar7;
        }
        else {
          *(undefined4 *)&object->field_0x76 = *(undefined4 *)&object_00->x;
          *(short *)&object->field_0x7a = object_00->height;
        }
        *(short *)&object->field_0x7a =
             *(short *)&object->field_0x7a + object_00->support_height + 0x10;
      }
      if (bVar9) {
        *(undefined4 *)&object->field_0x76 = frame_10.local_8;
        *(undefined2 *)&object->field_0x7a = frame_10.local_4;
      }
      if (frame_10.local_c == 0) {
        uVar6 = object->angle - 0x200;
      }
      else {
        uVar6 = object->angle + 0x200;
      }
      pos = &object->x;
      move_by_angle((T_position *)pos,uVar6 & 0x7ff,0x60);
      iVar7 = calc_point_height(*pos,object->y);
      if (object->height < (short)iVar7) {
        object->height = (short)iVar7;
      }
      object->height = object->height + *(short *)(iVar3 + 0x1c) + 0x10;
      insert_object_in_cell(object,pos);
      sVar2 = object->height;
      uVar6 = object->y;
      *(ushort *)&object->field_0x70 = object->x;
      *(ushort *)&object->field_0x72 = uVar6;
      *(short *)&object->field_0x74 = sVar2;
      if (frame_10.local_c != 0) {
        add_terrain_light(object,2,4,0);
        if (object_00 != (T_building *)0x0) {
          object->field_0x7c = 1;
        }
        if (bVar9) {
          object->field_0x7c = 2;
        }
      }
      if ((*(byte *)(iVar3 + 0x11) & 8) != 0) {
        object->flags4 = object->flags4 | 0x800;
      }
      if ((object->flags2 & 0x100000) == 0) {
        empty_unit_function(object);
        object->state = 6;
        init_object_state(object);
      }
      play_sound(object,0xa1,0);
      pbVar1 = (byte *)((int)&object->render_flags + 1);
      *pbVar1 = *pbVar1 | 0x80;
      object->flags3 = object->flags3 | 0x100;
      goto LAB_004bbf0d;
    }
  }
  bVar5 = true;
LAB_004bbf0d:
  if (bVar5) {
    remove_object(object);
  }
  return;
}
