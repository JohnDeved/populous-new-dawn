#include "../original.h"

// 004de440
/* Change the Angel between models 69 and 62 over 5 turns */

void request_angel_model(T_person *person,int param_2,char param_3)

{
  ushort *obj;
  ushort uVar1;
  bool bVar2;
  byte bVar3;
  ushort uVar4;
  int iVar5;

  obj = &person->sprite;
  uVar4 = (ushort)param_2;
  if (param_3 != '\0') {
    set_object_model(obj,4,uVar4);
    uVar4 = *obj;
    iVar5 = (int)(short)uVar4;
    bVar3 = objs0_mem[iVar5].morph_index;
    person->selection_flags = (char)uVar4;
    person->tree_delay = (char)(uVar4 >> 8);
    person->morph = bVar3;
    uVar4 = person->render_flags;
    person->render_flags = uVar4 | 0x8000;
    person->render_flags = uVar4 | 0x8080;
    if (iVar5 == 0x3e) {
      person->water_delay = 3;
      return;
    }
    if (iVar5 == 0x45) {
      person->water_delay = 0;
      return;
    }
    return;
  }
  uVar1 = *obj;
  if ((short)uVar1 != param_2) {
    person->selection_flags = (char)uVar4;
    person->tree_delay = (char)(uVar4 >> 8);
  }
  PART(uVar4,0,1) = person->selection_flags;
  PART(uVar4,1,1) = person->tree_delay;
  if (uVar4 == uVar1) {
    return;
  }
  bVar2 = false;
  if (uVar4 == 0x3e) {
    if ('\x04' < (char)person->water_delay) {
LAB_004de49d:
      bVar2 = true;
      goto LAB_004de4a2;
    }
    bVar3 = person->water_delay + 1;
  }
  else {
    if (uVar4 != 0x45) goto LAB_004de4a2;
    if ((char)person->water_delay < '\x01') goto LAB_004de49d;
    bVar3 = person->water_delay - 1;
  }
  person->water_delay = bVar3;
LAB_004de4a2:
  if (!bVar2) {
    if (person->link == 0) {
      person->link = 0x45;
    }
    start_one_off_morph((T_object *)person,person->link,
                        (short)((char)person->water_delay / '\x02') + 0x4c,2);
    return;
  }
  set_object_model(obj,4,uVar4);
  person->morph = objs0_mem[(short)*obj].morph_index;
  uVar4 = person->render_flags;
  person->render_flags = uVar4 | 0x8000;
  person->render_flags = uVar4 | 0x8080;
  return;
}
