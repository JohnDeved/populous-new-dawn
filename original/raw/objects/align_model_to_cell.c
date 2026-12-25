#include "../original.h"

// 004fa9e0
/* Place an object so its model, in quarter turns, lines up with its cell's edges */

void align_model_to_cell(T_object *object)

{
  int iVar1;
  ushort uVar2;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  uVar2 = frame_8.local_8.x;
  switch(object->field_0x7e) {
  case 0:
    frame_8.local_8.x = -objs0_mem[(short)object->sprite].bounds_min[0];
    uVar2 = -objs0_mem[(short)object->sprite].bounds_min[2];
    break;
  case 1:
    frame_8.local_8.x = -objs0_mem[(short)object->sprite].bounds_min[2];
    uVar2 = objs0_mem[(short)object->sprite].bounds_min[0] + 0x200;
    break;
  case 2:
    frame_8.local_8.x = objs0_mem[(short)object->sprite].bounds_min[0] + 0x200;
    uVar2 = objs0_mem[(short)object->sprite].bounds_min[2] + 0x200;
    break;
  case 3:
    frame_8.local_8.x = objs0_mem[(short)object->sprite].bounds_min[2] + 0x200;
    uVar2 = -objs0_mem[(short)object->sprite].bounds_min[0];
  }
  frame_8.local_8.y = *(short *)&object->field_0x7c + uVar2;
  frame_8.local_8.x = *(short *)&object->field_0x7a + frame_8.local_8.x;
  move_object(object,&frame_8.local_8);
  iVar1 = calc_point_height(object->x,object->y);
  object->height = (short)iVar1;
  object->flags4 = object->flags4 & 0xfffffbff;
  return;
}
