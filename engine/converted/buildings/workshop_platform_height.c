#include "../original.h"

// 0040a0a0
/* Height of the platform in a workshop */

short workshop_platform_height(T_object *object)

{
  return (int)(short)building_types[object->model].platform_height;
}
