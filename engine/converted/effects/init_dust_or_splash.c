#include "../original.h"

// 005136d0
/* Dust on land, splash on water */

void init_dust_or_splash(T_object *param_1)

{
  byte bVar1;
  int iVar2;
  uint uVar3;
  undefined2 local_2;

  iVar2 = calc_point_height(param_1->x,param_1->y);
  param_1->height = (short)iVar2;
  if ((param_1->flags2 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x28;
    init_object_state(param_1);
  }
  set_object_model(&param_1->sprite,0x20,0x480);
  local_2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
  uVar3 = (local_2 & 0xfe) * 2 | local_2 & 0xfe00;
  iVar2 = uVar3 * 4;
  if ((terrain_categories[(&game_state.cells[0].category)[uVar3 * 4] & 0xf].kind & 2) == 0) {
    bVar1 = (&game_state.cells[0].cliff)[iVar2];
    if (bVar1 < 0xd5) {
      if (200 < bVar1) {
        param_1->palette = 3;
      }
    }
    else {
      param_1->palette = 0xff;
    }
    bVar1 = (&game_state.cells[0].cliff)[iVar2];
    param_1->palette = 0xfe;
    if (bVar1 < 0x80) {
      param_1->palette = 4;
    }
  }
  else {
    param_1->palette = 5;
    play_sound(param_1,0x2c,0);
  }
  *(undefined2 *)&param_1->field_0x6c = 8;
  param_1->speed = 0;
  return;
}
