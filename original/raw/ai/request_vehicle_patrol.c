#include "../original.h"

// 004e6880
/* Script: Firewarriors tour markers in vehicles */

void request_vehicle_patrol
               (T_tribe *param_1,uint param_2,undefined1 param_3,undefined1 param_4,undefined1 param_5
               ,byte param_6,undefined1 param_7)

{
  int index;

  index = find_free_task(param_1);
  if (index != -1) {
    set_task(param_1,index,0x1b,0,param_2,0,0);
    param_1->tasks[index].field_0x23 = param_3;
    param_1->tasks[index].field_0x24 = param_4;
    param_1->tasks[index].field_0x25 = param_5;
    param_1->tasks[index].travel = param_6;
    param_1->tasks[index].field_0x1d = param_7;
  }
  return;
}
