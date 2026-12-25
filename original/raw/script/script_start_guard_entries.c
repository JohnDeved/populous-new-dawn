#include "../original.h"

// 00490440
/* Start a marker task for up to 4 entries */

void script_start_guard_entries(T_tribe *param_1,T_tribe_spscr *param_2)

{
  uint uVar1;
  uint *puVar2;
  uint local_10 [4];

  param_2->code_position = param_2->code_position + 1;
  for (puVar2 = local_10; puVar2 < &stack0x00000000; puVar2 = puVar2 + 1) {
    uVar1 = script_read_value(param_1,param_2,&param_2->field_base[*param_2->code_position].kind);
    *puVar2 = uVar1;
    param_2->code_position = param_2->code_position + 1;
  }
  request_marker_task(param_1,local_10[0],local_10[1],local_10[2],local_10[3],
                      (param_1->computer_flags & 0x800) >> 0xb);
  param_1->computer_flags = param_1->computer_flags & 0xfffff7ff;
  return;
}
