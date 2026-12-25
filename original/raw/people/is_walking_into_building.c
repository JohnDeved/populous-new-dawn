#include "../original.h"

// 004de680
/* Step 13 of order 8 at a training building or another building with type flag 1 */

undefined1 is_walking_into_building(T_person *person)

{
  uint uVar1;
  T_object *poVar2;
  T_order *poVar3;
  undefined1 uVar4;

  uVar4 = 0;
  if (person->state == 10) {
    poVar3 = (T_order *)0x0;
    uVar1 = (uint)person->immediate_order;
    if ((uVar1 != 0) || (uVar1 = (uint)person->orders[person->order_cursor], uVar1 != 0)) {
      poVar3 = game_state.orders + uVar1;
    }
    if (((poVar3 != (T_order *)0x0) && ((poVar3->flags & 1) == 0)) && (poVar3->command == 8)) {
      poVar2 = building_at_person((T_object *)person,'\0');
      if (((poVar2 != (T_object *)0x0) && ((unit_type_array_building[poVar2->model].flags & 1) != 0))
         && (person->substate == 0xd)) {
        uVar4 = 1;
      }
    }
  }
  return uVar4;
}
