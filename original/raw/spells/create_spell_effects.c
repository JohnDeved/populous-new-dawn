#include "../original.h"

// 004c2100
/* Create the effects of a spell at once, without a shot (land-shaping tools) */

void create_spell_effects
               (int param_1,byte param_2,undefined4 *param_3,undefined4 *param_4,undefined4 *param_5
               )

{
  byte bVar1;
  T_object *poVar2;
  int iVar3;
  T_position local_14;
  undefined4 local_c;
  undefined2 local_8;
  T_spell_type *local_4;

  local_4 = spell_table + param_1;
  iVar3 = 0;
  do {
    bVar1 = local_4->effects[iVar3];
    if (bVar1 != 0) {
      if (bVar1 == 0x14) {
        PART(local_14,0,4) = *param_3;
        local_14.height = *(short *)(param_3 + 1);
        local_c = *param_5;
        local_8 = *(undefined2 *)(param_5 + 1);
      }
      else {
        if (bVar1 == 0x18) {
          PART(local_14,0,4) = *param_5;
          local_14.height = *(short *)(param_5 + 1);
        }
        else {
          PART(local_14,0,4) = *param_3;
          local_14.height = *(short *)(param_3 + 1);
        }
        local_c = *param_4;
        local_8 = *(undefined2 *)(param_4 + 1);
      }
      poVar2 = create_object(7,local_4->effects[iVar3],param_2,&local_14);
      if (poVar2 != (T_object *)0x0) {
        poVar2->turn_x = (undefined2)local_c;
        poVar2->turn_y = PART(local_c,2,2);
        *(undefined2 *)&poVar2->field_0x5b = local_8;
      }
    }
    iVar3 = iVar3 + 1;
  } while (iVar3 < 5);
  return;
}
