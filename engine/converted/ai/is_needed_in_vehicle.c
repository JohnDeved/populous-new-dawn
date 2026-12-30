#include "../original.h"

// 004f7720
/* Whether a person must stay aboard: a Brave driving, or the driver is busy */

undefined4 is_needed_in_vehicle(T_person *person)

{
  ushort uVar1;
  T_object *poVar2;
  char cVar3;
  T_object *object;
  undefined4 uVar4;
  T_object *poVar5;

  uVar4 = 0;
  if (person->vehicle != 0) {
    poVar5 = object_by_id[person->vehicle];
    object = (T_object *)0x0;
    if (((poVar5->flags2 & 1) == 0) && (poVar5->class != 0)) {
      object = poVar5;
    }
    if (object != (T_object *)0x0) {
      uVar1 = *(ushort *)&object->field_0x7a;
      if ((person->id == uVar1) && (person->model == 2)) {
        return 1;
      }
      poVar5 = (T_object *)0x0;
      if ((uVar1 != 0) &&
         ((poVar2 = object_by_id[uVar1], (poVar2->flags2 & 1) == 0 && (poVar2->class != 0)))) {
        poVar5 = poVar2;
      }
      if (poVar5 != (T_object *)0x0) {
        cVar3 = vehicle_boardable(object);
        if (cVar3 == '\0') {
          if ((person_state_types[poVar5->state].flags & 8) == 0) {
            uVar4 = 1;
          }
        }
        else if ((person_state_types[poVar5->state].flags & 8) == 0) {
          return 1;
        }
      }
    }
  }
  return uVar4;
}
