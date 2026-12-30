#include "../original.h"

// 0051e3d0
/* Position of the n-th fighter, 180 units around the centre */

void fight_place(ushort *param_1,T_person *person,char param_3)

{
  char cVar1;
  ushort angle;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  frame_8.local_8.x = person->x;
  frame_8.local_8.y = person->y;
  cVar1 = (char)person->anchor_x;
  if (cVar1 == '\x02') {
    if (param_3 != '\x01') goto LAB_0051e490;
    angle = person->angle;
  }
  else if (cVar1 == '\x03') {
    if (param_3 == '\x01') {
      angle = person->angle;
    }
    else {
      if (param_3 != '\x02') goto LAB_0051e490;
      angle = person->angle + 0x200;
    }
  }
  else {
    if (cVar1 != '\x04') goto LAB_0051e490;
    if (param_3 == '\x01') {
      angle = person->angle;
    }
    else if (param_3 == '\x02') {
      angle = person->angle + 0x2aa;
    }
    else {
      if (param_3 != '\x03') goto LAB_0051e490;
      angle = person->angle + 0x555;
    }
  }
  move_by_angle(&frame_8.local_8,angle,0xb4);
LAB_0051e490:
  *param_1 = frame_8.local_8.x;
  param_1[1] = frame_8.local_8.y;
  return;
}
