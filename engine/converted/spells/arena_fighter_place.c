#include "../original.h"

// 004783a0
/* Position in the arena for a tribe's fighter by number: 0 the Shaman, below 0 a random one farther
   out */

void arena_fighter_place(T_object *object,int param_2,int param_3,ushort *param_4)

{
  int iVar1;
  uint uVar2;
  short length;
  ushort local_c;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  frame_8.local_8.x = object->x;
  frame_8.local_8.y = object->y;
  frame_8.local_8.height = object->height;
  switch((&object->field_0x80)[param_3]) {
  case 0:
    local_c = 0;
    break;
  case 1:
    local_c = 0x400;
    break;
  case 2:
    local_c = 0x200;
    break;
  case 3:
    local_c = 0x600;
  }
  if (param_2 < 1) {
    if (param_2 < 0) {
      uVar2 = game_state.random * 0x24a1 + 0x24df;
      game_state.random = uVar2 >> 0xd | uVar2 * 0x80000;
      length = 0xec0;
      local_c = (local_c - (short)(game_state.random % 0x11c)) - 0x8e;
    }
    else {
      length = 0xd40;
      local_c = local_c - 0x8e & 0x7ff;
    }
  }
  else {
    uVar2 = game_state.tribes[param_3].people_count;
    iVar1 = (int)(uVar2 + ((int)uVar2 >> 0x1f & 7U)) >> 3;
    if (iVar1 < 6) {
      iVar1 = 6;
    }
    move_by_angle(&frame_8.local_8,((short)((param_2 + -1) % iVar1) * (short)(0xaa / (longlong)iVar1) +
                           local_c) - 0x55 & 0x7ff,0xa00);
    length = (short)((param_2 + -1) / iVar1) * 0xa0;
  }
  move_by_angle(&frame_8.local_8,local_c,length);
  *param_4 = frame_8.local_8.x;
  param_4[1] = frame_8.local_8.y;
  return;
}
