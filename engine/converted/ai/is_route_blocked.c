#include "../original.h"

// 004f39f0
/* Person's order failed because no route was found */

undefined4 is_route_blocked(T_person *person)

{
  if ((person->state == 0x21) &&
     ((person->substate == 3 || ((person->substate == 2 && (4 < person->animation_mode)))))) {
    return 1;
  }
  return 0;
}
