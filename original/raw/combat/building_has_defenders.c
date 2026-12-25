#include "../original.h"

// 0051e300
/* Test for occupants in a building, or foreign people on an unfinished building's ground */

sbyte building_has_defenders(T_person *person,T_building *building)

{
  byte bVar1;
  T_object *poVar2;
  sbyte sVar3;
  int *piVar4;
  int iVar5;
  struct __attribute__((packed)) { int local_324; int local_320[200]; } frame_324;

  bVar1 = person->tribe;
  sVar3 = 0;
  if (building->state == 1) {
    poVar2 = object_by_id[(short)building->plan];
    iVar5 = 0;
    footprint_cells(CONCAT22((short)((uint)poVar2 >> 0x10),(ushort)(byte)poVar2->field_0x9b),
                    *(undefined2 *)&poVar2->field_0x68,frame_324.local_320,&frame_324.local_324);
    if (0 < frame_324.local_324) {
      piVar4 = frame_324.local_320;
      do {
        if (sVar3 != 0) {
          return sVar3;
        }
        for (poVar2 = object_by_id[*(short *)(*piVar4 + 6)]; poVar2 != (T_object *)0x0;
            poVar2 = object_by_id[poVar2->cell_next]) {
          if (((poVar2->class == 1) && (poVar2->tribe != -1)) && ((uint)bVar1 != (int)poVar2->tribe)
             ) {
            sVar3 = 1;
            break;
          }
        }
        piVar4 = piVar4 + 2;
        iVar5 = iVar5 + 1;
      } while (iVar5 < frame_324.local_324);
    }
  }
  else {
    sVar3 = building->inside;
  }
  return sVar3;
}
