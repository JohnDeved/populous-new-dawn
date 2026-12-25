#include "../original.h"

// 00466be0
/* Short dip after boarding, leaving or a hit */

void dip_vehicle(T_object *object)

{
  char cVar1;

  if (object->field_0xa0 != '\0') {
    *(uint *)&object->field_0x92 = *(uint *)&object->field_0x92 | 0x8000;
    cVar1 = object->field_0xa0 + '\x01';
    object->field_0xa0 = cVar1;
    if (((cVar1 == '\x04') && ((unit_type_array_vehicle[object->model].flags & 1) == 0)) &&
       (object->height < 1)) {
      create_object(7,0x41,0xff,(T_position *)&object->x);
    }
    switch(object->field_0xa0) {
    case 2:
      object->height = object->height + -0x10;
      return;
    case 3:
      object->height = object->height + -8;
      return;
    case 4:
      object->height = object->height + -4;
      return;
    case 5:
      object->field_0xa0 = 0;
    }
  }
  return;
}
