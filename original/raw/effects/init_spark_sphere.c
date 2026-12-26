#include "../original.h"

// 0050cea0
/* Set up effect 11 */

void init_spark_sphere(T_object *object)

{
  int iVar1;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 10;
  }
  iVar1 = calc_point_height(object->x,object->y);
  *(undefined2 *)&object->field_0x6c = 0x20;
  object->flags4 = object->flags4 & 0xfffffbff;
  object->height = (short)iVar1;
  object->field_0x72 = 0x10;
  *(undefined2 *)&object->field_0x74 = 0x100;
  object->height = object->height + 700;
  *(undefined2 *)&object->field_0x76 = 0x38;
  return;
}
