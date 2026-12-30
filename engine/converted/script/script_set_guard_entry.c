#include "../original.h"

// 0048ff60
/* Set a guard marker entry: places and quotas */

void script_set_guard_entry(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  uint uVar3;
  uint uVar4;
  uint uVar5;
  uint uVar6;
  uint local_10;
  uint local_c;
  byte local_8;
  byte local_4;

  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar2 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar3 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar4 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  local_10 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  local_c = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar5 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar6 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  if ((int)local_10 < 0) {
    local_10 = 0;
  }
  else if (100 < (int)local_10) {
    local_10 = 100;
  }
  if ((int)local_c < 0) {
    local_c = 0;
  }
  else if (100 < (int)local_c) {
    local_c = 100;
  }
  if ((int)uVar5 < 0) {
    uVar5 = 0;
  }
  else if (100 < (int)uVar5) {
    uVar5 = 100;
  }
  if ((int)uVar6 < 0) {
    uVar6 = 0;
  }
  else if (100 < (int)uVar6) {
    uVar6 = 100;
  }
  local_8 = (byte)uVar3;
  param_1->guard_entries[uVar2 * 8] = local_8;
  local_4 = (byte)uVar4;
  param_1->guard_entries[uVar2 * 8 + 1] = local_4;
  param_1->guard_entries[uVar2 * 8 + 2] = (byte)local_10;
  param_1->guard_entries[uVar2 * 8 + 3] = (byte)local_c;
  param_1->guard_entries[uVar2 * 8 + 4] = (byte)uVar5;
  param_1->guard_entries[uVar2 * 8 + 5] = (byte)uVar6;
  return;
}
