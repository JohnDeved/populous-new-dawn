#include "../original.h"

// 004d8250
/* Boarding (0) stops physics and copies the crew's selection; leaving (1) resumes physics. */

void person_vehicle_event(T_person *person,char leaving)

{
  char cVar1;
  T_object *poVar2;
  T_object *poVar3;

  if (leaving != '\0') {
    if (leaving != '\x01') {
      return;
    }
    person->flags2 = person->flags2 & 0xffffbfff;
    return;
  }
  poVar2 = (T_object *)0x0;
  cVar1 = '\0';
  person->flags2 = person->flags2 | 0x4000;
  if ((person->selection_flags & 0x80) == 0) {
    if (((person->vehicle != 0) &&
        (poVar3 = object_by_id[person->vehicle], (poVar3->flags2 & 1) == 0)) && (poVar3->class != 0)
       ) {
      poVar2 = poVar3;
    }
    if ((poVar2 == (T_object *)0x0) || (poVar2->field_0x9e == '\0')) goto LAB_004d82df;
    poVar3 = (T_object *)0x0;
    if ((*(ushort *)&poVar2->field_0x7a != 0) &&
       ((poVar2 = object_by_id[*(ushort *)&poVar2->field_0x7a], (poVar2->flags2 & 1) == 0 &&
        (poVar2->class != 0)))) {
      poVar3 = poVar2;
    }
    if ((poVar3 == (T_object *)0x0) || ((poVar3->field_0x7a & 0x80) == 0)) goto LAB_004d82df;
  }
  cVar1 = '\x01';
LAB_004d82df:
  select_person_and_crew(person,cVar1,0);
  return;
}
