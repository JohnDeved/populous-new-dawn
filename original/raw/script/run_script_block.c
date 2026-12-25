#include "../original.h"

// 0048c980
/* Run all statements of one script block, from its begin to its end word */

undefined4 run_script_block(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort uVar1;
  ushort uVar2;
  ushort *puVar3;
  T_script_field *psVar4;
  bool bVar5;
  int iVar6;
  int iVar7;
  uint uVar8;

  puVar3 = param_2->code_position;
  param_2->code_position = puVar3 + 1;
  uVar1 = puVar3[1];
  do {
    if (uVar1 == 0x3ec) {
      param_2->code_position = param_2->code_position + 1;
      return 1;
    }
    puVar3 = param_2->code_position;
    uVar1 = *puVar3;
    if (uVar1 < 0x3e9) {
      if (uVar1 == 1000) {
        iVar6 = 0;
        param_2->code_position = puVar3 + 1;
        uVar1 = puVar3[1];
        switch(uVar1) {
        case 0x3f4:
        case 0x3f5:
        case 0x3f6:
        case 0x3f7:
        case 0x3f8:
        case 0x3f9:
          iVar6 = script_compare(param_1,param_2);
          break;
        case 0x3fc:
        case 0x3fd:
          param_2->code_position = puVar3 + 2;
          iVar6 = script_sub_condition(param_1,param_2);
          iVar7 = script_sub_condition(param_1,param_2);
          if (uVar1 == 0x3fc) {
            if ((iVar6 == 0) || (iVar7 == 0)) {
              iVar6 = 0;
            }
            else {
LAB_0048ca6e:
              iVar6 = 1;
            }
          }
          else if (uVar1 == 0x3fd) {
            if ((iVar6 != 0) || (iVar6 = 0, iVar7 != 0)) goto LAB_0048ca6e;
          }
          else {
            iVar6 = 0;
          }
        }
        if (iVar6 == 0) {
          bVar5 = true;
          iVar6 = 0;
          do {
            puVar3 = param_2->code_position;
            if (*puVar3 == 0x3eb) {
              iVar6 = iVar6 + 1;
            }
            else if (*puVar3 == 0x3ec) {
              iVar6 = iVar6 + -1;
            }
            if (iVar6 == 0) {
              bVar5 = false;
            }
            param_2->code_position = puVar3 + 1;
          } while (bVar5);
          if (puVar3[1] == 0x3e9) {
            param_2->code_position = puVar3 + 2;
            run_script_block(param_1,param_2);
          }
        }
        else {
          run_script_block(param_1,param_2);
          if (*param_2->code_position == 0x3e9) {
            bVar5 = true;
            param_2->code_position = param_2->code_position + 1;
            iVar6 = 0;
            do {
              uVar1 = *param_2->code_position;
              if (uVar1 == 0x3eb) {
                iVar6 = iVar6 + 1;
              }
              else if (uVar1 == 0x3ec) {
                iVar6 = iVar6 + -1;
              }
              if (iVar6 == 0) {
                bVar5 = false;
              }
              param_2->code_position = param_2->code_position + 1;
            } while (bVar5);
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
        uVar8 = 0;
        psVar4 = param_2->field_base;
        param_2->code_position = puVar3 + 1;
        uVar1 = puVar3[1];
        param_2->code_position = puVar3 + 2;
        uVar2 = puVar3[2];
        if (uVar2 != 0x3eb) {
          uVar8 = script_read_value(param_1,param_2,&psVar4[uVar2].kind);
          param_2->code_position = param_2->code_position + 1;
        }
        if ((psVar4[uVar1].value & (int)param_1->index + game_state.turn + uVar8) == 0) {
          run_script_block(param_1,param_2);
        }
        else {
          bVar5 = true;
          iVar6 = 0;
          do {
            uVar1 = *param_2->code_position;
            if (uVar1 == 0x3eb) {
              iVar6 = iVar6 + 1;
            }
            else if (uVar1 == 0x3ec) {
              iVar6 = iVar6 + -1;
            }
            if (iVar6 == 0) {
              bVar5 = false;
            }
            param_2->code_position = param_2->code_position + 1;
          } while (bVar5);
        }
        break;
      case 0x3ee:
        run_script_command(param_1,param_2);
        break;
      case 0x3ef:
      case 0x3f0:
      case 0x3f1:
        script_set_variable(param_1,param_2);
        break;
      case 0x401:
      case 0x402:
        script_multiply_divide(param_1,param_2);
      }
    }
    uVar1 = *param_2->code_position;
  } while( true );
}
