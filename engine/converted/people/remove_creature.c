#include "../original.h"

// 00448ca0
/* Count a creature as removed and remove its object */

void remove_creature(T_object *object)

{
  *(int *)(*(int *)(unit_type_creature_ARRAY_005a7848 + object->model) + 8) =
       *(int *)(*(int *)(unit_type_creature_ARRAY_005a7848 + object->model) + 8) + 1;
  remove_object(object);
  return;
}
