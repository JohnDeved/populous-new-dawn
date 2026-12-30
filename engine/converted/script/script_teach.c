#include "../original.h"

// 004916f0
/* Command 1144: teach a tribe a spell or building */

void script_teach(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort *puVar2;
  T_script_field *psVar3;
  uint tribe_num;
  uint uVar4;

  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  if ((uVar1 < 0x45e) || (0x461 < uVar1)) {
    tribe_num = script_read_value(param_1,param_2,&param_2->field_base[uVar1].kind);
  }
  else {
    tribe_num = uVar1 - 0x45e;
  }
  puVar2 = param_2->code_position;
  param_2->code_position = puVar2 + 1;
  uVar1 = puVar2[1];
  psVar3 = param_2->field_base;
  uVar4 = script_read_value(param_1,param_2,&psVar3[uVar1].kind);
  param_2->code_position = param_2->code_position + 1;
  switch(psVar3[uVar1].value) {
  case 0x4a0:
  case 0x4a1:
  case 0x4a2:
  case 0x4a3:
  case 0x4a4:
  case 0x4a5:
  case 0x4a6:
  case 0x4a7:
  case 0x4a8:
  case 0x4a9:
  case 0x4aa:
  case 0x4ab:
  case 0x4ac:
  case 0x4ad:
  case 0x4ae:
  case 0x4af:
  case 0x4b0:
  case 0x4db:
  case 0x4dc:
  case 0x4dd:
  case 0x4de:
    enable_spell((byte)uVar4,tribe_num);
    return;
  case 0x4b7:
  case 0x4b8:
  case 0x4b9:
  case 0x4ba:
  case 0x4bb:
  case 0x4bc:
  case 0x4bd:
  case 0x4be:
  case 0x4c2:
  case 0x4c4:
    allow_building(uVar4,tribe_num);
  }
  return;
}
