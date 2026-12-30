#include "../original.h"

// 00448800
/* WARNING: Removing unreachable block (ram,0x00448866) */
/* WARNING: Removing unreachable block (ram,0x00448870) */
/* Turn, bank and move an eagle, keep it above obstacles; inside one, start to climb */

void step_eagle_flight(T_object *object)

{
  undefined2 uVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  undefined2 uVar4;
  undefined2 uVar5;
  undefined2 uVar6;
  ushort uVar7;
  short sVar8;
  short sVar9;
  uint uVar10;
  uint uVar11;
  uint uVar12;
  int iVar13;
  int iVar14;
  struct __attribute__((packed)) { byte local_1a; byte local_19; T_position local_18; char gap_10[2]; int local_10; int local_c; int local_8; uint local_4; } frame_1a;

  iVar14 = 0;
  uVar11 = *(uint *)&object->field_0x7e;
  frame_1a.local_c = 0;
  frame_1a.local_4 = 0;
  if ((object->counter & 3) == 0) {
    object->flags2 = object->flags2 | 0x1000;
  }
  if ((object->flags2 & 0x1000) != 0) {
    frame_1a.local_8 = 0;
    if ((object->flags2 & 0x80) == 0) {
      uVar12 = (uint)(ushort)(object->turn_to_x - object->x);
      uVar10 = (uint)(ushort)(object->turn_to_y - object->y);
      if (0x7fff < uVar12) {
        uVar12 = uVar12 - 0x10000;
      }
      if (0x7fff < uVar10) {
        uVar10 = uVar10 - 0x10000;
      }
      uVar7 = calc_angle(uVar12,-uVar10);
      uVar7 = uVar7 & 0x7ff;
    }
    else {
      uVar7 = object->turn_to_x;
    }
    if ((object->flags2 & 0x200000) == 0) {
      sVar8 = angle_distance(uVar7,object->angle);
      sVar9 = turn_direction(uVar7,object->angle);
      frame_1a.local_c = (int)sVar9;
      iVar14 = (int)sVar8;
      if ((int)movement_types[object->physics].turn_rate < (int)sVar8) {
        frame_1a.local_8 = 1;
        iVar14 = (int)movement_types[object->physics].turn_rate;
      }
      uVar7 = (short)iVar14 * sVar9 + object->angle & 0x7ff;
    }
    object->heading = uVar7;
    if (frame_1a.local_8 == 0) {
      object->flags2 = object->flags2 & 0xffffefff;
    }
  }
  sVar8 = *(short *)&object->field_0x91;
  iVar14 = iVar14 * frame_1a.local_c * -10;
  object->angle = object->heading;
  if (sVar8 < iVar14) {
    *(short *)&object->field_0x91 = sVar8 + 8;
    if (iVar14 < (short)(sVar8 + 8)) {
LAB_0044896b:
      *(short *)&object->field_0x91 = (short)iVar14;
    }
  }
  else if ((iVar14 < sVar8) &&
          (*(short *)&object->field_0x91 = sVar8 + -8, (short)(sVar8 + -8) < iVar14))
  goto LAB_0044896b;
  *(ushort *)&object->field_0x6e = *(ushort *)&object->field_0x91 & 0x7ff;
  if (object->speed == 0) {
    sVar8 = object->height + 4;
    object->height = sVar8;
    if (sVar8 <= *(short *)&object->field_0x93) {
      return;
    }
    object->height = *(short *)&object->field_0x93;
    return;
  }
  uVar1 = object->x;
  uVar4 = object->y;
  frame_1a.local_18.height = object->height;
  frame_1a.local_18.x = uVar1;
  frame_1a.local_18.y = uVar4;
  move_by_angle(&frame_1a.local_18,object->heading,object->speed);
  move_object(object,&frame_1a.local_18);
  cell_top_height(object->x,object->y);
  if (frame_1a.local_8 == 0) {
    frame_1a.local_18.height = object->height;
    frame_1a.local_19 = 0x20;
    uVar2 = object->x;
    uVar5 = object->y;
    sVar8 = object->speed << 5;
    uVar7 = object->angle;
    frame_1a.local_18.x = uVar2;
    frame_1a.local_18.y = uVar5;
  }
  else {
    frame_1a.local_18.height = object->height;
    frame_1a.local_19 = 1;
    uVar3 = object->x;
    uVar6 = object->y;
    sVar8 = object->speed;
    uVar7 = movement_types[object->physics].turn_rate + object->angle & 0x7ff;
    frame_1a.local_18.x = uVar3;
    frame_1a.local_18.y = uVar6;
  }
  move_by_angle(&frame_1a.local_18,uVar7,sVar8);
  sVar8 = average_top_height(frame_1a.local_18.x,frame_1a.local_18.y);
  iVar13 = (-(uint)((uVar11 & 0x20000) == 0) & 0x32) + (int)sVar8;
  iVar14 = (int)*(short *)&object->field_0x95;
  sVar8 = object->height;
  sVar9 = *(short *)&object->field_0x93;
  frame_1a.local_10 = (int)sVar8;
  if (iVar14 < iVar13) {
    *(short *)&object->field_0x95 = (short)iVar13;
    object->field_0x97 = 0x3c;
    frame_1a.local_4 = (uint)(byte)object->field_0x98;
    object->field_0x98 = 0;
    iVar14 = iVar13;
  }
  else if (object->field_0x97 == '\0') {
    *(short *)&object->field_0x95 = (short)iVar13;
    iVar14 = iVar13;
  }
  if (frame_1a.local_10 < iVar14) {
    if (object->field_0x98 == '\0') {
      uVar11 = (iVar14 - frame_1a.local_10) / (int)(uint)frame_1a.local_19;
      object->field_0x98 = (char)uVar11;
      if ((int)(uVar11 & 0xff) < (int)frame_1a.local_4) {
        object->field_0x98 = (undefined1)frame_1a.local_4;
      }
      if (object->field_0x98 == '\0') {
        object->field_0x98 = 1;
      }
      if (0x10 < (byte)object->field_0x98) {
        if (frame_1a.local_8 == 0) {
          uVar7 = object->turn_to_x;
          release_route(object);
          object->turn_to_x = uVar7 + 0x400 & 0x7ff;
          uVar11 = object->flags2;
          object->flags2 = uVar11 | 0x80;
          object->flags2 = uVar11 | 0x1080;
        }
        object->field_0x98 = 0;
        object->field_0x97 = 0;
      }
    }
    object->height = object->height + (ushort)(byte)object->field_0x98;
    *(short *)&object->field_0x6c =
         (short)((int)((frame_1a.local_10 - iVar14) + (frame_1a.local_10 - iVar14 >> 0x1f & 7U)) >> 3);
    release_animation(object);
    if ((short)iVar14 < object->height) {
      object->height = (short)iVar14;
    }
  }
  else {
    object->field_0x98 = 0;
    if (frame_1a.local_10 == iVar14) {
      *(undefined2 *)&object->field_0x6c = 0;
      release_animation(object);
    }
    else {
      if (frame_1a.local_10 < sVar9) {
        *(undefined2 *)&object->field_0x6c = 0xffce;
        object->height = sVar8 + 0x10;
        release_animation(object);
        if (object->height <= sVar9) goto LAB_00448bfc;
      }
      else {
        if (sVar9 == frame_1a.local_10) {
          *(undefined2 *)&object->field_0x6c = 0;
          release_animation(object);
          goto LAB_00448bfc;
        }
        object->height = sVar8 + -8;
        *(undefined2 *)&object->field_0x6c = 0x32;
        run_animation_to(object,1);
        if (sVar9 <= object->height) goto LAB_00448bfc;
      }
      object->height = sVar9;
    }
  }
LAB_00448bfc:
  sVar8 = point_top_height(object->x,object->y,&frame_1a.local_1a);
  if ((object->height < sVar8) && (frame_1a.local_1a == 0)) {
    *(short *)&object->field_0x93 = sVar8 + 400;
    empty_unit_function(object);
    object->state = 0x16;
    init_object_state(object);
    return;
  }
  return;
}
