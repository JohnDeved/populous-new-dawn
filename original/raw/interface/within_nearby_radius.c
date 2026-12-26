#include "../original.h"

// 00451ac0
/* True for the Shaman, or without the nearby mode, or within 12 cells */

undefined1 within_nearby_radius(T_object *object,ushort *param_2,int param_3)

{
  int iVar1;
  undefined1 uVar2;
  ushort place_4[2];

  uVar2 = 0;
  if (object->model == 7) {
    return 1;
  }
  if (param_3 == 0) {
    uVar2 = 1;
  }
  else {
    place_4[0] = (*param_2 & 0xfe00) + 0x100;
    place_4[1] = (param_2[1] & 0xfe00) + 0x100;
    iVar1 = calc_squared_distance_toroidal((T_position *)&object->x,(T_position *)place_4);
    if (iVar1 < 0x2400000) {
      return 1;
    }
  }
  return uVar2;
}
