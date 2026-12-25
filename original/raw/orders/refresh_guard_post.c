#include "../original.h"

// 0043d050
/* Set the age of the guard post in the order's cell to 0 */

uint32_t refresh_guard_post(undefined4 param_1)

{
  T_object *poVar1;
  undefined2 local_6;
  struct __attribute__((packed)) { undefined1 local_4; undefined1 uStack_3; undefined2 local_2; } frame_4;
  undefined1 uStack_1;

  order_target_position(param_1,&frame_4.local_4);
  local_6 = CONCAT11(uStack_1,frame_4.uStack_3);
  poVar1 = object_by_id
           [(short)(&game_state.cells[0].first_object)
                   [((local_6 & 0xfe) * 2 | local_6 & 0xfe00) * 2]];
  if (poVar1 != (T_object *)0x0) {
    while ((poVar1->class != 10 || (poVar1->model != 0x10))) {
      poVar1 = object_by_id[poVar1->cell_next];
      if (poVar1 == (T_object *)0x0) {
        return;
      }
    }
    *(undefined2 *)&poVar1->field_0x70 = 0;
  }
  return;
}
