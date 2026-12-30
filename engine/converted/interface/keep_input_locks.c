#include "../original.h"

// 004aef50
/* Put the owners of the input lock that a saved game keeps into the state (1), or lock for them
   again (0) */

void keep_input_locks(char into_state)

{
  if (into_state != 0) {
    PART(game_state,842018,4) = input_lock_owners & 0x1c2;
    return;
  }
  unlock_input(1);
  if (PART(game_state,842018,4) != 0) {
    lock_input(PART(game_state,842018,4));
  }
}
