#include "../original.h"

// 0050c510
/* Set the burnable scenery in a cell on fire, then disappear */

void step_burn_cell(T_object *object)

{
  T_object *object_00;
  ushort local_2;

  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
  for (object_00 = object_by_id
                   [(short)(&game_state.cells[0].first_object)
                           [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
      object_00 != (T_object *)0x0; object_00 = object_by_id[object_00->cell_next]) {
    if (((object_00->class == 5) && ((object_00->field_0x90 & 4) == 0)) &&
       ((unit_type_array_scenery[object_00->model].flags & 0x20) != 0)) {
      ignite_scenery(object_00,'\0',0);
    }
  }
  remove_object(object);
  return;
}
