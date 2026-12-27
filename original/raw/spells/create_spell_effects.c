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
  struct __attribute__((packed)) { T_position local_14; char gap_c[2]; undefined4 local_c; undefined2 local_8; char gap_4[2]; T_spell_type * local_4; } frame_14;

  frame_14.local_4 = spell_table + param_1;
  iVar3 = 0;
  do {
    bVar1 = frame_14.local_4->effects[iVar3];
    if (bVar1 != 0) {
      if (bVar1 == 0x14) {
        PART(frame_14.local_14,0,4) = *param_3;
        frame_14.local_14.height = *(short *)(param_3 + 1);
        frame_14.local_c = *param_5;
        frame_14.local_8 = *(undefined2 *)(param_5 + 1);
      }
      else {
        if (bVar1 == 0x18) {
          PART(frame_14.local_14,0,4) = *param_5;
          frame_14.local_14.height = *(short *)(param_5 + 1);
        }
        else {
          PART(frame_14.local_14,0,4) = *param_3;
          frame_14.local_14.height = *(short *)(param_3 + 1);
        }
        frame_14.local_c = *param_4;
        frame_14.local_8 = *(undefined2 *)(param_4 + 1);
      }
      poVar2 = create_object(7,frame_14.local_4->effects[iVar3],param_2,&frame_14.local_14);
      if (poVar2 != (T_object *)0x0) {
        poVar2->turn_to_x = (undefined2)frame_14.local_c;
        poVar2->turn_to_y = PART(frame_14.local_c,2,2);
        *(undefined2 *)&poVar2->field_0x5b = frame_14.local_8;
      }
    }
    iVar3 = iVar3 + 1;
  } while (iVar3 < 5);
  return;
}
