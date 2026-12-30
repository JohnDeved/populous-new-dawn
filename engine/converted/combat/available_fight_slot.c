#include "../original.h"

// 0051dcc0
/* Find a free T_fight place, or one held by a weaker fighter of the tribe */

char available_fight_slot(int param_1,T_object *object)

{
  sbyte sVar1;
  byte bVar2;
  char cVar3;
  ushort uVar4;
  int iVar5;
  int iVar6;
  ushort *puVar7;
  byte abStack_4 [4];

  iVar5 = 0;
  sVar1 = object->tribe;
  if ((*(sbyte *)(param_1 + 0x69) == sVar1) || (*(sbyte *)(param_1 + 0x6a) == sVar1)) {
    bVar2 = object->model;
    if ((person_types[bVar2].flags & 0x40) == 0) {
      cVar3 = *(char *)(param_1 + 0x6a);
      abStack_4[*(sbyte *)(param_1 + 0x69)] = 0;
      puVar7 = (ushort *)(param_1 + 0x70);
      abStack_4[cVar3] = 0;
      iVar6 = 6;
      do {
        if (*puVar7 != 0) {
          abStack_4[object_by_id[*puVar7]->tribe] = abStack_4[object_by_id[*puVar7]->tribe] + 1;
        }
        puVar7 = puVar7 + 1;
        iVar6 = iVar6 + -1;
      } while (iVar6 != 0);
      if (abStack_4[sVar1] < 3) {
        iVar6 = 0;
        do {
          if ((char)iVar5 != '\0') {
            return iVar5;
          }
          if (*(short *)(param_1 + 0x70 + iVar6 * 2) == 0) {
            iVar5 = iVar6 + 1;
          }
          iVar6 = iVar6 + 1;
        } while (iVar6 < 6);
      }
      if ((char)iVar5 == '\0') {
        iVar6 = 0;
        while ((char)iVar5 == '\0') {
          uVar4 = *(ushort *)(param_1 + 0x70 + iVar6 * 2);
          if (((uVar4 != 0) && (object_by_id[uVar4]->tribe == sVar1)) &&
             (person_types[object_by_id[uVar4]->model].fight_rank < person_types[bVar2].fight_rank))
          {
            iVar5 = iVar6 + 1;
          }
          iVar6 = iVar6 + 1;
          if (5 < iVar6) {
            return iVar5;
          }
        }
      }
    }
    else {
      iVar5 = 0xff;
    }
  }
  return iVar5;
}
