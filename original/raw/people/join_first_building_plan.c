#include "../original.h"

// 004d9b50
/* Computer tribe: send a housed person to its first building plan with few workers */

undefined4 join_first_building_plan(T_object *object)

{
  T_object *object_00;

  object_00 = objects_active;
  if (object->model == 7) {
    return 0;
  }
  while( true ) {
    if (object_00 == (T_object *)0x0) {
      return 1;
    }
    if (((object_00->class == 9) && (object_00->tribe == object->tribe)) &&
       ((ushort)(byte)object_00->field_0x9a <
        unit_type_array_building[(byte)object_00->field_0x9e].builders_maximum >> 2)) break;
    object_00 = object_00->next;
  }
  order_build((T_person *)object,object_00);
  return 2;
}
