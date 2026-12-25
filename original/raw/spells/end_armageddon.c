#include "../original.h"

// 00477780
/* End the final battle: unlock input, send survivors to the centre, delete the controller */

uint32_t end_armageddon(char param_1)

{
  char cVar1;
  ushort order_index;
  T_tribe *tribe;
  int iVar2;
  uint local_4;

  if ((game_state.game_flags & 2) != 0) {
    game_state.game_flags = game_state.game_flags & 0xfffffffd;
    level_flags_2 = level_flags_2 & 0xfdafffff;
    change_display_setting(8,0,0xffffffff);
    unlock_input(0x100);
    if (param_1 == '\0') {
      iVar2 = 0;
      tribe = game_state.tribes;
      if (game_state.tribe_count != 0) {
        do {
          cVar1 = is_tribe_out(iVar2);
          if (cVar1 == '\0') {
            if (tribe->shaman != (T_person *)0x0) {
              order_index = allocate_person_order();
              if (order_index != 0) {
                PART(local_4,0,2) = (game_state.armageddon)->x;
                PART(local_4,2,2) = (game_state.armageddon)->y;
                fill_order(order_index,3,&local_4,0);
                attach_person_order(tribe->shaman,order_index,'\0');
              }
            }
            release_people_in_state(tribe,0x27);
          }
          iVar2 = iVar2 + 1;
          tribe = tribe + 1;
        } while (iVar2 < (int)(uint)game_state.tribe_count);
      }
    }
    if (game_state.armageddon != (T_object *)0x0) {
      delete_object(game_state.armageddon);
    }
  }
  game_state.armageddon = (T_object *)0x0;
  return;
}
