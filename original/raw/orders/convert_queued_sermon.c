#include "../original.h"

// 00436870
/* Replace order 31 by order 8 (point in an own building) or order 3 */

void convert_queued_sermon(T_person *person)

{
  ushort uVar1;
  bool bVar2;
  bool bVar3;
  uint uVar4;
  byte command;
  int iVar5;
  T_object *poVar6;
  T_order *poVar7;
  undefined2 local_a;
  uint local_4;

  uVar1 = person->orders[person->order_cursor];
  if (game_state.orders[uVar1].command == 0x1f) {
    bVar3 = false;
    local_a = CONCAT11((char)(game_state.orders[uVar1].b >> 8),
                       (char)(game_state.orders[uVar1].a >> 8));
    uVar4 = (local_a & 0xfe) * 2 | local_a & 0xfe00;
    if ((*(byte *)((int)&game_state.cells[0].flags + uVar4 * 4 + 1) & 2) == 0) {
      poVar6 = (T_object *)0x0;
    }
    else {
      poVar6 = object_by_id[(&game_state.cells[0].building)[uVar4 * 2] & 0x3ff];
      if ((poVar6 != (T_object *)0x0) && (person->tribe == poVar6->tribe)) {
        bVar3 = true;
      }
    }
    remove_person_order(person,person->order_cursor);
    uVar4 = 0;
    bVar2 = false;
    iVar5 = 0;
    poVar7 = game_state.orders + (short)game_state.order_cursor;
    do {
      if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar7) {
        poVar7 = game_state.orders + 1;
      }
      if (poVar7->references == 0) {
        bVar2 = true;
        break;
      }
      iVar5 = iVar5 + 1;
      poVar7 = poVar7 + 1;
    } while (iVar5 < 800);
    if (bVar2) {
      poVar7->flags = 0;
      poVar7->command = 0;
      uVar4 = ((int)(poVar7 + -0xec0d2) + 4) / 10;
      poVar7->object = 0;
      game_state.order_cursor = (short)uVar4 + 1;
      if (799 < (short)game_state.order_cursor) {
        game_state.order_cursor = 1;
      }
    }
    if ((uVar4 & 0xffff) != 0) {
      if (bVar3) {
        command = 8;
        local_4 = CONCAT22(PART(local_4,2,2),poVar6->id);
      }
      else {
        command = 3;
        PART(local_4,0,2) = game_state.orders[uVar1].a;
        PART(local_4,2,2) = game_state.orders[uVar1].b;
      }
      fill_order((ushort)uVar4,command,&local_4,0);
      attach_person_order(person,(ushort)uVar4,person->order_cursor);
    }
  }
  return;
}
