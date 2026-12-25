#include "../original.h"

// 004e6640
/* Script: train a number of people of one kind */

void request_training_now(T_tribe *param_1,uint param_2,undefined4 param_3)

{
  int index;
  int iVar1;
  int iVar2;
  uint uVar3;

  index = find_free_task(param_1);
  if (index != -1) {
    iVar1 = count_available_people(param_1);
    iVar2 = count_people_building(param_1);
    if (iVar2 + iVar1 != 0) {
      uVar3 = 0;
      switch(param_3) {
      case 3:
        uVar3 = 7;
        break;
      case 4:
        uVar3 = 5;
        break;
      case 5:
        uVar3 = 6;
        break;
      case 6:
        uVar3 = 8;
      }
      if ((uVar3 != 0) && (uVar3 = find_finished_building(param_1,uVar3), uVar3 != 0)) {
        set_task(param_1,index,6,uVar3,param_2,0,0);
      }
    }
  }
  return;
}
