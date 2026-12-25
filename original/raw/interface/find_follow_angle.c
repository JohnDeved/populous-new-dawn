#include "../original.h"

// 0041a0a0
/* Find a follow camera angle: diagonally in front of the person, else where ground hides him least
    */

uint find_follow_angle(uint camera_angle,T_object *object,byte *hidden_from_front)

{
  short sVar1;
  short sVar2;
  int iVar3;
  int iVar4;
  uint uVar5;
  int iVar6;
  uint uVar7;
  int iVar8;
  struct __attribute__((packed)) { T_position local_20; char gap_18[2]; int local_18; uint local_14; int local_10; int local_c; int local_8; uint local_4; } frame_20;

  *hidden_from_front = 0;
  uVar5 = (int)(short)object->heading - 0x300U & 0x7ff;
  uVar7 = (int)(short)object->heading + 0x300U & 0x7ff;
  sVar1 = angle_distance((short)uVar5,(short)camera_angle);
  sVar2 = angle_distance((short)uVar7,(short)camera_angle);
  frame_20.local_14 = uVar5;
  if (sVar2 <= sVar1) {
    frame_20.local_14 = uVar7;
  }
  iVar8 = 0;
  sVar2 = (short)frame_20.local_14;
  frame_20.local_20.x = object->x - object->velocity_x;
  sVar1 = object->velocity_y;
  frame_20.local_20.y = object->y - sVar1;
  frame_20.local_18 = CONCAT22(PART(frame_20.local_18,2,2),sVar1);
  frame_20.local_20.height = object->height - object->velocity_height;
  if (((((object->flags3 & 0x100) != 0) && (((byte)session_flags & 2) == 0)) &&
      (iVar4 = frame_counter - object->visit_stamp, iVar4 != 0)) && (frames_last_second != 0)) {
    iVar4 = turns_last_second * iVar4;
    frame_20.local_20.x = frame_20.local_20.x + (short)((object->velocity_x * iVar4) / (int)frames_last_second);
    frame_20.local_20.y = frame_20.local_20.y + (short)((sVar1 * iVar4) / (int)frames_last_second);
    frame_20.local_20.height =
         frame_20.local_20.height + (short)((object->velocity_height * iVar4) / (int)frames_last_second);
  }
  iVar4 = calc_point_height(frame_20.local_20.x,frame_20.local_20.y);
  iVar6 = (int)(short)iVar4;
  iVar4 = 0x16;
  frame_20.local_18 = (0x4e0 - iVar6) / 0x16;
  do {
    iVar3 = calc_point_height(frame_20.local_20.x,frame_20.local_20.y);
    if (iVar6 < (short)iVar3) {
      iVar8 = (iVar8 - iVar6) + (int)(short)iVar3;
    }
    iVar6 = iVar6 + frame_20.local_18;
    move_by_angle(&frame_20.local_20,sVar2 + 0x400U & 0x7ff,0xe0);
    iVar4 = iVar4 + -1;
  } while (iVar4 != 0);
  if (iVar8 != 0) {
    iVar8 = 0;
    frame_20.local_14 = camera_angle;
    *hidden_from_front = 1;
    frame_20.local_20.x = object->x - object->velocity_x;
    frame_20.local_20.y = object->y - object->velocity_y;
    frame_20.local_20.height = object->height - object->velocity_height;
    if ((((object->flags3 & 0x100) != 0) && (((byte)session_flags & 2) == 0)) &&
       ((iVar4 = frame_counter - object->visit_stamp, iVar4 != 0 && (frames_last_second != 0)))) {
      iVar4 = iVar4 * turns_last_second;
      frame_20.local_20.x = frame_20.local_20.x + (short)((object->velocity_x * iVar4) / (int)frames_last_second);
      frame_20.local_20.y = frame_20.local_20.y + (short)((object->velocity_y * iVar4) / (int)frames_last_second);
      frame_20.local_20.height =
           frame_20.local_20.height + (short)((object->velocity_height * iVar4) / (int)frames_last_second);
    }
    iVar4 = calc_point_height(frame_20.local_20.x,frame_20.local_20.y);
    iVar4 = (int)(short)iVar4;
    iVar6 = 0x16;
    frame_20.local_18 = (0x4e0 - iVar4) / 0x16;
    do {
      iVar3 = calc_point_height(frame_20.local_20.x,frame_20.local_20.y);
      if (iVar4 < (short)iVar3) {
        iVar8 = (iVar8 - iVar4) + (int)(short)iVar3;
      }
      iVar4 = iVar4 + frame_20.local_18;
      move_by_angle(&frame_20.local_20,(short)camera_angle + 0x400U & 0x7ff,0xe0);
      iVar6 = iVar6 + -1;
    } while (iVar6 != 0);
    if (iVar8 != 0) {
      frame_20.local_c = -1;
      frame_20.local_10 = 0xfffffff;
      iVar8 = 1;
      do {
        if (frame_20.local_10 == 0) break;
        iVar8 = iVar8 + 1;
        iVar6 = 0;
        frame_20.local_14 = (iVar8 / 2) * frame_20.local_c * 0x5d + camera_angle & 0x7ff;
        sVar1 = (short)frame_20.local_14;
        drawn_place(object,(short *)&frame_20.local_20);
        iVar4 = calc_point_height(frame_20.local_20.x,frame_20.local_20.y);
        iVar4 = (int)(short)iVar4;
        frame_20.local_8 = 0x16;
        frame_20.local_18 = (0x4e0 - iVar4) / 0x16;
        do {
          iVar3 = calc_point_height(frame_20.local_20.x,frame_20.local_20.y);
          if (iVar4 < (short)iVar3) {
            iVar6 = (iVar6 - iVar4) + (int)(short)iVar3;
          }
          iVar4 = iVar4 + frame_20.local_18;
          move_by_angle(&frame_20.local_20,sVar1 + 0x400U & 0x7ff,0xe0);
          frame_20.local_8 = frame_20.local_8 + -1;
        } while (frame_20.local_8 != 0);
        if (iVar6 < frame_20.local_10) {
          frame_20.local_4 = frame_20.local_14;
          frame_20.local_10 = iVar6;
        }
        frame_20.local_c = -frame_20.local_c;
        frame_20.local_8 = 0;
      } while (iVar8 < 0x16);
      frame_20.local_14 = frame_20.local_4;
    }
  }
  return frame_20.local_14;
}
