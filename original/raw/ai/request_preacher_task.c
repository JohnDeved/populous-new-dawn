#include "../original.h"

// 004f4520
/* Start a task that sends a Preacher to a marker without an own sermon */

void request_preacher_task(T_tribe *param_1,int param_2)

{
  ushort *puVar1;
  int iVar2;
  int index;
  int iVar3;

  puVar1 = level_header.markers + param_2;
  iVar2 = has_sermon_at(param_1,*puVar1,1);
  if (iVar2 == 0) {
    iVar2 = select_computer_person(param_1,4,4,0xffffffff,1,*puVar1,0x47);
    if (iVar2 != 0) {
      index = find_free_task(param_1);
      if (index != -1) {
        iVar3 = can_start_task(param_1,0xb,0);
        if (iVar3 != 0) {
          set_task(param_1,index,0xb,(uint)*(ushort *)(iVar2 + 0x24),(uint)*puVar1,0,4);
          param_1->tasks[index].scratch = 0;
        }
      }
    }
  }
  return;
}
