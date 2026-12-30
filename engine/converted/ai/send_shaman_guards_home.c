#include "../original.h"

// 004f3280
/* Send shaman guards home */

void send_shaman_guards_home(T_tribe *tribe)

{
  T_person *person;
  uint uVar1;
  T_order *poVar2;
  ushort local_6;
  struct __attribute__((packed)) { short local_4; ushort local_2; } place_4;

  if (tribe->base_set == 0) {
    place_4.local_2 = tribe->shaman_start_cell;
  }
  else {
    place_4.local_2 = tribe->base_cell;
  }
  local_6 = place_4.local_2 & 0xfffe;
  place_4.local_4 = local_6 << 8;
  place_4.local_2 = place_4.local_2 & 0xfe00;
  for (person = tribe->people; person != (T_person *)0x0; person = (T_person *)person->next_in_list) {
    if ((person->state == 10) || (person->state == 0x21)) {
      poVar2 = (T_order *)0x0;
      uVar1 = (uint)person->immediate_order;
      if ((uVar1 != 0) || (uVar1 = (uint)person->orders[person->order_cursor], uVar1 != 0)) {
        poVar2 = game_state.orders + uVar1;
      }
      if (((poVar2 != (T_order *)0x0) && ((poVar2->flags & 1) == 0)) && (poVar2->command == 0x1e)) {
        order_walk_to(person,(uint *)&place_4.local_4);
      }
    }
  }
  return;
}
