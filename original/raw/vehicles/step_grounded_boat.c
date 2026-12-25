#include "../original.h"

// 004648a0
/* State 8: tip over, return to rest if water comes back */

void step_grounded_boat(T_object *param_1)

{
  byte bVar1;
  ushort uVar2;
  int iVar3;
  undefined2 local_2;

  param_1->render_flags = param_1->render_flags & 0xffdf;
  if ((param_1->flags2 & 4) != 0) {
    iVar3 = calc_point_height(param_1->x,param_1->y);
    if (param_1->height < (short)iVar3) {
      param_1->height = (short)iVar3;
    }
  }
  local_2 = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
  if ((terrain_categories
       [(&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf].kind &
      1) == 0) {
    bVar1 = unit_type_array_vehicle[param_1->model].rest_state;
    if ((param_1->flags2 & 0x100000) == 0) {
      empty_unit_function(param_1);
      param_1->state = bVar1;
      init_object_state(param_1);
    }
    return;
  }
  uVar2 = *(ushort *)&param_1->field_0x6e;
  if ((uVar2 != 0) && (uVar2 < 0x200)) {
    *(ushort *)&param_1->field_0x6e = uVar2 + 8;
    *(ushort *)&param_1->field_0x6e = *(ushort *)&param_1->field_0x6e & 0x7ff;
    return;
  }
  if ((0x600 < uVar2) && (uVar2 < 0x800)) {
    *(ushort *)&param_1->field_0x6e = uVar2 - 8;
  }
  *(ushort *)&param_1->field_0x6e = *(ushort *)&param_1->field_0x6e & 0x7ff;
  return;
}
