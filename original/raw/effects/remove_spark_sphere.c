#include "../original.h"

// 0050d150
/* Remove effect 11 and its parts */

void remove_spark_sphere(T_object *param_1)

{
  T_object *object;

  object = object_by_id[*(ushort *)&param_1->field_0x6e];
  if (object_by_id[0] < object) {
    do {
      remove_object(object);
      object = object_by_id[*(ushort *)&object->field_0x6e];
    } while (object_by_id[0] < object);
  }
  remove_object(param_1);
  return;
}
