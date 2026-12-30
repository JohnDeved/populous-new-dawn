#include "../original.h"

// 0050e9e0
/* Set up Hypnotise at the centre of the cell */

void init_hypnotise(T_object *param_1)

{
  ushort y;
  int iVar1;
  ushort x;

  x = (param_1->x & 0xfe00) + 0x100;
  y = (param_1->y & 0xfe00) + 0x100;
  param_1->x = x;
  param_1->y = y;
  iVar1 = calc_point_height(x,y);
  param_1->height = (short)iVar1;
  set_object_model(&param_1->sprite,0x2c,0x4f0);
  *(undefined2 *)&param_1->field_0x6c = 0;
  param_1->speed = 0;
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x11;
    init_object_state(param_1);
  }
  play_sound(param_1,0x2a,0);
  return;
}
