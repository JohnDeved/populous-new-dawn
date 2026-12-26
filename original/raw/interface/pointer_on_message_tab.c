#include "../original.h"

// 00431de0
/* Test a screen position against one tab */

undefined1 pointer_on_message_tab(char param_1,short param_2,short param_3)

{
  int iVar1;
  int iVar2;
  undefined1 uVar3;

  iVar1 = (int)param_1;
  uVar3 = 0;
  iVar2 = parameterize_by_screen_width(DAT_00683b78);
  if (iVar2 <= param_2) {
    iVar2 = parameterize_by_screen_width(DAT_00683b78 + DAT_00683b7c);
    if (param_2 < iVar2) {
      iVar2 = parameterize_by_screen_height(messages[iVar1].y);
      if (iVar2 <= param_3) {
        iVar1 = parameterize_by_screen_height(messages[iVar1].height + messages[iVar1].y);
        if (param_3 < iVar1) {
          uVar3 = 1;
        }
      }
    }
  }
  return uVar3;
}
