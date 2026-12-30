#include "../original.h"

// 00462790
/* Fill the common part of a task; scratch bytes keep old values */

void __cdecl
set_task(T_tribe *tribe,int index,byte type,uint param_4,uint unit_type,uint param_6,ushort param_7)

{
  uint uVar1;

  uVar1 = tribe->tasks[index].flags;
  tribe->tasks[index].flags = uVar1 | 1;
  tribe->tasks[index].flags = uVar1 & 0xfffffffd | 1;
  tribe->tasks[index].type = type;
  tribe->tasks[index].target = param_4;
  tribe->tasks[index].requested = unit_type;
  tribe->tasks[index].extra = param_6;
  tribe->tasks[index].phase = param_7;
  clear_task_objects(tribe,index);
  return;
}
