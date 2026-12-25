#include "../original.h"

// 00436c20
/* Find an order record without references and return its index, 0 if none */

short allocate_person_order(void)

{
  bool bVar1;
  int iVar2;
  int iVar3;
  T_order *poVar4;

  iVar3 = 0;
  iVar2 = 0;
  bVar1 = false;
  poVar4 = game_state.orders + (short)game_state.order_cursor;
  while( true ) {
    if ((undefined1 *)((int)&game_state.orders[799].b + 1) < poVar4) {
      poVar4 = game_state.orders + 1;
    }
    if (poVar4->references == 0) break;
    iVar3 = iVar3 + 1;
    poVar4 = poVar4 + 1;
    if (799 < iVar3) {
LAB_00436c62:
      if (bVar1) {
        poVar4->flags = 0;
        poVar4->command = 0;
        iVar2 = ((int)(poVar4 + -0xec0d2) + 4) / 10;
        poVar4->object = 0;
        game_state.order_cursor = (short)iVar2 + 1;
        if (799 < (short)game_state.order_cursor) {
          game_state.order_cursor = 1;
        }
      }
      return iVar2;
    }
  }
  bVar1 = true;
  goto LAB_00436c62;
}
