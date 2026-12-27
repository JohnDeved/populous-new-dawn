#include "../original.h"

// 004e7a80
/* One turn of movement for effects, trails, debris and scenery */

void move_effect(T_object *object)

{
  short *psVar1;
  byte bVar2;
  undefined2 uVar3;
  undefined2 uVar4;
  bool bVar5;
  int iVar6;
  short sVar7;
  int iVar8;
  ushort uVar9;
  int iVar10;
  struct __attribute__((packed)) { ushort local_1c; ushort local_1a; T_position local_18; char gap_10[2]; undefined2 local_10; short local_e; short local_c; char gap_8[2]; undefined4 local_8; short local_4; char tail[2]; } frame_1c;

  if ((object->flags2 & 0x4000) != 0) {
    return;
  }
  uVar3 = object->x;
  uVar4 = object->y;
  frame_1c.local_18.height = object->height;
  bVar2 = object->physics;
  bVar5 = false;
  frame_1c.local_18.x = uVar3;
  frame_1c.local_18.y = uVar4;
  if ((object->flags2 & 0x2000) != 0) {
    bVar5 = true;
    limit_push_velocity(object,&object->push_x);
    add_velocity_to_position(&object->push_x,&frame_1c.local_18);
    object->push_height = object->push_height - movement_types[bVar2].sink_limit;
    if ((movement_types[bVar2].field_0x18 & 4) == 0) {
      bounce_off_obstacle(object,&frame_1c.local_18,'\0');
    }
  }
  if (bVar5) {
    if ((object->flags2 & 2) == 0) {
      raise_vehicle_to_ground(&frame_1c.local_18);
    }
    move_object(object,&frame_1c.local_18);
  }
  if ((object->flags2 & 0x80000) == 0) {
    object->push_x = 0;
    object->push_y = 0;
    if ((object->flags2 & 0x40000) != 0) {
      object->push_height = 0;
    }
    if (-1 < object->speed) {
      if ((object->flags2 & 0x80) == 0) {
        direction_to_3d(&frame_1c.local_1a,&frame_1c.local_1c,&frame_1c.local_18,&object->turn_to_x);
      }
      else {
        frame_1c.local_1a = object->turn_to_x;
        frame_1c.local_1c = object->turn_to_y;
      }
      frame_1c.local_8 = 0;
      frame_1c.local_4 = 0;
      iVar10 = (int)object->speed;
      if (iVar10 != 0) {
        iVar6 = (frame_1c.local_1c & 0x7ff) * 4;
        frame_1c.local_4 = (short)((uint)(*(int *)(cosine_table + iVar6) * (iVar10 >> 1)) >> 0x10);
        iVar10 = *(int *)(sine_table + iVar6) * iVar10 >> 0x10;
        if (iVar10 != 0) {
          iVar6 = (frame_1c.local_1a & 0x7ff) * 4;
          frame_1c.local_8 = CONCAT22((short)((uint)(*(int *)(cosine_table + iVar6) * iVar10) >> 0x10),
                             (short)((uint)(*(int *)(sine_table + iVar6) * iVar10) >> 0x10));
        }
      }
      psVar1 = &object->push_height;
      object->push_x = object->push_x + (short)frame_1c.local_8;
      *psVar1 = *psVar1 + frame_1c.local_4;
      object->push_y = object->push_y + PART(frame_1c.local_8,2,2);
      if ((object->flags2 & 0x40000) == 0) {
        *psVar1 = *psVar1 - movement_types[bVar2].sink_limit;
      }
      sVar7 = object->push_x;
      iVar8 = (int)object->push_y;
      iVar6 = (int)sVar7;
      iVar10 = iVar6;
      if (iVar6 < 0) {
        iVar10 = -iVar6;
      }
      if (iVar10 < 2) {
        sVar7 = 0;
      }
      else if (iVar6 < 1) {
        sVar7 = sVar7 + 2;
      }
      else {
        sVar7 = sVar7 + -2;
      }
      object->push_x = sVar7;
      iVar10 = iVar8;
      if (iVar8 < 0) {
        iVar10 = -iVar8;
      }
      if (iVar10 < 2) {
        object->push_y = object->push_y - object->push_y;
      }
      else if (iVar8 < 1) {
        object->push_y = object->push_y + 2;
      }
      else {
        object->push_y = object->push_y + -2;
      }
      limit_walk_velocity(object,&object->push_x);
      frame_1c.local_18.x = frame_1c.local_18.x + object->push_x;
      frame_1c.local_18.height = frame_1c.local_18.height + *psVar1;
      frame_1c.local_18.y = frame_1c.local_18.y + object->push_y;
    }
    object->flags4 = object->flags4 | 0x400;
    iVar10 = calc_point_height(frame_1c.local_18.x,frame_1c.local_18.y);
    if (frame_1c.local_18.height <= (short)iVar10) {
      object->flags4 = object->flags4 & 0xfffffbff;
      object->push_height = 0;
    }
    goto LAB_004e7eb2;
  }
  iVar10 = calc_point_height(frame_1c.local_18.x,frame_1c.local_18.y);
  if ((short)iVar10 < frame_1c.local_18.height) {
    object->flags4 = object->flags4 | 0x400;
    if ((object->flags2 & 0x40000) == 0) {
      object->push_height = object->push_height - movement_types[bVar2].sink_limit;
    }
    sVar7 = object->push_x;
    uVar9 = object->push_y;
    iVar8 = (int)(short)uVar9;
    iVar6 = (int)sVar7;
    iVar10 = iVar6;
    if (iVar6 < 0) {
      iVar10 = -iVar6;
    }
    if (iVar10 < 2) {
      sVar7 = 0;
    }
    else if (iVar6 < 1) {
      sVar7 = sVar7 + 2;
    }
    else {
      sVar7 = sVar7 + -2;
    }
    object->push_x = sVar7;
    iVar10 = iVar8;
    if (iVar8 < 0) {
      iVar10 = -iVar8;
    }
    if (iVar10 < 2) {
LAB_004e7e68:
      object->push_y = object->push_y - uVar9;
    }
    else if (iVar8 < 1) {
      object->push_y = object->push_y + 2;
    }
    else {
      object->push_y = object->push_y + -2;
    }
  }
  else {
    if ((object->flags4 & 0x400) != 0) {
      sVar7 = object->push_height;
      if ((sVar7 < 0) && (iVar10 = -(int)sVar7, sVar7 != -0x40 && 0x3f < iVar10)) {
        object->push_height = (short)(iVar10 >> 2);
      }
    }
    object->flags4 = object->flags4 & 0xfffffbff;
    terrain_drift(&frame_1c.local_18,&frame_1c.local_10);
    object->push_x = object->push_x + frame_1c.local_10;
    object->push_height = object->push_height + frame_1c.local_e;
    frame_1c.local_c = object->push_y + frame_1c.local_c;
    object->push_y = frame_1c.local_c;
    frame_1c.local_10 = CONCAT11((char)(frame_1c.local_18.y >> 8),(char)(frame_1c.local_18.x >> 8));
    if ((terrain_categories
         [(&game_state.cells[0].category)[((frame_1c.local_10 & 0xfe) * 2 | frame_1c.local_10 & 0xfe00) * 4] & 0xf].
         kind & 0x3e) == 0) {
      uVar9 = *(ushort *)&movement_types[bVar2].field_0x14;
    }
    else {
      uVar9 = *(ushort *)&movement_types[bVar2].field_0x16;
    }
    sVar7 = object->push_x;
    iVar8 = (int)frame_1c.local_c;
    iVar6 = (int)sVar7;
    iVar10 = iVar6;
    if (iVar6 < 0) {
      iVar10 = -iVar6;
    }
    if (iVar10 < (int)(uint)uVar9) {
      sVar7 = 0;
    }
    else if (iVar6 < 1) {
      sVar7 = sVar7 + uVar9;
    }
    else {
      sVar7 = sVar7 - uVar9;
    }
    object->push_x = sVar7;
    iVar10 = iVar8;
    if (iVar8 < 0) {
      iVar10 = -iVar8;
    }
    if (iVar10 < (int)(uint)uVar9) {
      object->push_y = object->push_y - frame_1c.local_c;
    }
    else {
      if (0 < iVar8) goto LAB_004e7e68;
      object->push_y = object->push_y + uVar9;
    }
  }
  limit_walk_velocity(object,&object->push_x);
  frame_1c.local_18.x = frame_1c.local_18.x + object->push_x;
  frame_1c.local_18.height = frame_1c.local_18.height + object->push_height;
  frame_1c.local_18.y = frame_1c.local_18.y + object->push_y;
  bounce_off_obstacle(object,&frame_1c.local_18,'\x01');
  settle_person(object,&frame_1c.local_18);
LAB_004e7eb2:
  if ((object->flags2 & 2) == 0) {
    iVar10 = calc_point_height(frame_1c.local_18.x,frame_1c.local_18.y);
    if (frame_1c.local_18.height < (short)iVar10) {
      frame_1c.local_18.height = (short)iVar10;
    }
  }
  move_object(object,&frame_1c.local_18);
  return;
}
