#include "../original.h"

// 00447060
/* Every 4 turns lower the food and water counters; while both last, raise the counter at +0x82 */

void step_creature_needs(T_object *object)

{
  if ((object->counter & 3) == 0) {
    if ((object->state != 7) && (0 < *(short *)&object->field_0x8a)) {
      *(ushort *)&object->field_0x8a =
           *(short *)&object->field_0x8a -
           (ushort)(byte)unit_type_creature_ARRAY_005a7848[object->model].field_0x12;
    }
    if ((object->state != 4) && (0 < *(short *)&object->field_0x8c)) {
      *(ushort *)&object->field_0x8c =
           *(short *)&object->field_0x8c -
           (ushort)(byte)unit_type_creature_ARRAY_005a7848[object->model].field_0x13;
    }
    if (((0 < *(short *)&object->field_0x8a) && (0 < *(short *)&object->field_0x8c)) &&
       ((int)*(short *)&object->field_0x82 <
        (int)((uint)(byte)unit_type_creature_ARRAY_005a7848[object->model].field_0x15 * 2))) {
      *(short *)&object->field_0x82 = *(short *)&object->field_0x82 + 1;
    }
  }
  return;
}
