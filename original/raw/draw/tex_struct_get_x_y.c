#include "../original.h"

// 0042d040
void __attribute__((thiscall)) tex_struct_get_x_y(int param_1,undefined4 *param_2,undefined4 *param_3)

{
  *param_2 = *(undefined4 *)(param_1 + 0x18);
  *param_3 = *(undefined4 *)(param_1 + 0x1c);
  return;
}
