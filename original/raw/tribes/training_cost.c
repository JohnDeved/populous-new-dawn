#include "../original.h"

// 0041b0c0
/* Mana cost of converting a number of people */

undefined4 training_cost(int param_1,int *param_2,int param_3,int param_4)

{
  short sVar1;
  int iVar2;
  int iVar3;
  uint uVar4;

  sVar1 = *(short *)(*(char *)(param_1 + 0x2f) * 0xc65 + 0x89dbef + param_3 * 2);
  iVar2 = training_cost_bands[0];
  if ((((3 < sVar1) && (iVar2 = training_cost_bands[1], 7 < sVar1)) &&
      (iVar2 = training_cost_bands[2], 0xb < sVar1)) &&
     ((iVar2 = training_cost_bands[3], 0xf < sVar1 && (iVar2 = training_cost_bands[5], sVar1 < 0x15)
      ))) {
    iVar2 = training_cost_bands[4];
  }
  if (game_state.tribes[*(char *)(param_1 + 0x2f)].player_type == 2) {
    uVar4 = person_types[param_3].train_mana_human;
  }
  else {
    uVar4 = person_types[param_3].train_mana_computer;
  }
  iVar2 = iVar2 * uVar4 * param_4;
  iVar2 = iVar2 + (iVar2 >> 0x1f & 0xffU);
  iVar3 = iVar2 >> 8;
  *param_2 = iVar3;
  return CONCAT31((int3)(short)((uint)iVar2 >> 0x10),iVar3 <= (int)(uint)*(ushort *)(param_1 + 0x98)
                 );
}
