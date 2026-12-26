#include "../original.h"

// 00509290
/* Open the info panel of a busy school, Vault or Head by itself */

void open_activity_panel(T_building *param_1)

{
  char cVar1;
  ushort local_2;

  cVar1 = is_activity_panel_wanted(param_1);
  if ((cVar1 != '\0') && ((param_1->flags3 & 0x800000) == 0)) {
    cVar1 = open_info_panel(param_1,&local_2);
    if (cVar1 != '\0') {
      param_1->flags3 = param_1->flags3 | 0x800000;
      info_panels[(short)local_2].automatic = 1;
    }
  }
  return;
}
