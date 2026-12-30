#include "../original.h"

// 0050a710
/* Take the extra creation arguments pushed before create_object */

T_creation_args * take_creation_args(int param_1)

{
  if ((*(uint *)(param_1 + 0xc) & 0x400) != 0) {
    *(uint *)(param_1 + 0xc) = *(uint *)(param_1 + 0xc) & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    return creation_args_top;
  }
  return (T_creation_args *)0x0;
}
