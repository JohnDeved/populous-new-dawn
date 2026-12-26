#include "../original.h"

// 00466c80
/* Take a person out of his vehicle if there is a landing point */

undefined1 leave_vehicle(T_person *person,char param_2)

{
  T_object *poVar1;
  char cVar2;
  undefined1 uVar3;
  T_object *object;
  ushort local_4 [2];

  uVar3 = 0;
  object = (T_object *)0x0;
  if (((person->vehicle != 0) && (poVar1 = object_by_id[person->vehicle], (poVar1->flags2 & 1) == 0)
      ) && (poVar1->class != 0)) {
    object = poVar1;
  }
  if (object != (T_object *)0x0) {
    cVar2 = find_vehicle_exit(object,local_4);
    if ((param_2 != '\0') || (cVar2 != '\0')) {
      uVar3 = 1;
      launch_vehicle_person(object,person,local_4);
    }
  }
  return uVar3;
}
