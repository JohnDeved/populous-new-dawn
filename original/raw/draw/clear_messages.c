#include "../original.h"

// 00430bb0
void clear_messages(void)

{
  int iVar1;
  T_message **ppmVar2;
  byte (*pabVar3) [24];

  ppmVar2 = &youngest_message;
  for (iVar1 = 0x19e; iVar1 != 0; iVar1 = iVar1 + -1) {
    *ppmVar2 = (T_message *)0x0;
    ppmVar2 = ppmVar2 + 1;
  }
  *(undefined2 *)ppmVar2 = 0;
  pabVar3 = game_state.saved_messages;
  for (iVar1 = 0xc0; iVar1 != 0; iVar1 = iVar1 + -1) {
    *(byte *)((int)pabVar3 + 0) = 0;
    *(byte *)((int)pabVar3 + 1) = 0;
    *(byte *)((int)pabVar3 + 2) = 0;
    *(byte *)((int)pabVar3 + 3) = 0;
    pabVar3 = (byte (*) [24])(*pabVar3 + 4);
  }
  return;
}
