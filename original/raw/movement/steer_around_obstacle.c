#include "../original.h"

// 004e9720
/* Try eleven headings at single and double speed and steer along a free one */

byte steer_around_obstacle(T_object *object,T_position *position)

{
  byte bVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  bool bVar4;
  bool bVar5;
  ushort uVar6;
  char cVar7;
  short sVar8;
  uint uVar9;
  undefined3 uVar12;
  uint uVar10;
  int iVar11;
  int iVar13;
  struct __attribute__((packed)) { undefined2 local_2c; short local_2a; short local_28; char gap_24[2]; T_position local_24; char gap_1c[2]; int local_1c; int local_18; uint local_14; int local_10; uint local_c; int local_8; int local_4; } frame_2c;

  frame_2c.local_1c = 0;
  uVar10 = object->flags2;
  uVar9 = uVar10 | 0x800;
  object->flags2 = uVar9;
  if ((char)object->recovery_counter < 'A') {
    bVar1 = object->motion_mode;
    uVar12 = (undefined3)(uVar9 >> 8);
    uVar10 = CONCAT31(uVar12,bVar1);
    if ((char)bVar1 < '0') {
      uVar10 = CONCAT31(uVar12,bVar1 + 1);
      object->motion_mode = bVar1 + 1;
    }
  }
  else {
    object->motion_mode = 0;
    uVar10 = uVar10 | 0x80000800;
    object->flags2 = uVar10;
  }
  if ((object->flags2 & 0x800) != 0) {
    uVar6 = object->y;
    position->x = object->x;
    position->y = uVar6;
    position->height = object->height;
    frame_2c.local_2c = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
    uVar10 = (frame_2c.local_2c & 0xfe) * 2 | frame_2c.local_2c & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar10 * 4 + 1) & 2) == 0) {
      frame_2c.local_8 = 0;
      uVar10 = (uint)object->speed;
      frame_2c.local_c = uVar10;
      do {
        if (frame_2c.local_1c != 0) break;
        frame_2c.local_10 = 0xaa;
        frame_2c.local_4 = (int)(short)object->heading;
        bVar4 = false;
        frame_2c.local_18 = 0;
        iVar13 = (-(uint)((object->motion_mode & 1) == 0) & 0xfffffffe) + 1;
        do {
          if (frame_2c.local_1c != 0) break;
          frame_2c.local_24.height = position->height;
          uVar2 = position->x;
          uVar3 = position->y;
          frame_2c.local_2c = 0;
          frame_2c.local_14 = frame_2c.local_10 * iVar13 + frame_2c.local_4 & 0x7ff;
          frame_2c.local_28 = 0;
          frame_2c.local_24.x = uVar2;
          frame_2c.local_24.y = uVar3;
          ground_velocity(&frame_2c.local_2c,&frame_2c.local_24,frame_2c.local_c,frame_2c.local_14);
          frame_2c.local_24.x = frame_2c.local_24.x + frame_2c.local_2c;
          frame_2c.local_24.height = frame_2c.local_24.height + frame_2c.local_2a;
          frame_2c.local_24.y = frame_2c.local_24.y + frame_2c.local_28;
          iVar11 = calc_point_height(frame_2c.local_24.x,frame_2c.local_24.y);
          frame_2c.local_24.height = (short)iVar11;
          cVar7 = person_step_collision((T_person *)object,&frame_2c.local_24);
          if (cVar7 == '\0') {
            frame_2c.local_1c = 1;
            if (object->motion_timer < 1) {
              sVar8 = ((char)object->motion_mode + 1) * ((short)(frame_2c.local_18 >> 1) + 1);
              object->motion_timer = sVar8;
              object->motion_timer = sVar8 >> 1;
            }
            object->heading = (ushort)frame_2c.local_14;
            position->x = frame_2c.local_24.x;
            position->y = frame_2c.local_24.y;
            position->height = frame_2c.local_24.height;
          }
          bVar5 = !bVar4;
          bVar4 = (bool)(bVar4 + 1U & 1);
          frame_2c.local_10 = frame_2c.local_10 + (bVar5 - 1 & 0xaa);
          frame_2c.local_18 = frame_2c.local_18 + 1;
          iVar13 = -iVar13;
        } while (frame_2c.local_18 < 0xb);
        uVar10 = (uint)object->speed;
        frame_2c.local_c = frame_2c.local_c + uVar10;
        frame_2c.local_8 = frame_2c.local_8 + 1;
      } while (frame_2c.local_8 < 2);
    }
    else {
      object->flags2 = object->flags2 | 0x20000000;
      object->motion_timer = 0;
      frame_2c.local_1c = 1;
    }
  }
  return CONCAT31((int3)(uVar10 >> 8),(undefined1)frame_2c.local_1c);
}
