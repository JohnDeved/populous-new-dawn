#include "../original.h"

// 00439270
/* Walk on for the turns in timer; true when over */

bool step_timed_walk(T_person *person)

{
  short *psVar1;

  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    start_walking(person);
  }
  psVar1 = &person->timer;
  *psVar1 = *psVar1 + -1;
  return *psVar1 == 0;
}
