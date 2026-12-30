#include "../original.h"

// 00492090
/* Send guards of marker entries home */

void script_recall_guards(T_tribe *param_1,T_tribe_spscr *param_2)

{
  uint uVar1;
  uint second_cell;
  int iVar2;
  ushort local_6;
  struct __attribute__((packed)) { short local_4; ushort local_2; } place_4;

  param_2->code_position = param_2->code_position + 1;
  place_4.local_2 = computer_base_cell(param_1);
  local_6 = place_4.local_2 & 0xfffe;
  place_4.local_4 = local_6 << 8;
  iVar2 = 4;
  place_4.local_2 = place_4.local_2 & 0xfe00;
  do {
    uVar1 = script_read_value(param_1,param_2,&param_2->field_base[*param_2->code_position].kind);
    param_2->code_position = param_2->code_position + 1;
    if (uVar1 != 0xffffffff) {
      if (param_1->guard_entries[uVar1 * 8] != 0xff) {
        second_cell = 0xffffffff;
        if (param_1->guard_entries[uVar1 * 8 + 1] != 0xff) {
          second_cell = (uint)level_header.markers[(char)param_1->guard_entries[uVar1 * 8 + 1]];
        }
        recall_marker_guards
                  (param_1,(uint)level_header.markers[(char)param_1->guard_entries[uVar1 * 8]],
                   second_cell,(uint *)&place_4.local_4);
      }
    }
    iVar2 = iVar2 + -1;
  } while (iVar2 != 0);
  return;
}
