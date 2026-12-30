#include "../original.h"

// 004438a0
void apply_shamanless_option(void)

{
  char cVar1;
  T_tribe *tribe;
  int iVar2;

  tribe = game_state.tribes;
  iVar2 = 0;
  cVar1 = '\x01' - ((level_flags & 0x8000) == 0);
  if (game_state.tribe_count != 0) {
    do {
      if (tribe->player_type == 2) {
        set_shamanless_casting(tribe,cVar1);
      }
      iVar2 = iVar2 + 1;
      tribe = tribe + 1;
    } while (iVar2 < (int)(uint)game_state.tribe_count);
  }
  if (cVar1 != '\0') {
    PART(game_state,858458,1) = PART(game_state,858458,1) | 2;
    return;
  }
  PART(game_state,858458,1) = PART(game_state,858458,1) & 0xfd;
  return;
}
