#include "../original.h"

// 004b8150
/* Prepare a plan for its state: work out its height, or free its ground cells for the building. */

void init_building_plan_state(T_building_plan *plan)

{
  undefined2 extraout_var;
  struct __attribute__((packed)) { undefined1 local_324[4]; undefined1 local_320[4]; undefined2 local_31c; char tail[794]; } frame_324;

  if (plan->state == 1) {
    building_plan_height(plan);
    return;
  }
  if (plan->state != 2) {
    return;
  }
  footprint_cells(CONCAT22((short)((uint)frame_324.local_324 >> 0x10),(ushort)plan->shape),plan->cell,
                  frame_324.local_320,frame_324.local_324);
  apply_plan_to_ground
            (frame_324.local_31c,CONCAT31((int3)(CONCAT22(extraout_var,frame_324.local_31c) >> 8),plan->building_model),
             plan->quarter_turn,plan->tribe,4);
  return;
}
