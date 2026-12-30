#include "../original.h"

// 004f6320
/* Start a wood task after 200 turns without progress */

void check_site_progress(T_tribe *param_1,ushort *param_2)

{
  int iVar1;
  int iVar2;

  iVar1 = count_active_tasks(param_1);
  param_2[3] = param_2[3] + (short)iVar1;
  if (200 < param_2[3]) {
    param_2[3] = 0;
    iVar1 = find_free_task(param_1);
    if (iVar1 != -1) {
      iVar2 = can_start_task(param_1,1,0);
      if (iVar2 != 0) {
        set_task(param_1,iVar1,1,(uint)*param_2,0x30,0x3fff,0);
        *(undefined1 *)&param_1->tasks[iVar1].elapsed = 0;
      }
    }
  }
  return;
}
