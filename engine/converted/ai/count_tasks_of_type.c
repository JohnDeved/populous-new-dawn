#include "../original.h"

// 00462d40
/* Number of active tasks of one type */

int count_tasks_of_type(int param_1,uint param_2)

{
  int iVar1;
  int iVar2;
  byte *pbVar3;

  iVar1 = 0;
  iVar2 = 10;
  pbVar3 = (byte *)(param_1 + 0x74);
  do {
    if (((*pbVar3 & 1) != 0) && (pbVar3[0x11] == param_2)) {
      iVar1 = iVar1 + 1;
    }
    pbVar3 = pbVar3 + 0x52;
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  return iVar1;
}
