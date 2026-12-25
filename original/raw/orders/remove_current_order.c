#include "../original.h"

// 00436470
/* Remove the immediate order or the one at the cursor, but not one of a repeating command */

void remove_current_order(T_person *person)

{
  bool bVar1;
  byte local_1;

  bVar1 = true;
  if (person->immediate_order == 0) {
    if ((order_types[person->order_state].flags & 0x8000) == 0) {
      local_1 = person->order_cursor;
    }
    else {
      bVar1 = false;
    }
  }
  else {
    local_1 = 0xff;
  }
  if (bVar1) {
    remove_person_order(person,local_1);
  }
  return;
}
