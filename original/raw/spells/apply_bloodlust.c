#include "../original.h"

// 00515690
/* Give a person Bloodlust and start its timer */

void apply_bloodlust(int tribe_num,T_person *person)

{
  person->flags3 = person->flags3 | 0x80000;
  person->bloodlust_time = (byte)bloodlust_time_x8;
  return;
}
