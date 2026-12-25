#include "../original.h"

// 0048c6b0
/* Run the level script blocks that are due this turn */

uint run_level_script(T_tribe *tribe,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort uVar2;
  ushort *puVar3;
  T_script_field *psVar4;
  int iVar5;
  uint uVar6;
  bool bVar7;

  param_2->code_position = param_2->codes;
  param_2->field_base = param_2->fields;
  param_2->code_position = param_2->codes + 1;
  uVar1 = param_2->codes[1];
  while (uVar1 != 0x3fb) {
    puVar3 = param_2->code_position;
    param_2->code_position = puVar3 + 1;
    uVar1 = puVar3[1];
    while (uVar1 != 0x3ec) {
      puVar3 = param_2->code_position;
      uVar1 = *puVar3;
      if (uVar1 < 0x3e9) {
        if (uVar1 == 1000) {
          iVar5 = 0;
          param_2->code_position = puVar3 + 1;
          switch(puVar3[1]) {
          case 0x3f4:
          case 0x3f5:
          case 0x3f6:
          case 0x3f7:
          case 0x3f8:
          case 0x3f9:
            iVar5 = script_compare(tribe,param_2);
            break;
          case 0x3fc:
          case 0x3fd:
            iVar5 = script_condition(tribe,param_2);
          }
          if (iVar5 == 0) {
            bVar7 = true;
            iVar5 = 0;
            do {
              puVar3 = param_2->code_position;
              if (*puVar3 == 0x3eb) {
                iVar5 = iVar5 + 1;
              }
              else if (*puVar3 == 0x3ec) {
                iVar5 = iVar5 + -1;
              }
              if (iVar5 == 0) {
                bVar7 = false;
              }
              param_2->code_position = puVar3 + 1;
            } while (bVar7);
            if (puVar3[1] == 0x3e9) {
              param_2->code_position = puVar3 + 2;
              run_script_block(tribe,param_2);
            }
          }
          else {
            run_script_block(tribe,param_2);
            if (*param_2->code_position == 0x3e9) {
              bVar7 = true;
              iVar5 = 0;
              param_2->code_position = param_2->code_position + 1;
              do {
                uVar1 = *param_2->code_position;
                if (uVar1 == 0x3eb) {
                  iVar5 = iVar5 + 1;
                }
                else if (uVar1 == 0x3ec) {
                  iVar5 = iVar5 + -1;
                }
                if (iVar5 == 0) {
                  bVar7 = false;
                }
                param_2->code_position = param_2->code_position + 1;
              } while (bVar7);
            }
          }
          param_2->code_position = param_2->code_position + 1;
        }
        else if (uVar1 == 0) {
          *puVar3 = 0x3ec;
        }
      }
      else {
        switch(uVar1) {
        case 0x3ed:
          uVar6 = 0;
          psVar4 = param_2->field_base;
          param_2->code_position = puVar3 + 1;
          uVar1 = puVar3[1];
          param_2->code_position = puVar3 + 2;
          uVar2 = puVar3[2];
          if (uVar2 != 0x3eb) {
            uVar6 = script_read_value(tribe,param_2,&psVar4[uVar2].kind);
            param_2->code_position = param_2->code_position + 1;
          }
          if ((psVar4[uVar1].value & (int)tribe->index + game_state.turn + uVar6) == 0) {
            run_script_block(tribe,param_2);
          }
          else {
            bVar7 = true;
            iVar5 = 0;
            do {
              uVar1 = *param_2->code_position;
              if (uVar1 == 0x3eb) {
                iVar5 = iVar5 + 1;
              }
              else if (uVar1 == 0x3ec) {
                iVar5 = iVar5 + -1;
              }
              if (iVar5 == 0) {
                bVar7 = false;
              }
              param_2->code_position = param_2->code_position + 1;
            } while (bVar7);
          }
          break;
        case 0x3ee:
          run_script_command(tribe,param_2);
          break;
        case 0x3ef:
        case 0x3f0:
        case 0x3f1:
          script_set_variable(tribe,param_2);
          break;
        case 0x401:
        case 0x402:
          script_multiply_divide(tribe,param_2);
        }
      }
      uVar1 = *param_2->code_position;
    }
    puVar3 = param_2->code_position;
    param_2->code_position = puVar3 + 1;
    uVar1 = puVar3[1];
  }
  return 1;
}
