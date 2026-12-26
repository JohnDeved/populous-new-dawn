#include "../original.h"

// 0040a0a0
/* Height of the platform in a workshop */

short workshop_platform_height(T_object *object)

{
  return (int)(short)unit_type_array_building[object->model].platform_height;
}
