#include "../original.h"

// 00489c40
/* Play the answers of selected people, by class and by how many there are */

void selection_voices(T_tribe *tribe,T_object *object,int one_person)

{
  byte bVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  undefined4 uVar6;

  if (one_person != 0) {
    bVar1 = object->model;
    if (bVar1 == 4) {
      play_sound(object,0x57,0);
      return;
    }
    if (bVar1 == 5) {
      play_sound(object,0x56,0);
      return;
    }
    if (bVar1 == 7) {
      play_sound(object,0x18,0);
      return;
    }
    play_sound(object,0x58,0);
    return;
  }
  iVar2 = count_selected_people(tribe);
  iVar3 = count_selected_of_model(tribe,5);
  switch(iVar3) {
  case 0:
    break;
  case 1:
    play_sound(object,0x56,0);
    break;
  case 2:
    play_sound(object,0x46,0);
    break;
  case 3:
    play_sound(object,0x47,0);
    break;
  default:
    play_sound(object,0x48,0);
  }
  iVar4 = count_selected_of_model(tribe,4);
  switch(iVar4) {
  case 0:
    goto sw_00489d35_caseD_0;
  case 1:
    uVar6 = 0x57;
    break;
  case 2:
    uVar6 = 0x49;
    break;
  case 3:
    uVar6 = 0x4a;
    break;
  default:
    uVar6 = 0x4b;
  }
  play_sound(object,uVar6,0);
sw_00489d35_caseD_0:
  iVar5 = count_selected_of_model(tribe,7);
  if (iVar5 != 0) {
    play_sound(object,0x18,0);
  }
  switch(((iVar2 - iVar3) - iVar4) - iVar5) {
  case 0:
    goto sw_00489d82_caseD_0;
  case 1:
    play_sound(object,0x58,0);
    return;
  case 2:
    play_sound(object,0x43,0);
    return;
  case 3:
    play_sound(object,0x44,0);
sw_00489d82_caseD_0:
    return;
  default:
    play_sound(object,0x45,0);
    return;
  }
}
