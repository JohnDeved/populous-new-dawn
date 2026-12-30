#include "../original.h"

// 004e6470
/* Script: guard one marker or patrol between two */

void request_guard_at_markers
               (T_tribe *param_1,undefined2 param_2,undefined2 param_3,int param_4,int param_5,
               int param_6,int param_7,uint param_8)

{
  int *piVar1;
  int index;

  index = find_free_task(param_1);
  if (index != -1) {
    set_task(param_1,index,0x18,param_8,0,0,0);
    piVar1 = &param_1->tasks[index].remaining;
    *piVar1 = -1;
    param_1->tasks[index].elapsed = -1;
    if (param_4 < 0) {
      param_4 = 0;
    }
    else if (100 < param_4) {
      param_4 = 100;
    }
    if (param_5 < 0) {
      param_5 = 0;
    }
    else if (100 < param_5) {
      param_5 = 100;
    }
    if (param_6 < 0) {
      param_6 = 0;
    }
    else if (100 < param_6) {
      param_6 = 100;
    }
    if (param_7 < 0) {
      param_7 = 0;
    }
    else if (100 < param_7) {
      param_7 = 100;
    }
    *(undefined2 *)piVar1 = param_2;
    *(undefined2 *)&param_1->tasks[index].field_0x10 = param_3;
    param_1->tasks[index].field_0x18 = (char)param_4;
    param_1->tasks[index].field_0x1c = (char)param_5;
    param_1->tasks[index].field_0x20 = (char)param_6;
    param_1->tasks[index].field_0x24 = (char)param_7;
    param_1->tasks[index].field_0x29 = 0;
    param_1->tasks[index].field_0x2a = 0;
    param_1->tasks[index].scratch = -1;
  }
  return;
}
