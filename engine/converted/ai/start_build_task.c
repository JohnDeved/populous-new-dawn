#include "../original.h"

// 004f5e80
/* Start a building task for a model if one is allowed now */

undefined4 start_build_task(T_tribe *tribe,uint model,int slot,uint cell)

{
  int iVar1;

  iVar1 = can_start_task(tribe,0,model);
  if (iVar1 != 0) {
    set_task(tribe,slot,0,model,cell & 0xffff,0,0);
    return 1;
  }
  return 0;
}
