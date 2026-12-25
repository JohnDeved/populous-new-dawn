#include "../original.h"

// 004f2340
/* Count ready own boats or balloons, parked or at home, unreserved, empty or with idle driver */

int count_free_vehicles(T_tribe *tribe,int param_2)

{
  uint uVar1;
  T_object *poVar2;
  T_object *object;
  char cVar3;
  byte bVar4;
  undefined3 extraout_var;
  T_object *poVar5;
  int iVar6;

  iVar6 = 0;
  if ((param_2 < 1) || (object = boats, 2 < param_2)) {
    object = balloons;
  }
  do {
    if (object == (T_object *)0x0) {
      return iVar6;
    }
    if (object->tribe == tribe->index) {
      uVar1 = *(uint *)&object->field_0x92;
      cVar3 = vehicle_boardable(object);
      bVar4 = is_vehicle_at_home(tribe,object);
      if (((((uVar1 & 0x200) != 0) && (cVar3 != '\0')) || (CONCAT31(extraout_var,bVar4) != 0)) &&
         ((object->field_0xa2 == '\0' && (object->field_0xa3 == '\0')))) {
        if (object->field_0x9e != '\0') {
          poVar5 = (T_object *)0x0;
          if (((*(ushort *)&object->field_0x7a != 0) &&
              (poVar2 = object_by_id[*(ushort *)&object->field_0x7a], (poVar2->flags2 & 1) == 0)) &&
             (poVar2->class != 0)) {
            poVar5 = poVar2;
          }
          if (((poVar5 == (T_object *)0x0) || ((person_state_types[poVar5->state].flags & 8) == 0)) ||
             (poVar5->field_0xaf != '\0')) goto LAB_004f240d;
        }
        iVar6 = iVar6 + 1;
      }
    }
LAB_004f240d:
    object = object->next_in_list;
  } while( true );
}
