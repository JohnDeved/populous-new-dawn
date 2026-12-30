#include "../original.h"

// 00504010
/* Close all info panels, running their closing steps */

void close_info_panels(void)

{
  T_info_panel *piVar1;
  int iVar2;
  uint uVar3;

  iVar2 = 0;
  piVar1 = info_panels;
  session_flags = session_flags & 0xfffffffd;
  uVar3 = (uint)info_panel_count;
  if (uVar3 != 0) {
    do {
      if (piVar1->used != 0) {
        iVar2 = iVar2 + 1;
        piVar1->automatic = 0;
      }
      piVar1 = piVar1 + 1;
    } while (iVar2 < (int)uVar3);
  }
  while (info_panel_count != 0) {
    step_info_panels();
  }
  return;
}
