#include "../original.h"

// 00462ca0
/* Clear the object numbers a new task of some types would otherwise inherit */

void clear_task_objects(int param_1,int param_2)

{
  param_1 = param_2 * 0x52 + param_1;
  switch(*(undefined1 *)(param_1 + 0x85)) {
  case 1:
    *(undefined2 *)(param_1 + 0x3c) = 0;
    return;
  case 3:
    *(undefined2 *)(param_1 + 0x3c) = 0;
    return;
  case 9:
    *(undefined2 *)(param_1 + 0x40) = 0;
    return;
  case 0xd:
    *(undefined4 *)(param_1 + 0x36) = 0;
    return;
  case 0x11:
    *(undefined2 *)(param_1 + 0x4e) = 0;
    *(undefined2 *)(param_1 + 0x4c) = 0;
    return;
  case 0x12:
    *(undefined4 *)(param_1 + 0x68) = 0;
    *(undefined2 *)(param_1 + 0x4e) = 0;
    return;
  case 0x13:
    *(undefined2 *)(param_1 + 0x4c) = 0;
  }
  return;
}
