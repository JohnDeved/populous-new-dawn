#include "../original.h"

// 005028b0
/* Every second turn: note whether enemies are in the area of a guard order */

byte scan_order_area(T_person *object)

{
  byte in_AL;
  byte bVar1;

  if ((object->counter & 1) == 0) {
    if (object->model == 6) {
      bVar1 = detect_firewarrior_target
                        (object,object->target,(int)(char)object->assignment,
                         (int)*(char *)((int)&object->assignment + 1),0,0);
      *(byte *)&object->cargo = bVar1;
      return bVar1;
    }
    in_AL = detect_combat_threat
                      (object,object->target,(int)(char)object->assignment,
                       (int)*(char *)((int)&object->assignment + 1),0,1);
    *(byte *)&object->cargo = in_AL;
  }
  return in_AL;
}
