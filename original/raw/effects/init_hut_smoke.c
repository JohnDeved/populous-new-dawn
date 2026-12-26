#include "../original.h"

// 0050c150
/* Set up hut smoke or one of its puffs at the smoke socket of the building */

void init_hut_smoke(T_object *param_1)

{
  uint uVar1;
  T_building *building;
  ushort uVar2;
  undefined2 local_a;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  uVar2 = param_1->render_flags;
  uVar1 = param_1->flags2;
  param_1->render_flags = uVar2 & 0x7fff;
  param_1->flags2 = uVar1 | 0x4000;
  param_1->render_flags = uVar2 & 0x7fef;
  if ((uVar1 & 0x100000) == 0) {
    empty_unit_function(param_1);
    param_1->state = 0x3d;
    init_object_state(param_1);
  }
  if (param_1->model == 0x4b) {
    *(undefined2 *)&param_1->field_0x6c = 0x10;
    uVar2 = 0x569;
  }
  else {
    *(undefined2 *)&param_1->field_0x6c = 0xffff;
    uVar2 = 0x531;
  }
  set_object_model(&param_1->sprite,0x28,uVar2);
  frame_8.local_8.x = param_1->x;
  frame_8.local_8.y = param_1->y;
  frame_8.local_8.height = param_1->height;
  local_a = CONCAT11((char)(param_1->y >> 8),(char)(param_1->x >> 8));
  uVar2 = (&game_state.cells[0].building)[((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2] & 0x3ff;
  if ((uVar2 != 0) && (building = (T_building *)object_by_id[uVar2], building->class == 2)) {
    building_socket_point(building,unit_type_array_building[building->model].socket,&frame_8.local_8);
  }
  move_object(param_1,&frame_8.local_8);
  return;
}
