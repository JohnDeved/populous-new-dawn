#include "../original.h"

// 004d9420
/* State 32, never entered */

uint step_wild_converting(T_person *person)

{
  ushort uVar1;
  undefined4 in_EAX;
  int iVar2;
  T_person *person_00;
  T_object *poVar3;
  ushort uVar4;
  T_object *local_4;

  uVar1 = person->work_target;
  poVar3 = (T_object *)CONCAT22((short)((uint)in_EAX >> 0x10),uVar1);
  if (uVar1 != 0) {
    poVar3 = object_by_id[uVar1];
    local_4 = (T_object *)0x0;
    if (((poVar3->flags2 & 1) == 0) && (poVar3->class != 0)) {
      local_4 = poVar3;
    }
  }
  if ((person->counter & 3) == 0) {
    uVar4 = person->timer - 1;
    person->timer = uVar4;
    iVar2 = (-(uint)((uVar4 & 1) == 0) & 0xfeac) + 0xaa;
    poVar3 = (T_object *)
             (CONCAT22((short)((uint)iVar2 >> 0x10),(short)iVar2 + person->angle) & 0xffff07ff);
    uVar1 = (ushort)poVar3;
    if ((person->flags2 & 0x80) != 0) {
      person->turn_x = uVar1;
    }
    person->heading = uVar1;
    if ((person->flags2 & 0x8000) != 0) {
      poVar3 = (T_object *)(CONCAT22((short)((uint)poVar3 >> 0x10),uVar1 + 0x400) & 0xffff07ff);
    }
    person->angle = (ushort)poVar3;
    if ((short)uVar4 < 1) {
      *(int *)creation_args_top = (int)(short)person->x;
      *(int *)&creation_args_top->field_0x4 = (int)(short)person->y;
      creation_args_top->unit_ptr = (T_object *)(int)(short)person->angle;
      *(undefined4 *)&creation_args_top->field_0xc = 0;
      *(undefined4 *)&creation_args_top->field_0x10 = 0;
      creation_args_top = creation_args_top + 1;
      has_creation_args = 1;
      person_00 = (T_person *)create_object(1,2,(byte)person->reservation_next,(T_position *)&person->x)
      ;
      poVar3 = (T_object *)0x0;
      if (person_00 != (T_person *)0x0) {
        poVar3 = create_object(7,0x3a,0xff,(T_position *)&person_00->x);
        if (poVar3 != (T_object *)0x0) {
          play_sound(person_00,5,0);
          *(ushort *)&poVar3->field_0x72 = person_00->id;
        }
        if (local_4 != (T_object *)0x0) {
          order_enter_building(person_00,(int)local_4);
          person->flags3 = person->flags3 | 1;
        }
        poVar3 = (T_object *)remove_person(person);
      }
    }
  }
  return (uint)poVar3 & 0xffffff00;
}
