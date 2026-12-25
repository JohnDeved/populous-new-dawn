#include "../original.h"

// 004f9050
/* Store a vehicle with idle driver and free seat in the task; return 0x10 or 2 */

undefined4 find_manned_vehicle(T_computer_task *task)

{
  byte bVar1;
  T_object *poVar2;
  T_object *poVar3;
  int iVar4;
  T_object *poVar5;
  ushort local_2;

  poVar3 = objects_active;
  do {
    if (poVar3 == (T_object *)0x0) {
      return 2;
    }
    if (((poVar3->class == (byte)task->elapsed) &&
        (((bVar1 = *(byte *)((int)&task->elapsed + 2), bVar1 == 0xff || (poVar3->model == bVar1)) ||
         (*(byte *)((int)&task->elapsed + 3) == poVar3->model)))) &&
       (((poVar3->field_0x9e != '\0' && (iVar4 = vehicle_task(poVar3), iVar4 == 0)) &&
        (poVar3->field_0xa3 == '\0')))) {
      poVar5 = (T_object *)0x0;
      if (((*(ushort *)&poVar3->field_0x7a != 0) &&
          (poVar2 = object_by_id[*(ushort *)&poVar3->field_0x7a], (poVar2->flags2 & 1) == 0)) &&
         (poVar2->class != 0)) {
        poVar5 = poVar2;
      }
      if ((((poVar5 != (T_object *)0x0) &&
           ((int)poVar5->tribe == (uint)*(byte *)((int)&task->elapsed + 1))) &&
          ((person_state_types[poVar5->state].flags & 8) != 0)) &&
         ((iVar4 = person_task_2(poVar5), iVar4 == 0 &&
          ((char)poVar3->field_0x9e < unit_type_array_vehicle[poVar3->model].seats)))) {
        local_2 = CONCAT11((char)(poVar3->y >> 8),(char)(poVar3->x >> 8)) & 0xfefe;
        *(ushort *)((int)&task->scratch + 2) = local_2;
        *(ushort *)&task->remaining = poVar3->id;
        return 0x10;
      }
    }
    poVar3 = poVar3->next;
  } while( true );
}
