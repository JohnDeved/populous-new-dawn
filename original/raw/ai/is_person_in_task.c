#include "../original.h"

// 004f2460
/* Test whether a person belongs to a task slot + 1 */

uint is_person_in_task(T_building *object,uint sub_index)

{
  return object->attacker == sub_index;
}
