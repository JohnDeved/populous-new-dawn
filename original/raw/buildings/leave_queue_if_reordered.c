#include "../original.h"

// 00409d40
/* Leave the queue when the person no longer has the enter order */

void leave_queue_if_reordered(T_person *person)

{
  bool bVar1;
  uint uVar2;
  T_order *poVar3;

  bVar1 = true;
  if (person->state == 10) {
    poVar3 = (T_order *)0x0;
    uVar2 = (uint)person->immediate_order;
    if ((uVar2 != 0) || (uVar2 = (uint)person->orders[person->order_cursor], uVar2 != 0)) {
      poVar3 = game_state.orders + uVar2;
    }
    if (((poVar3 == (T_order *)0x0) || (poVar3->command != 8)) ||
       ((int)(short)person->target != (uint)poVar3->a)) goto LAB_00409da1;
  }
  else if (person->state != 0xe) goto LAB_00409da1;
  bVar1 = false;
LAB_00409da1:
  if (bVar1) {
    prune_building_queue((T_building *)object_by_id[(short)person->target]);
    person->flags3 = person->flags3 & 0xffffffdf;
    person->reservation_next = 0;
  }
  return;
}
