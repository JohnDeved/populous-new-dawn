#include "../original.h"

// 00461510
/* Per-turn cooldowns, then the computer player of each computer tribe */

void process_tribes(void)

{
  int iVar1;
  char cVar2;
  T_tribe *tribe;
  byte local_1;

  if ((((byte)session_flags & 2) == 0) && ((PART(load_level_flags,1,1) & 2) == 0)) {
    iVar1 = 0x89d1c8;
    cVar2 = '\x04';
    do {
      if ((*(char *)(iVar1 + 0xc20) != '\0') && (*(char *)(iVar1 + 0xc5e) != '\0')) {
        *(char *)(iVar1 + 0xc5e) = *(char *)(iVar1 + 0xc5e) + -1;
      }
      iVar1 = iVar1 + 0xc65;
      cVar2 = cVar2 + -1;
    } while (cVar2 != '\0');
    if ((((byte)game_state.game_flags & 0x20) == 0) && ((PART(level_flags_2,2,1) & 0x10) == 0)) {
      local_1 = 0;
      tribe = game_state.tribes;
      if (game_state.tribes_in_level != 0) {
        do {
          cVar2 = is_tribe_out((uint)local_1);
          if ((cVar2 == '\0') && ((tribe->flags2 & 0x40) == 0)) {
            if (game_state.tribes[local_1].player_type == 1) {
              process_computer_tribe(tribe);
            }
            else {
              refresh_building_territory(tribe);
            }
          }
          tribe = tribe + 1;
          local_1 = local_1 + 1;
        } while (local_1 < game_state.tribes_in_level);
      }
    }
  }
  return;
}
