#include "../original.h"

// 005156f0
/* Give a person a Shield and start its timer */

void apply_shield(int tribe_num,T_person *person)

{
  person->flags3 = person->flags3 | 0x8000;
  person->shield_time = (byte)shield_time_x8;
  return;
}
