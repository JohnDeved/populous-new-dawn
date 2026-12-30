#include "../original.h"

// 00503f60
/* Forget all info panels */

void reset_info_panels(void)

{
  T_object *poVar1;
  T_object *poVar2;
  int iVar3;
  byte *pbVar4;
  undefined4 *puVar5;

  pbVar4 = &info_panel_count;
  for (iVar3 = 0x4f3; iVar3 != 0; iVar3 = iVar3 + -1) {
    pbVar4[0] = 0;
    pbVar4[1] = 0;
    pbVar4[2] = 0;
    pbVar4[3] = 0;
    pbVar4 = pbVar4 + 4;
  }
  DAT_0089ce51 = 0xffff;
  DAT_0089c6cd = 0;
  poVar1 = secondary_objects_active;
  while (poVar2 = poVar1, poVar1 = objects_active, poVar2 != (T_object *)0x0) {
    poVar1 = poVar2->next;
    if ((poVar2->class == 10) && (poVar2->model == 3)) {
      delete_object(poVar2);
    }
  }
  for (; poVar1 != (T_object *)0x0; poVar1 = poVar1->next) {
    if ((poVar1->flags3 & 0x800000) != 0) {
      poVar1->flags3 = poVar1->flags3 & 0xff7fffff;
    }
  }
  puVar5 = &DAT_00897681;
  for (iVar3 = 0xc0; iVar3 != 0; iVar3 = iVar3 + -1) {
    *puVar5 = 0;
    puVar5 = puVar5 + 1;
  }
  puVar5 = &DAT_00897381;
  for (iVar3 = 0xc0; iVar3 != 0; iVar3 = iVar3 + -1) {
    *puVar5 = 0;
    puVar5 = puVar5 + 1;
  }
  DAT_00897691 = DAT_00897379;
  DAT_00897695 = DAT_0089737d;
  DAT_0089768d = DAT_0089737d - DAT_00897379;
  return;
}
