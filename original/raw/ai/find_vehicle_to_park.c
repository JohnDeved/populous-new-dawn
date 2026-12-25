#include "../original.h"

// 004f92b0
/* First vehicle not parked, reserved or at home whose own driver is idle */

T_object * find_vehicle_to_park(T_tribe *param_1)

{
  ushort uVar1;
  T_person *ppVar2;
  T_object *poVar3;
  byte bVar4;
  int iVar5;
  undefined3 extraout_var;
  T_object *object;

  ppVar2 = param_1->people;
  do {
    if (ppVar2 == (T_person *)0x0) {
      return (T_object *)0x0;
    }
    uVar1 = ppVar2->vehicle;
    if ((uVar1 != 0) && ((person_state_types[ppVar2->state].flags & 8) != 0)) {
      object = (T_object *)0x0;
      if ((uVar1 != 0) &&
         ((poVar3 = object_by_id[uVar1], (poVar3->flags2 & 1) == 0 && (poVar3->class != 0)))) {
        object = poVar3;
      }
      if ((((object != (T_object *)0x0) && (ppVar2->id == *(ushort *)&object->field_0x7a)) &&
          ('\0' < (char)object->field_0x9e)) &&
         (((object->field_0xa3 == '\0' && (iVar5 = vehicle_task(object), iVar5 == 0)) &&
          (((object->field_0x93 & 2) == 0 &&
           (bVar4 = is_vehicle_at_home(param_1,object), CONCAT31(extraout_var,bVar4) == 0)))))) {
        return object;
      }
    }
    ppVar2 = (T_person *)ppVar2->next_in_list;
  } while( true );
}
