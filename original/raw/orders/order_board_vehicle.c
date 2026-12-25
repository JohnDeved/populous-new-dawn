#include "../original.h"

// 0043ba10
/* Replace all orders of a person by order 22: board this vehicle */

undefined4 order_board_vehicle(T_person *person,T_object *object)

{
  bool bVar1;
  uint uVar2;
  int iVar3;
  T_order *poVar4;
  ushort local_6;
  ushort local_4;
  ushort local_2;

  iVar3 = 0;
  uVar2 = 0;
  poVar4 = game_state.orders + (short)game_state.order_cursor;
  bVar1 = false;
  while( true ) {
    if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar4) {
      poVar4 = game_state.orders + 1;
    }
    if (poVar4->references == 0) break;
    iVar3 = iVar3 + 1;
    poVar4 = poVar4 + 1;
    if (799 < iVar3) {
LAB_0043ba56:
      if (bVar1) {
        poVar4->flags = 0;
        uVar2 = ((int)(poVar4 + -0xec0d2) + 4) / 10;
        poVar4->command = 0;
        game_state.order_cursor = (short)uVar2 + 1;
        poVar4->object = 0;
        if (799 < (short)game_state.order_cursor) {
          game_state.order_cursor = 1;
        }
      }
      if ((uVar2 & 0xffff) == 0) {
        return 0;
      }
      local_4 = object->id;
      local_6 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
      local_2 = local_6;
      iVar3 = 0;
      fill_order((ushort)uVar2,0x16,(uint *)&local_4,0);
      person->flags2 = person->flags2 | 0x10;
      person->order_cursor = 0;
      do {
        if (person->orders[iVar3] != 0) {
          remove_person_order(person,(char)iVar3);
        }
        iVar3 = iVar3 + 1;
      } while (iVar3 < 8);
      if (person->immediate_order != 0) {
        remove_person_order(person,-1);
      }
      person->flags2 = person->flags2 & 0xf7ffffff;
      person->flags4 = person->flags4 & 0xfffffdff;
      attach_person_order(person,(ushort)uVar2,person->order_cursor);
      return 1;
    }
  }
  bVar1 = true;
  goto LAB_0043ba56;
}
