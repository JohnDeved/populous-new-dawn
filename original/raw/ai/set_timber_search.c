#include "../original.h"

// 004f2220
/* Script: inner and outer radius and centre of the wood search */

void set_timber_search(int param_1,undefined1 param_2,undefined1 param_3,undefined1 param_4,
                      undefined1 param_5)

{
  undefined2 local_2;

  *(undefined1 *)(param_1 + 0x5bb) = param_2;
  *(undefined1 *)(param_1 + 0x5bc) = param_3;
  local_2 = CONCAT11(param_5,param_4);
  *(undefined2 *)(param_1 + 0x5ae) = local_2;
  return;
}
