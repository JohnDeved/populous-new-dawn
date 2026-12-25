#include "../original.h"

// 0043b540
/* Replace all orders of a person by order 19: attack around a cell, extents 4 x 4 */

void order_attack_area(T_person *person,ushort param_2)

{
  bool bVar1;
  uint uVar2;
  int iVar3;
  T_order *poVar4;
  struct __attribute__((packed)) { ushort local_4; undefined1 local_2; undefined1 local_1; } frame_4;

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
LAB_0043b586:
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
        return;
      }
      frame_4.local_4 = param_2;
      frame_4.local_2 = 4;
      iVar3 = 0;
      frame_4.local_1 = 4;
      fill_order((ushort)uVar2,0x13,(uint *)&frame_4.local_4,0);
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
      return;
    }
  }
  bVar1 = true;
  goto LAB_0043b586;
}
