#include "../original.h"

// 004f27a0
/* Script command 1141: clear the selection mark (+0x7a bit 0x80) of all of tribe 0's people */

void clear_blue_selection_marks(void)

{
  T_person *ppVar1;

  for (ppVar1 = game_state.tribes[0].people; ppVar1 != (T_person *)0x0;
      ppVar1 = (T_person *)ppVar1->next_in_list) {
    ppVar1->selection_flags = ppVar1->selection_flags & 0x7f;
  }
  return;
}
