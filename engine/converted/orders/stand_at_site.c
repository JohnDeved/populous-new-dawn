#include "../original.h"

// 00439550
/* Stop on the first turn, then keep standing; always returns false */

void stand_at_site(T_person *person)

{
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    stop_person_movement(person);
  }
  return;
}
