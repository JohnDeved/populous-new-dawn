#include "../original.h"

// 0044fa30
/* Clear cell flag 4, shade and light of every cell */

void clear_cell_flag_4_and_light(void)

{
  T_cell *pcVar1;
  int iVar2;

  iVar2 = 0x4000;
  pcVar1 = game_state.cells;
  do {
    pcVar1->flags = pcVar1->flags & 0xfffffffb;
    pcVar1->object_shadow = pcVar1->object_shadow & 0xf0;
    pcVar1->building = pcVar1->building & 0x3ff;
    iVar2 = iVar2 + -1;
    pcVar1 = pcVar1 + 1;
  } while (iVar2 != 0);
  return;
}
