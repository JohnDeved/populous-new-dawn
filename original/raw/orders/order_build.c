#include "../original.h"

// 0043b3c0
/* Replace all orders of a person by order 6 */

undefined4 order_build(T_person *person,T_object *object)

{
  bool bVar1;
  char cVar2;
  uint uVar3;
  int iVar4;
  T_order *poVar5;
  ushort local_6;
  ushort local_4;
  ushort local_2;

  cVar2 = '\0';
  if ((person->flags4 & 0x800) == 0) {
    cVar2 = '\x01' - ((1 << (person->model & 0x1f) & order_types[6].people) == 0);
  }
  else if ((PART(order_types[6].flags,3,1) & 4) != 0) {
    cVar2 = '\x01';
  }
  iVar4 = 0;
  if (cVar2 != '\0') {
    uVar3 = 0;
    bVar1 = false;
    poVar5 = game_state.orders + (short)game_state.order_cursor;
    do {
      if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar5) {
        poVar5 = game_state.orders + 1;
      }
      if (poVar5->references == 0) {
        bVar1 = true;
        break;
      }
      iVar4 = iVar4 + 1;
      poVar5 = poVar5 + 1;
    } while (iVar4 < 800);
    if (bVar1) {
      poVar5->flags = 0;
      poVar5->command = 0;
      uVar3 = ((int)(poVar5 + -0xec0d2) + 4) / 10;
      poVar5->object = 0;
      game_state.order_cursor = (short)uVar3 + 1;
      if (799 < (short)game_state.order_cursor) {
        game_state.order_cursor = 1;
      }
    }
    if ((uVar3 & 0xffff) != 0) {
      local_4 = object->id;
      local_6 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
      local_2 = local_6;
      iVar4 = 0;
      fill_order((ushort)uVar3,6,(uint *)&local_4,0);
      person->order_cursor = 0;
      person->flags2 = person->flags2 | 0x10;
      do {
        if (person->orders[iVar4] != 0) {
          remove_person_order(person,(char)iVar4);
        }
        iVar4 = iVar4 + 1;
      } while (iVar4 < 8);
      if (person->immediate_order != 0) {
        remove_person_order(person,-1);
      }
      person->flags2 = person->flags2 & 0xf7ffffff;
      person->flags4 = person->flags4 & 0xfffffdff;
      attach_person_order(person,(ushort)uVar3,person->order_cursor);
      return 1;
    }
  }
  return 0;
}
