#include "../original.h"

// 0050b6f0
/* Passes, start radius, end radius, lift, push, friends too, set on fire */

uint32_t set_blast_parameters
               (int param_1,undefined4 param_2,undefined2 param_3,short param_4,undefined2 param_5,
               undefined2 param_6,undefined1 param_7,undefined1 param_8)

{
  *(undefined4 *)(param_1 + 0x68) = param_2;
  *(undefined2 *)(param_1 + 0x70) = param_3;
  *(short *)(param_1 + 0x72) = param_4;
  *(undefined2 *)(param_1 + 0x78) = param_5;
  *(undefined2 *)(param_1 + 0x76) = 2;
  *(undefined2 *)(param_1 + 0x74) = param_6;
  *(undefined1 *)(param_1 + 0x7b) = param_7;
  *(undefined1 *)(param_1 + 0x7d) = param_8;
  *(int *)(param_1 + 0x6c) = (int)param_4 << 8;
  return;
}
