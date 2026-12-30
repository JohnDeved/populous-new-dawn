#include "../original.h"

// 00436330
/* Voices of the people that got an order, by model and number */

void play_order_replies(T_object *object,int param_2)

{
  uint uVar1;
  undefined4 uVar2;

  if (object == (T_object *)0x0) {
    return;
  }
  if (*(int *)(param_2 + 0x1c) != 0) {
    play_sound(game_state.tribes[object->tribe].shaman,0x19,0);
  }
  if (((*(int *)(param_2 + 8) != 0) || (*(int *)(param_2 + 0xc) != 0)) ||
     (uVar1 = 0, *(int *)(param_2 + 0x18) != 0)) {
    uVar1 = 1;
  }
  if (3 < uVar1) {
    uVar2 = 0x3a;
    goto LAB_004363ac;
  }
                    /* WARNING: Switch is manually overridden */
  switch(uVar1) {
  case 0:
    goto sw_0043638f_caseD_0;
  case 1:
    uVar2 = 0x37;
    break;
  case 2:
    uVar2 = 0x38;
    break;
  case 3:
    uVar2 = 0x39;
  }
LAB_004363ac:
  play_sound(object,uVar2,0);
sw_0043638f_caseD_0:
  switch(*(undefined4 *)(param_2 + 0x14)) {
  case 0:
    goto sw_004363bd_caseD_0;
  case 1:
    uVar2 = 0x3b;
    break;
  case 2:
    uVar2 = 0x3c;
    break;
  case 3:
    uVar2 = 0x3d;
    break;
  default:
    uVar2 = 0x3e;
  }
  play_sound(object,uVar2,0);
sw_004363bd_caseD_0:
  switch(*(undefined4 *)(param_2 + 0x10)) {
  case 0:
    goto sw_004363eb_caseD_0;
  case 1:
    play_sound(object,0x3f,0);
    return;
  case 2:
    play_sound(object,0x40,0);
    return;
  case 3:
    play_sound(object,0x41,0);
sw_004363eb_caseD_0:
    return;
  default:
    play_sound(object,0x42,0);
    return;
  }
}
