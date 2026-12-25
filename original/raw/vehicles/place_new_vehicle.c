#include "../original.h"

// 00463ba0
/* Move a new vehicle to a landing place, set height, heading, mesh and life */

void place_new_vehicle(T_object *param_1)

{
  ushort *pos;
  uint uVar1;
  ushort uVar2;
  int iVar3;
  undefined2 local_2;

  param_1->field_0xa1 = param_1->tribe;
  if ((param_1->field_0x94 & 0x20) == 0) {
    find_vehicle_landing(param_1,(uint *)&param_1->x,(uint *)&param_1->x,0);
  }
  pos = &param_1->x;
  insert_object_in_cell(param_1,pos);
  iVar3 = calc_point_height(*pos,param_1->y);
  param_1->flags4 = param_1->flags4 & 0xfffffbff;
  param_1->height = (short)iVar3;
  local_2 = CONCAT11((char)(param_1->y >> 8),(char)(*pos >> 8));
  if (terrain_categories
      [(&game_state.cells[0].category)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf].
      shore_direction < 0) {
    uVar2 = 0;
  }
  else {
    uVar2 = (ushort)(((int)terrain_categories
                           [(&game_state.cells[0].category)
                            [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 4] & 0xf].shore_direction +
                      4U & 7) << 8);
  }
  param_1->angle = uVar2;
  set_object_model(&param_1->sprite,2,unit_type_array_vehicle[param_1->model].mesh);
  *(uint *)&param_1->field_0x92 = *(uint *)&param_1->field_0x92 | 0x80;
  uVar1 = unit_type_array_vehicle[param_1->model].life;
  *(byte *)&param_1->render_flags = (byte)param_1->render_flags | 0x80;
  *(short *)&param_1->field_0x98 = (short)uVar1;
  return;
}
