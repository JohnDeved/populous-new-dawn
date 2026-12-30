#include "../original.h"

// 00449240
/* Insert a flyby event sorted by start time; at most 32 */

void add_flyby_event(char param_1,undefined2 param_2,short param_3,undefined2 param_4,char param_5)

{
  char *pcVar1;
  char *pcVar2;
  char *pcVar3;

  if (((PART(game_state,838239,1) & 1) == 0) && ((char)PART(game_state,838235,1) < ' ')) {
    pcVar2 = &game_state.field_0xcca6a;
    pcVar1 = (char *)0x0;
    do {
      pcVar3 = pcVar1;
      if (pcVar1 != (char *)0x0) goto LAB_004492b5;
      pcVar3 = pcVar2;
      if ((*pcVar2 != '\0') && (pcVar3 = pcVar1, param_3 < *(short *)(pcVar2 + 4))) {
        for (pcVar1 = (char *)((int)(game_state.scripts + 3) + (char)PART(game_state,838235,1) * 8 + 8);
            pcVar3 = pcVar2, pcVar2 <= pcVar1; pcVar1 = pcVar1 + -8) {
          *(undefined4 *)(pcVar1 + 8) = *(undefined4 *)pcVar1;
          *(undefined4 *)(pcVar1 + 0xc) = *(undefined4 *)(pcVar1 + 4);
        }
      }
      pcVar2 = pcVar2 + 8;
      pcVar1 = pcVar3;
    } while (pcVar2 < &game_state.field_0xccb6a);
    if (pcVar3 != (char *)0x0) {
LAB_004492b5:
      PART(game_state,838235,1) = PART(game_state,838235,1) + '\x01';
      *pcVar3 = param_1;
      *(undefined2 *)(pcVar3 + 2) = param_2;
      pcVar3[1] = param_5;
      *(short *)(pcVar3 + 4) = param_3;
      *(undefined2 *)(pcVar3 + 6) = param_4;
    }
  }
  return;
}
