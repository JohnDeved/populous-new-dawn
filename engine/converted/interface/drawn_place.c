#include "../original.h"

// 0041a440
void drawn_place(T_object *object,short *param_2)

{
  short sVar1;
  short sVar2;
  int iVar3;
  short sVar4;

  sVar4 = object->x - object->velocity_x;
  *param_2 = sVar4;
  sVar2 = object->y - object->velocity_y;
  param_2[1] = sVar2;
  sVar1 = object->height - object->velocity_height;
  param_2[2] = sVar1;
  if (((((object->flags3 & 0x100) != 0) && (((byte)session_flags & 2) == 0)) &&
      (iVar3 = frame_counter - object->visit_stamp, iVar3 != 0)) && (frames_last_second != 0)) {
    iVar3 = iVar3 * turns_last_second;
    *param_2 = (short)((object->velocity_x * iVar3) / (int)frames_last_second) + sVar4;
    param_2[1] = (short)((object->velocity_y * iVar3) / (int)frames_last_second) + sVar2;
    param_2[2] = sVar1 + (short)((object->velocity_height * iVar3) / (int)frames_last_second);
  }
  return;
}
