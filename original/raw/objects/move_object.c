#include "../original.h"

// 004ee580
/* Move an object and update the cell lists */

uint move_object(T_object *object,T_position *param_2)

{
  ushort uVar1;
  ushort uVar2;
  uint uVar3;
  uint uVar4;
  undefined2 local_e;
  undefined2 local_c;
  undefined4 local_8;
  short local_4;

  uVar3 = 0;
  if ((object->flags3 & 0x200) == 0) {
    PART(local_8,0,2) = object->x;
    PART(local_8,2,2) = object->y;
    local_4 = object->height;
  }
  uVar1 = object->x;
  if ((((param_2->x ^ uVar1) & 0xfe00) != 0) || (((param_2->y ^ object->y) & 0xfe00) != 0)) {
    uVar3 = 1;
    local_e = CONCAT11((char)(object->y >> 8),(char)(uVar1 >> 8));
    if (object->cell_previous == 0) {
      (&game_state.cells[0].first_object)[((local_e & 0xfe) * 2 | local_e & 0xfe00) * 2] =
           object->cell_next;
    }
    else {
      object_by_id[object->cell_previous]->cell_next = object->cell_next;
    }
    if (object->cell_next != 0) {
      object_by_id[object->cell_next]->cell_previous = object->cell_previous;
    }
    object->flags2 = object->flags2 & 0xfffdffff;
    uVar1 = object->id;
    local_c = CONCAT11((char)(param_2->y >> 8),(char)(param_2->x >> 8));
    uVar4 = (local_c & 0xfe) * 2 | local_c & 0xfe00;
    object->cell_previous = 0;
    uVar2 = (&game_state.cells[0].first_object)[uVar4 * 2];
    object->cell_next = uVar2;
    if (uVar2 != 0) {
      object_by_id[uVar2]->cell_previous = uVar1;
    }
    (&game_state.cells[0].first_object)[uVar4 * 2] = uVar1;
    object->flags2 = object->flags2 | 0x20000;
  }
  uVar1 = param_2->y;
  object->x = param_2->x;
  object->y = uVar1;
  object->height = param_2->height;
  if (((object->flags3 & 0x100) != 0) && ((object->flags3 & 0x200) == 0)) {
    object->velocity_x = object->x - (short)local_8;
    object->velocity_y = object->y - PART(local_8,2,2);
    object->velocity_height = object->height - local_4;
  }
  return uVar3;
}
