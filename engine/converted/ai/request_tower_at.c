#include "../original.h"

// 004e5530
/* Script: build a Tower near a cell */

void request_tower_at(T_tribe *param_1,undefined1 param_2,undefined1 param_3)

{
  int index;
  undefined2 uStack_2;

  uStack_2 = CONCAT11(param_3,param_2);
  index = find_free_task(param_1);
  if (index != -1) {
    set_task(param_1,index,0,4,(uint)uStack_2,1,0);
  }
  return;
}
