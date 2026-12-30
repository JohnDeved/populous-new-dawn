#include "../original.h"

// 00490ed0
/* Command 1191: whether a sermon has caught a Blue person, and that person's cell */

void script_blue_preached_at(T_tribe *tribe,T_tribe_spscr *script)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;

  puVar2 = script->code_position;
  script->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  script->code_position = puVar2 + 2;
  psVar3 = script->field_base;
  script->variables[psVar3[uVar1].value] = game_state.tribes[0].flags >> 0x1f;
  puVar2 = script->code_position;
  if (script->variables[psVar3[uVar1].value] == 0) {
    script->code_position = puVar2 + 1;
    script->code_position = puVar2 + 2;
    return;
  }
  uVar1 = *puVar2;
  script->code_position = puVar2 + 1;
  script->variables[script->field_base[uVar1].value] = (uint)DAT_0098cecc;
  uVar1 = *script->code_position;
  script->code_position = script->code_position + 1;
  script->variables[script->field_base[uVar1].value] = (uint)DAT_0098cecd;
  return;
}
