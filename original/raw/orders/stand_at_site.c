#include "../original.h"

// 00439550
/* Stop on the first turn, then keep standing; always returns false */

uint stand_at_site(T_person *person)

{
  if ((person->assignment & 0x10) != 0) {
    person->assignment = person->assignment & 0xffef;
    person = (T_person *)stop_person_movement(person);
  }
  return (uint)person & 0xffffff00;
}
