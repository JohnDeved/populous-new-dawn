#include "../original.h"

// 004afff0
/* Bracket on an object or a marker on the ground after a right click */

void mark_inspected_place(ushort *param_1,ushort param_2)

{
  bool bVar1;
  T_object *poVar2;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar1 = false;
  if (param_2 == 0) {
    if (param_1 != (ushort *)0x0) {
      pointer_mark_object = 0;
      frame_8.local_8.x = *param_1;
      bVar1 = true;
      frame_8.local_8.y = param_1[1];
      frame_8.local_8.height = 0;
      poVar2 = create_secondary_object(7,0x3d,player_tribe,&frame_8.local_8);
      if (poVar2 != (T_object *)0x0) {
        poVar2->height = poVar2->height + -0xa0;
        *(undefined2 *)&poVar2->field_0x6c = 4;
      }
    }
  }
  else {
    pointer_mark_object = param_2;
    bVar1 = true;
  }
  if (bVar1) {
    pointer_mark_timer = 5;
    play_sound(0,0x6a,1);
  }
  return;
}
