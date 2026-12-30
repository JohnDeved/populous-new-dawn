#include "../original.h"

// 004d47d0
/* Free the resting slot if the new state asks for it */

void give_up_resting_slot(T_person *person)

{
  char cVar1;

  if ((((person->assignment & 1) != 0) && ((person_state_types[person->state].flags & 4) != 0)) &&
     ((person_types[person->model].flags & 0x400) == 0)) {
    person->assignment = person->assignment & 0xfffe;
    cVar1 = '\x01';
    if (person->state == 10) {
      cVar1 = (char)person->orders[person->order_cursor];
    }
    if (cVar1 != '\0') {
      rebuild_resting_slots(person->resting_cell);
    }
  }
  return;
}
