#include "../original.h"

// 004664c0
/* Balloon in a cell that a person may board */

T_object * boarding_balloon(T_object *object,int param_2)

{
  T_object *poVar1;
  bool bVar2;
  char cVar3;
  int iVar4;
  T_object *object_00;
  T_object *poVar5;

  poVar5 = (T_object *)0x0;
  object_00 = (T_object *)0x0;
  if (balloon_count != 0) {
    poVar1 = object_by_id[*(short *)(param_2 + 6)];
    while ((object_00 = (T_object *)0x0, poVar1 != (T_object *)0x0 &&
           ((poVar1->class != 4 ||
            (object_00 = poVar1, (unit_type_array_vehicle[poVar1->model].flags & 1) == 0))))) {
      poVar1 = object_by_id[poVar1->cell_next];
    }
  }
  if (object_00 != (T_object *)0x0) {
    bVar2 = false;
    if (((((object_00->field_0x94 & 1) == 0) &&
         ((char)object_00->field_0x9e < unit_type_array_vehicle[object_00->model].seats)) &&
        (cVar3 = vehicle_boardable(object_00), cVar3 != '\0')) &&
       ((object_00->field_0x9e == '\0' ||
        (object_by_id[*(ushort *)&object_00->field_0x7a]->tribe == object->tribe)))) {
      bVar2 = true;
    }
    if ((bVar2) &&
       ((game_state.tribes[object->tribe].player_type != 1 ||
        (iVar4 = vehicle_task(object_00), iVar4 == 0)))) {
      poVar5 = object_00;
    }
  }
  return poVar5;
}
