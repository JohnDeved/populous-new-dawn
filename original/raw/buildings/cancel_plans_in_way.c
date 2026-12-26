#include "../original.h"

// 004ba7a0
/* Remove plans without a building under a new footprint: own ones only, or with the last argument
   those of any tribe on the whole shape; stop their builders */

void cancel_plans_in_way(undefined4 cell,char model,char quarter_turn,undefined4 tribe,char all)

{
  T_object *found;
  ushort plan_id;
  int shape;
  int n;
  int i;
  T_object *plan;
  T_object *builder;
  ushort *builders;
  undefined2 corner;
  int count;
  struct { T_cell *cell; ushort at; ushort mask; } cells [100];

  shape = (int)objs0_mem[unit_type_array_building[model].first_model].shapes[quarter_turn];
  corner = CONCAT11((char)(cell >> 8) - shapes[shape].origin_y,(char)cell - shapes[shape].origin_x);
  if (all == '\0') {
    footprint_cells(shape,corner,cells,&count);
  }
  else {
    shape_cells(shape,corner,cells,&count);
  }
  for (n = 0; n < count; n = n + 1) {
    if ((cells[n].cell->flags & 0x400) != 0) {
      plan = (T_object *)0x0;
      plan_id = cells[n].cell->building & 0x3ff;
      if (((plan_id != 0) && (found = object_by_id[plan_id], (found->flags2 & 1) == 0)) &&
         (found->class != 0)) {
        plan = found;
      }
      if (((plan != (T_object *)0x0) && ((plan->tribe == (sbyte)tribe || (all != '\0')))) &&
         (((T_building_plan *)plan)->building == 0)) {
        builders = ((T_building_plan *)plan)->builders;
        for (i = 0; i < 0x14; i = i + 1) {
          builder = (T_object *)0x0;
          if (((builders[i] != 0) && (found = object_by_id[builders[i]], (found->flags2 & 1) == 0)) &&
             (found->class != 0)) {
            builder = found;
          }
          if ((builder != (T_object *)0x0) && ((builder->flags2 & 0x100000) == 0)) {
            ((T_person *)builder)->previous_state = builder->state;
            empty_unit_function(builder);
            builder->state = 0x23;
            init_object_state(builder);
          }
        }
        cell = CONCAT22(cell >> 0x10,cells[n].at);
        apply_plan_to_ground(cell,0,0,tribe,3);
      }
    }
  }
  return;
}
