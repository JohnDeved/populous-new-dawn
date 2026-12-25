#include "../original.h"

// 004edae0
/* Test for a short-lived record, keeping some back depending on class and model */

undefined4 secondary_pool_has_room(char param_1,char param_2)

{
  int iVar1;

  iVar1 = 0;
  if (param_1 == '\a') {
    switch(param_2) {
    case '\x03':
      iVar1 = 0x14;
      break;
    case '3':
      iVar1 = 0x20;
      break;
    case 'A':
      iVar1 = 0x14;
      break;
    case 'J':
      iVar1 = 10;
      break;
    case 'K':
      iVar1 = 0x14;
    }
  }
  else if (param_1 == '\n') {
    if (param_2 == '\x03') {
      iVar1 = 1;
    }
    else if (param_2 == '\x10') {
      iVar1 = 4;
    }
  }
  return CONCAT31((int3)((uint)(0xa0 - iVar1) >> 8),secondary_object_count <= 0xa0 - iVar1);
}
