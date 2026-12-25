#include "../original.h"

// 0043dc20
/* Drop a human tribe member's other queued orders to board the same vehicle model */

void clear_following_boarding_orders(T_person *person,T_object *vehicle)

{
  byte bVar1;
  ushort uVar2;
  T_object *poVar3;
  short sVar4;
  uint uVar5;
  uint uVar6;
  T_object *poVar7;
  int iVar8;

  bVar1 = vehicle->model;
  if (game_state.tribes[person->tribe].player_type != 1) {
    iVar8 = 7;
    uVar6 = (uint)person->order_cursor;
    do {
      uVar6 = uVar6 + 1;
      if (7 < (int)uVar6) {
        uVar6 = 0;
      }
      uVar5 = (uint)person->orders[uVar6];
      if (uVar5 != 0) {
        if (((game_state.orders + uVar5 != (T_order *)0x0) &&
            ((game_state.orders[uVar5].flags & 1) == 0)) &&
           (game_state.orders[uVar5].command == 0x16)) {
          uVar2 = game_state.orders[uVar5].a;
          poVar7 = (T_object *)0x0;
          if (((uVar2 != 0) && (poVar3 = object_by_id[uVar2], (poVar3->flags2 & 1) == 0)) &&
             (poVar3->class != 0)) {
            poVar7 = poVar3;
          }
          if ((poVar7 != (T_object *)0x0) && (poVar7->model == bVar1)) {
            person->orders[uVar6] = 0;
            sVar4 = game_state.orders[uVar5].references + -1;
            game_state.orders[uVar5].references = sVar4;
            if (sVar4 == 0) {
              game_state.order_count = game_state.order_count - 1;
              uVar2 = game_state.orders[uVar5].object;
              if (uVar2 != 0) {
                delete_object(object_by_id[uVar2]);
              }
            }
          }
        }
      }
      iVar8 = iVar8 + -1;
    } while (iVar8 != 0);
  }
  return;
}
