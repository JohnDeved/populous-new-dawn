#include "../original.h"

// 004319e0
/* Meant to restore the message tabs from the state, but it clears the copy first, so all that is
   left is to forget them */

void load_messages(void)

{
  int i;
  byte *at;

  at = (byte *)&youngest_message;
  for (i = 0; i < 0x67a; i = i + 1) {
    at[i] = 0;
  }
  at = game_state.saved_messages[0];
  for (i = 0; i < 0x300; i = i + 1) {
    at[i] = 0;
  }
}
