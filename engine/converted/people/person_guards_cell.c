#include "../original.h"

// 004daab0
/* Test whether a person in state 10 or 14 has a guard (11) or patrol (25) order for a cell */

undefined1 person_guards_cell(int param_1,ushort param_2)

{
  byte bVar1;
  ushort *puVar2;
  int iVar3;
  uint uVar4;
  ushort local_2;

  if ((*(char *)(param_1 + 0x2c) != '\x0e') && (*(char *)(param_1 + 0x2c) != '\n')) {
    return 0;
  }
  iVar3 = 0;
  puVar2 = (ushort *)(param_1 + 0x8b);
  do {
    uVar4 = (uint)*puVar2;
    if (uVar4 != 0) {
      if (((game_state.orders[uVar4].flags & 1) == 0) && (game_state.orders[uVar4].references != 0))
      {
        bVar1 = game_state.orders[uVar4].command;
        if (bVar1 == 0xb) {
          if (game_state.orders[uVar4].a == param_2) {
            return 1;
          }
        }
        else if ((bVar1 == 0x19) &&
                (local_2 = CONCAT11((char)(game_state.orders[uVar4].b >> 8),
                                    (char)(game_state.orders[uVar4].a >> 8)) & 0xfefe,
                local_2 == param_2)) {
          return 1;
        }
      }
    }
    puVar2 = puVar2 + 1;
    iVar3 = iVar3 + 1;
    if (7 < iVar3) {
      return 0;
    }
  } while( true );
}
